-- ============================================================================
-- CampusDrive - Multi-Tenant SaaS File Vault
-- Migration 004: Triggers, Auto-Profile Sync & Atomic Quota Enforcement
-- ============================================================================

-- ----------------------------------------------------------------------------
-- UPDATED_AT TRIGGER FUNCTION
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles',
    'organizations',
    'organization_members',
    'folders',
    'files',
    'file_shares',
    'invitations'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- ----------------------------------------------------------------------------
-- AUTO-CREATE PROFILE WHEN A NEW SUPABASE AUTH USER SIGNS UP
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  derived_name TEXT;
BEGIN
  derived_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
    NULLIF(split_part(NEW.email, '@', 1), ''),
    'CampusDrive User'
  );

  INSERT INTO public.profiles (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    lower(NEW.email),
    left(derived_name, 120),
    NEW.raw_user_meta_data ->> 'avatar_url'
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- PREVENT CROSS-TENANT FOLDER ASSIGNMENT ON FILES
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_file_folder_tenant()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  folder_org UUID;
BEGIN
  IF NEW.folder_id IS NOT NULL THEN
    SELECT organization_id INTO folder_org
    FROM public.folders
    WHERE id = NEW.folder_id;

    IF folder_org IS NULL OR folder_org <> NEW.organization_id THEN
      RAISE EXCEPTION 'Cross-tenant folder reference is prohibited'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_files_tenant_folder ON public.files;
CREATE TRIGGER trg_files_tenant_folder
  BEFORE INSERT OR UPDATE OF folder_id, organization_id ON public.files
  FOR EACH ROW EXECUTE FUNCTION public.validate_file_folder_tenant();

-- ----------------------------------------------------------------------------
-- PREVENT CROSS-TENANT FILE SHARE CREATION
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.validate_share_tenant()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  file_org UUID;
BEGIN
  SELECT organization_id INTO file_org
  FROM public.files
  WHERE id = NEW.file_id;

  IF file_org IS NULL OR file_org <> NEW.organization_id THEN
    RAISE EXCEPTION 'Cross-tenant file share is prohibited'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_shares_tenant_file ON public.file_shares;
CREATE TRIGGER trg_shares_tenant_file
  BEFORE INSERT OR UPDATE OF file_id, organization_id ON public.file_shares
  FOR EACH ROW EXECUTE FUNCTION public.validate_share_tenant();

-- ----------------------------------------------------------------------------
-- ATOMIC STORAGE QUOTA RESERVATION (RACE-CONDITION SAFE VIA FOR UPDATE)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reserve_organization_storage(
  p_org_id UUID,
  p_bytes BIGINT
)
RETURNS TABLE (
  allowed BOOLEAN,
  storage_used_bytes BIGINT,
  storage_limit_bytes BIGINT,
  remaining_bytes BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_org public.organizations%ROWTYPE;
BEGIN
  IF p_bytes < 0 THEN
    RAISE EXCEPTION 'Byte reservation cannot be negative' USING ERRCODE = '22023';
  END IF;

  -- Lock organization row to serialize concurrent uploads
  SELECT * INTO v_org
  FROM public.organizations
  WHERE id = p_org_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Organization not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_org.status <> 'active' THEN
    RETURN QUERY SELECT FALSE, v_org.storage_used_bytes, v_org.storage_limit_bytes,
      GREATEST(v_org.storage_limit_bytes - v_org.storage_used_bytes, 0::BIGINT);
    RETURN;
  END IF;

  IF v_org.storage_used_bytes + p_bytes > v_org.storage_limit_bytes THEN
    RETURN QUERY SELECT FALSE, v_org.storage_used_bytes, v_org.storage_limit_bytes,
      GREATEST(v_org.storage_limit_bytes - v_org.storage_used_bytes, 0::BIGINT);
    RETURN;
  END IF;

  UPDATE public.organizations
  SET storage_used_bytes = organizations.storage_used_bytes + p_bytes
  WHERE id = p_org_id
  RETURNING organizations.storage_used_bytes, organizations.storage_limit_bytes
  INTO v_org.storage_used_bytes, v_org.storage_limit_bytes;

  RETURN QUERY SELECT TRUE, v_org.storage_used_bytes, v_org.storage_limit_bytes,
    GREATEST(v_org.storage_limit_bytes - v_org.storage_used_bytes, 0::BIGINT);
END;
$$;

-- ----------------------------------------------------------------------------
-- RELEASE STORAGE QUOTA (ON PERMANENT DELETE OR UPLOAD ROLLBACK)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.release_organization_storage(
  p_org_id UUID,
  p_bytes BIGINT
)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_used BIGINT;
BEGIN
  IF p_bytes < 0 THEN
    RAISE EXCEPTION 'Byte release cannot be negative' USING ERRCODE = '22023';
  END IF;

  UPDATE public.organizations
  SET storage_used_bytes = GREATEST(storage_used_bytes - p_bytes, 0::BIGINT)
  WHERE id = p_org_id
  RETURNING storage_used_bytes INTO v_new_used;

  RETURN COALESCE(v_new_used, 0::BIGINT);
END;
$$;

-- ----------------------------------------------------------------------------
-- RECALCULATE ORGANIZATION STORAGE FROM AUTHORITATIVE FILE METADATA
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.recalculate_organization_storage(p_org_id UUID)
RETURNS BIGINT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total BIGINT;
BEGIN
  SELECT COALESCE(SUM(size_bytes), 0)::BIGINT INTO v_total
  FROM public.files
  WHERE organization_id = p_org_id;

  UPDATE public.organizations
  SET storage_used_bytes = v_total
  WHERE id = p_org_id;

  RETURN v_total;
END;
$$;

-- Restrict quota RPCs strictly to backend service_role
REVOKE ALL ON FUNCTION public.reserve_organization_storage(UUID, BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_organization_storage(UUID, BIGINT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.recalculate_organization_storage(UUID) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.reserve_organization_storage(UUID, BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_organization_storage(UUID, BIGINT) TO service_role;
GRANT EXECUTE ON FUNCTION public.recalculate_organization_storage(UUID) TO service_role;

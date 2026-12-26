-- ============================================================================
-- CampusDrive - Multi-Tenant SaaS File Vault
-- Migration 002: Row Level Security (RLS) & Tenant Isolation Policies
-- ============================================================================
-- Enforces strict database-level tenant isolation across all 8 tables.
-- Uses SECURITY DEFINER helpers with locked search_path to prevent recursion.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- SECURITY DEFINER HELPER FUNCTIONS
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_super_admin(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = p_user_id
      AND global_role = 'super_admin'
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_member(p_org_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    JOIN public.organizations o ON o.id = om.organization_id
    WHERE om.organization_id = p_org_id
      AND om.user_id = p_user_id
      AND o.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_admin(p_org_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    JOIN public.organizations o ON o.id = om.organization_id
    WHERE om.organization_id = p_org_id
      AND om.user_id = p_user_id
      AND om.role = 'org_admin'
      AND o.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.shares_org_with(p_target_user_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members a
    JOIN public.organization_members b ON a.organization_id = b.organization_id
    WHERE a.user_id = p_user_id
      AND b.user_id = p_target_user_id
  );
$$;

REVOKE ALL ON FUNCTION public.is_super_admin(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_org_member(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_org_admin(UUID, UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.shares_org_with(UUID, UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_super_admin(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_org_member(UUID, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_org_admin(UUID, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.shares_org_with(UUID, UUID) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- ENABLE RLS ON ALL TABLES
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.folders              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_shares          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs        ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 1. PROFILES POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS profiles_select_own_or_org ON public.profiles;
CREATE POLICY profiles_select_own_or_org
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR public.is_super_admin(auth.uid())
    OR public.shares_org_with(id, auth.uid())
  );

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    -- Prevent self-escalation to super_admin
    AND global_role = (SELECT p.global_role FROM public.profiles p WHERE p.id = auth.uid())
  );

DROP POLICY IF EXISTS profiles_super_admin_all ON public.profiles;
CREATE POLICY profiles_super_admin_all
  ON public.profiles FOR ALL
  TO authenticated
  USING (public.is_super_admin(auth.uid()))
  WITH CHECK (public.is_super_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- 2. ORGANIZATIONS POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS orgs_select_member ON public.organizations;
CREATE POLICY orgs_select_member
  ON public.organizations FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.organization_members om
      WHERE om.organization_id = organizations.id
        AND om.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS orgs_insert_authenticated ON public.organizations;
CREATE POLICY orgs_insert_authenticated
  ON public.organizations FOR INSERT
  TO authenticated
  WITH CHECK (created_by = auth.uid());

DROP POLICY IF EXISTS orgs_update_admin ON public.organizations;
CREATE POLICY orgs_update_admin
  ON public.organizations FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(id, auth.uid())
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR (
      public.is_org_admin(id, auth.uid())
      -- Only super_admin can alter storage quota, plan, or suspension status
      AND storage_limit_bytes = (SELECT o.storage_limit_bytes FROM public.organizations o WHERE o.id = organizations.id)
      AND plan = (SELECT o.plan FROM public.organizations o WHERE o.id = organizations.id)
      AND status = (SELECT o.status FROM public.organizations o WHERE o.id = organizations.id)
    )
  );

DROP POLICY IF EXISTS orgs_delete_super_admin ON public.organizations;
CREATE POLICY orgs_delete_super_admin
  ON public.organizations FOR DELETE
  TO authenticated
  USING (public.is_super_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- 3. ORGANIZATION_MEMBERS POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS org_members_select_same_org ON public.organization_members;
CREATE POLICY org_members_select_same_org
  ON public.organization_members FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR user_id = auth.uid()
    OR public.is_org_member(organization_id, auth.uid())
  );

DROP POLICY IF EXISTS org_members_insert_admin ON public.organization_members;
CREATE POLICY org_members_insert_admin
  ON public.organization_members FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
  );

DROP POLICY IF EXISTS org_members_update_admin ON public.organization_members;
CREATE POLICY org_members_update_admin
  ON public.organization_members FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
  );

DROP POLICY IF EXISTS org_members_delete_admin_or_self ON public.organization_members;
CREATE POLICY org_members_delete_admin_or_self
  ON public.organization_members FOR DELETE
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
    OR user_id = auth.uid()
  );

-- ----------------------------------------------------------------------------
-- 4. FOLDERS POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS folders_select_member ON public.folders;
CREATE POLICY folders_select_member
  ON public.folders FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.is_org_member(organization_id, auth.uid())
  );

DROP POLICY IF EXISTS folders_insert_member ON public.folders;
CREATE POLICY folders_insert_member
  ON public.folders FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR (
      public.is_org_member(organization_id, auth.uid())
      AND created_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS folders_update_member ON public.folders;
CREATE POLICY folders_update_member
  ON public.folders FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
    OR (public.is_org_member(organization_id, auth.uid()) AND created_by = auth.uid())
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR public.is_org_member(organization_id, auth.uid())
  );

DROP POLICY IF EXISTS folders_delete_admin_or_owner ON public.folders;
CREATE POLICY folders_delete_admin_or_owner
  ON public.folders FOR DELETE
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
    OR (public.is_org_member(organization_id, auth.uid()) AND created_by = auth.uid())
  );

-- ----------------------------------------------------------------------------
-- 5. FILES POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS files_select_member_or_shared ON public.files;
CREATE POLICY files_select_member_or_shared
  ON public.files FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.is_org_member(organization_id, auth.uid())
  );

DROP POLICY IF EXISTS files_insert_member ON public.files;
CREATE POLICY files_insert_member
  ON public.files FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR (
      public.is_org_member(organization_id, auth.uid())
      AND owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS files_update_owner_or_admin ON public.files;
CREATE POLICY files_update_owner_or_admin
  ON public.files FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
    OR (public.is_org_member(organization_id, auth.uid()) AND owner_id = auth.uid())
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
    OR (public.is_org_member(organization_id, auth.uid()) AND owner_id = auth.uid())
  );

DROP POLICY IF EXISTS files_delete_owner_or_admin ON public.files;
CREATE POLICY files_delete_owner_or_admin
  ON public.files FOR DELETE
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
    OR (public.is_org_member(organization_id, auth.uid()) AND owner_id = auth.uid())
  );

-- ----------------------------------------------------------------------------
-- 6. FILE_SHARES POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS shares_select_org_or_recipient ON public.file_shares;
CREATE POLICY shares_select_org_or_recipient
  ON public.file_shares FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
    OR shared_by = auth.uid()
    OR shared_with_user_id = auth.uid()
  );

DROP POLICY IF EXISTS shares_insert_member ON public.file_shares;
CREATE POLICY shares_insert_member
  ON public.file_shares FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR (
      public.is_org_member(organization_id, auth.uid())
      AND shared_by = auth.uid()
    )
  );

DROP POLICY IF EXISTS shares_update_owner_or_admin ON public.file_shares;
CREATE POLICY shares_update_owner_or_admin
  ON public.file_shares FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
    OR shared_by = auth.uid()
  );

DROP POLICY IF EXISTS shares_delete_owner_or_admin ON public.file_shares;
CREATE POLICY shares_delete_owner_or_admin
  ON public.file_shares FOR DELETE
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
    OR shared_by = auth.uid()
  );

-- ----------------------------------------------------------------------------
-- 7. INVITATIONS POLICIES
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS invitations_select_admin_or_invitee ON public.invitations;
CREATE POLICY invitations_select_admin_or_invitee
  ON public.invitations FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
    OR lower(email) = lower((SELECT p.email FROM public.profiles p WHERE p.id = auth.uid()))
  );

DROP POLICY IF EXISTS invitations_manage_admin ON public.invitations;
CREATE POLICY invitations_manage_admin
  ON public.invitations FOR ALL
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
  )
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR public.is_org_admin(organization_id, auth.uid())
  );

-- ----------------------------------------------------------------------------
-- 8. ACTIVITY_LOGS POLICIES (Append-only for tenants)
-- ----------------------------------------------------------------------------
DROP POLICY IF EXISTS activity_select_org ON public.activity_logs;
CREATE POLICY activity_select_org
  ON public.activity_logs FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin(auth.uid())
    OR (organization_id IS NOT NULL AND public.is_org_member(organization_id, auth.uid()))
  );

DROP POLICY IF EXISTS activity_insert_member ON public.activity_logs;
CREATE POLICY activity_insert_member
  ON public.activity_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin(auth.uid())
    OR (
      organization_id IS NOT NULL
      AND public.is_org_member(organization_id, auth.uid())
      AND actor_id = auth.uid()
    )
  );

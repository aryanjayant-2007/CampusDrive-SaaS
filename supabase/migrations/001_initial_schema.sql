-- ============================================================================
-- CampusDrive - Multi-Tenant SaaS File Vault
-- Migration 001: Initial Relational Schema
-- ============================================================================
-- Creates all 8 core tables with UUID primary keys, foreign keys,
-- tenant isolation keys (organization_id), constraints, and indexes.
-- ============================================================================

-- Enable UUID generation and cryptographic helpers
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- ENUM TYPES
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'global_role') THEN
    CREATE TYPE public.global_role AS ENUM ('user', 'super_admin');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'org_role') THEN
    CREATE TYPE public.org_role AS ENUM ('org_admin', 'org_member');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'org_status') THEN
    CREATE TYPE public.org_status AS ENUM ('active', 'suspended');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'org_plan') THEN
    CREATE TYPE public.org_plan AS ENUM ('free', 'starter', 'pro', 'enterprise');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'share_permission') THEN
    CREATE TYPE public.share_permission AS ENUM ('view', 'download');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'invitation_status') THEN
    CREATE TYPE public.invitation_status AS ENUM ('pending', 'accepted', 'revoked', 'expired');
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 1. PROFILES (extends Supabase auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email           TEXT NOT NULL UNIQUE,
  full_name       TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 1 AND char_length(full_name) <= 120),
  avatar_url      TEXT,
  job_title       TEXT CHECK (job_title IS NULL OR char_length(job_title) <= 100),
  global_role     public.global_role NOT NULL DEFAULT 'user',
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at   TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles (lower(email));
CREATE INDEX IF NOT EXISTS idx_profiles_global_role ON public.profiles (global_role);

-- ----------------------------------------------------------------------------
-- 2. ORGANIZATIONS (Tenants)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organizations (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name                 TEXT NOT NULL CHECK (char_length(trim(name)) >= 2 AND char_length(name) <= 120),
  slug                 TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' AND char_length(slug) <= 80),
  description          TEXT CHECK (description IS NULL OR char_length(description) <= 500),
  logo_url             TEXT,
  plan                 public.org_plan NOT NULL DEFAULT 'free',
  status               public.org_status NOT NULL DEFAULT 'active',
  storage_limit_bytes  BIGINT NOT NULL DEFAULT 536870912 CHECK (storage_limit_bytes > 0),       -- 512 MB default free tier
  storage_used_bytes   BIGINT NOT NULL DEFAULT 0 CHECK (storage_used_bytes >= 0),
  max_file_size_bytes  BIGINT NOT NULL DEFAULT 26214400 CHECK (max_file_size_bytes > 0),        -- 25 MB default max single file
  allow_public_links   BOOLEAN NOT NULL DEFAULT TRUE,
  default_link_expiry_hours INTEGER NOT NULL DEFAULT 72 CHECK (default_link_expiry_hours BETWEEN 1 AND 720),
  created_by           UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_organizations_slug ON public.organizations (slug);
CREATE INDEX IF NOT EXISTS idx_organizations_status ON public.organizations (status);
CREATE INDEX IF NOT EXISTS idx_organizations_created_at ON public.organizations (created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. ORGANIZATION_MEMBERS (Tenant Membership & RBAC)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organization_members (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id          UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role             public.org_role NOT NULL DEFAULT 'org_member',
  invited_by       UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  joined_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_org_member UNIQUE (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_members_org ON public.organization_members (organization_id);
CREATE INDEX IF NOT EXISTS idx_org_members_user ON public.organization_members (user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_org_role ON public.organization_members (organization_id, role);

-- ----------------------------------------------------------------------------
-- 4. FOLDERS (Hierarchical per Organization)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.folders (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  parent_id        UUID REFERENCES public.folders(id) ON DELETE CASCADE,
  name             TEXT NOT NULL CHECK (char_length(trim(name)) >= 1 AND char_length(name) <= 120),
  color            TEXT DEFAULT '#4F46E5' CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_by       UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_deleted       BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at       TIMESTAMPTZ,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_folder_not_self_parent CHECK (parent_id IS NULL OR parent_id <> id)
);

-- Unique active folder names inside the same parent directory per org
CREATE UNIQUE INDEX IF NOT EXISTS uq_folders_root_name
  ON public.folders (organization_id, lower(name))
  WHERE parent_id IS NULL AND is_deleted = FALSE;

CREATE UNIQUE INDEX IF NOT EXISTS uq_folders_child_name
  ON public.folders (organization_id, parent_id, lower(name))
  WHERE parent_id IS NOT NULL AND is_deleted = FALSE;

CREATE INDEX IF NOT EXISTS idx_folders_org_parent ON public.folders (organization_id, parent_id) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_folders_org_deleted ON public.folders (organization_id, is_deleted);

-- ----------------------------------------------------------------------------
-- 5. FILES (Metadata pointing to private Supabase Storage objects)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.files (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  folder_id        UUID REFERENCES public.folders(id) ON DELETE SET NULL,
  owner_id         UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  name             TEXT NOT NULL CHECK (char_length(trim(name)) >= 1 AND char_length(name) <= 255),
  original_name    TEXT NOT NULL CHECK (char_length(trim(original_name)) >= 1 AND char_length(original_name) <= 255),
  extension        TEXT NOT NULL CHECK (char_length(extension) <= 16),
  mime_type        TEXT NOT NULL CHECK (char_length(mime_type) <= 128),
  file_category    TEXT NOT NULL DEFAULT 'other'
                   CHECK (file_category IN ('document', 'spreadsheet', 'presentation', 'image', 'video', 'archive', 'text', 'other')),
  size_bytes       BIGINT NOT NULL CHECK (size_bytes >= 0),
  storage_bucket   TEXT NOT NULL DEFAULT 'campusdrive-vault',
  storage_path     TEXT NOT NULL UNIQUE,
  checksum_sha256  TEXT,
  description      TEXT CHECK (description IS NULL OR char_length(description) <= 1000),
  is_deleted       BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at       TIMESTAMPTZ,
  deleted_by       UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_files_org_active ON public.files (organization_id, created_at DESC) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_files_org_folder ON public.files (organization_id, folder_id) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_files_org_deleted ON public.files (organization_id, deleted_at DESC) WHERE is_deleted = TRUE;
CREATE INDEX IF NOT EXISTS idx_files_org_owner ON public.files (organization_id, owner_id);
CREATE INDEX IF NOT EXISTS idx_files_org_category ON public.files (organization_id, file_category) WHERE is_deleted = FALSE;
CREATE INDEX IF NOT EXISTS idx_files_name_search ON public.files USING gin (to_tsvector('simple', name));

-- ----------------------------------------------------------------------------
-- 6. FILE_SHARES (Member shares & expiring share links)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.file_shares (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id    UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  file_id            UUID NOT NULL REFERENCES public.files(id) ON DELETE CASCADE,
  shared_by          UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  shared_with_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  is_public_link     BOOLEAN NOT NULL DEFAULT FALSE,
  token_hash         TEXT UNIQUE,
  token_prefix       TEXT,
  permission         public.share_permission NOT NULL DEFAULT 'view',
  expires_at         TIMESTAMPTZ,
  access_count       INTEGER NOT NULL DEFAULT 0 CHECK (access_count >= 0),
  last_accessed_at   TIMESTAMPTZ,
  revoked_at         TIMESTAMPTZ,
  revoked_by         UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_share_target CHECK (
    (is_public_link = TRUE AND token_hash IS NOT NULL)
    OR (is_public_link = FALSE AND shared_with_user_id IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_file_shares_org ON public.file_shares (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_file_shares_file ON public.file_shares (file_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_file_shares_recipient ON public.file_shares (shared_with_user_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_file_shares_token_hash ON public.file_shares (token_hash) WHERE token_hash IS NOT NULL AND revoked_at IS NULL;

-- ----------------------------------------------------------------------------
-- 7. INVITATIONS (Pending Organization Member Invitations)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invitations (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email            TEXT NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role             public.org_role NOT NULL DEFAULT 'org_member',
  token_hash       TEXT NOT NULL UNIQUE,
  invited_by       UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status           public.invitation_status NOT NULL DEFAULT 'pending',
  expires_at       TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
  accepted_at      TIMESTAMPTZ,
  accepted_by      UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_invitations_pending_email
  ON public.invitations (organization_id, lower(email))
  WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_invitations_org ON public.invitations (organization_id, status);
CREATE INDEX IF NOT EXISTS idx_invitations_email ON public.invitations (lower(email)) WHERE status = 'pending';

-- ----------------------------------------------------------------------------
-- 8. ACTIVITY_LOGS (Immutable Audit Trail per Tenant)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id  UUID REFERENCES public.organizations(id) ON DELETE CASCADE,
  actor_id         UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action           TEXT NOT NULL CHECK (char_length(action) <= 80),
  entity_type      TEXT NOT NULL CHECK (char_length(entity_type) <= 50),
  entity_id        UUID,
  entity_name      TEXT CHECK (entity_name IS NULL OR char_length(entity_name) <= 255),
  metadata         JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address       TEXT,
  user_agent       TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_org_created ON public.activity_logs (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor ON public.activity_logs (actor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON public.activity_logs (organization_id, action);

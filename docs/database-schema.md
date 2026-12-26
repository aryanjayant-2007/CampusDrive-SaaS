# CampusDrive — Database Schema Reference

Database engine: **Supabase PostgreSQL 15+**
Migrations location: `supabase/migrations/`

## Entity-Relationship Overview

```mermaid
erDiagram
    profiles ||--o{ organization_members : joins
    organizations ||--o{ organization_members : contains
    organizations ||--o{ folders : owns
    organizations ||--o{ files : stores
    organizations ||--o{ file_shares : tracks
    organizations ||--o{ invitations : issues
    organizations ||--o{ activity_logs : audits
    folders ||--o{ folders : parent_of
    folders ||--o{ files : contains
    profiles ||--o{ files : owns
    files ||--o{ file_shares : shared_via
```

## Core Tables

### 1. `profiles`
Extends Supabase `auth.users(id)`. Automatically populated on signup via the `on_auth_user_created` trigger.
- `id` UUID (PK, FK → `auth.users.id`, `ON DELETE CASCADE`)
- `email` TEXT (UNIQUE, NOT NULL)
- `full_name` TEXT (NOT NULL, 1–120 chars)
- `avatar_url` TEXT (nullable)
- `job_title` TEXT (nullable)
- `global_role` ENUM (`'user'`, `'super_admin'`, default `'user'`)
- `is_active` BOOLEAN (default `TRUE`)
- `last_login_at`, `created_at`, `updated_at` TIMESTAMPTZ

### 2. `organizations`
Represents each isolated tenant workspace.
- `id` UUID (PK, `gen_random_uuid()`)
- `name` TEXT (NOT NULL)
- `slug` TEXT (UNIQUE, lowercase alphanumeric + hyphens)
- `description`, `logo_url` TEXT
- `plan` ENUM (`'free'`, `'starter'`, `'pro'`, `'enterprise'`)
- `status` ENUM (`'active'`, `'suspended'`)
- `storage_limit_bytes` BIGINT (default `536870912` = 512 MB)
- `storage_used_bytes` BIGINT (default `0`, `>= 0`)
- `max_file_size_bytes` BIGINT (default `26214400` = 25 MB)
- `allow_public_links` BOOLEAN (default `TRUE`)
- `default_link_expiry_hours` INTEGER (default `72`, range `1–720`)
- `created_by` UUID (FK → `profiles.id`)
- `created_at`, `updated_at` TIMESTAMPTZ

### 3. `organization_members`
Maps users to organizations with tenant-scoped RBAC roles.
- `id` UUID (PK)
- `organization_id` UUID (FK → `organizations.id`, `ON DELETE CASCADE`)
- `user_id` UUID (FK → `profiles.id`, `ON DELETE CASCADE`)
- `role` ENUM (`'org_admin'`, `'org_member'`)
- `invited_by` UUID (FK → `profiles.id`)
- Unique constraint: `(organization_id, user_id)`

### 4. `folders`
Hierarchical per-tenant folder tree.
- `id` UUID (PK)
- `organization_id` UUID (FK → `organizations.id`, `ON DELETE CASCADE`)
- `parent_id` UUID (FK → `folders.id`, `ON DELETE CASCADE`, check `parent_id <> id`)
- `name` TEXT (unique per parent within org when active)
- `color` TEXT (hex `#RRGGBB`)
- `created_by` UUID (FK → `profiles.id`)
- `is_deleted`, `deleted_at`, `created_at`, `updated_at`

### 5. `files`
Stores file metadata while actual binary payloads live in private Supabase Storage.
- `id` UUID (PK)
- `organization_id` UUID (FK → `organizations.id`, `ON DELETE CASCADE`)
- `folder_id` UUID (FK → `folders.id`, `ON DELETE SET NULL`)
- `owner_id` UUID (FK → `profiles.id`, `ON DELETE SET NULL`)
- `name`, `original_name`, `extension`, `mime_type`, `file_category`
- `size_bytes` BIGINT (`>= 0`)
- `storage_bucket` TEXT (default `'campusdrive-vault'`)
- `storage_path` TEXT (UNIQUE, `{organization_id}/{file_id}/{safe_filename}`)
- `checksum_sha256`, `description`
- `is_deleted`, `deleted_at`, `deleted_by`, `created_at`, `updated_at`
- GIN full-text index on `name` for fast search

### 6. `file_shares`
Internal member shares and hashed expiring links.
- `id` UUID (PK)
- `organization_id` UUID (FK → `organizations.id`)
- `file_id` UUID (FK → `files.id`, `ON DELETE CASCADE`)
- `shared_by` UUID (FK → `profiles.id`)
- `shared_with_user_id` UUID (nullable FK → `profiles.id`)
- `is_public_link` BOOLEAN
- `token_hash` TEXT (UNIQUE SHA-256 hash — raw token never stored)
- `token_prefix` TEXT (first 8 chars for admin recognition)
- `permission` ENUM (`'view'`, `'download'`)
- `expires_at`, `access_count`, `last_accessed_at`, `revoked_at`, `revoked_by`

### 7. `invitations`
Pending organization member invitations.
- `id` UUID (PK)
- `organization_id` UUID (FK → `organizations.id`)
- `email` TEXT (unique active invite per org)
- `role` ENUM (`'org_admin'`, `'org_member'`)
- `token_hash` TEXT (UNIQUE SHA-256 hash)
- `status` ENUM (`'pending'`, `'accepted'`, `'revoked'`, `'expired'`)
- `expires_at` (default +7 days), `accepted_at`, `accepted_by`

### 8. `activity_logs`
Append-only tenant audit log.
- `id` UUID (PK)
- `organization_id` UUID (FK → `organizations.id`)
- `actor_id` UUID (FK → `profiles.id`)
- `action`, `entity_type`, `entity_id`, `entity_name`
- `metadata` JSONB, `ip_address`, `user_agent`, `created_at`

## Atomic Quota Functions (RPCs)

- `reserve_organization_storage(p_org_id UUID, p_bytes BIGINT)` — locks organization row with `FOR UPDATE`, validates active status and quota, atomically increments `storage_used_bytes`.
- `release_organization_storage(p_org_id UUID, p_bytes BIGINT)` — safely decrements `storage_used_bytes` (floor 0) on rollback or permanent deletion.
- `recalculate_organization_storage(p_org_id UUID)` — reconciles quota strictly from `SUM(files.size_bytes)`.

All three functions revoke execution from `anon`/`authenticated` and grant strictly to `service_role`.

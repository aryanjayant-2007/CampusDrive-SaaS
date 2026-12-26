# Supabase Setup Guide for CampusDrive

This directory contains the PostgreSQL schema migrations, Row Level Security (RLS) policies, private storage bucket configuration, atomic quota RPCs, and safe development seed data.

## Migration Execution Order

Open your Supabase project -> **SQL Editor** -> **New Query** and execute each migration in exact order:

1. `migrations/001_initial_schema.sql` — Creates enums, the 8 core tables (`profiles`, `organizations`, `organization_members`, `folders`, `files`, `file_shares`, `invitations`, `activity_logs`), constraints, and indexes.
2. `migrations/002_rls_policies.sql` — Enables RLS on all tables, defines `SECURITY DEFINER` membership helper functions, and creates tenant-isolation policies.
3. `migrations/003_storage_and_functions.sql` — Provisions the private `campusdrive-vault` Storage bucket with MIME/size restrictions and object-level RLS policies.
4. `migrations/004_quota_and_triggers.sql` — Adds `updated_at` triggers, automatic `auth.users -> profiles` sync, cross-tenant trigger guards, and row-locked atomic quota RPCs (`reserve_organization_storage`, `release_organization_storage`, `recalculate_organization_storage`).

*(Optional for local/demo exploration)*:
5. `seed.sql` — Adds two sample organizations and starter folder trees without any hardcoded passwords or credentials.

## Using the Supabase CLI (Alternative)

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase db push
```

## Authentication Settings Checklist

In **Supabase Dashboard -> Authentication -> URL Configuration**:

- **Site URL**: `https://<your-vercel-app>.vercel.app` (or `http://localhost:5173` for local dev)
- **Redirect URLs**:
  - `http://localhost:5173/reset-password`
  - `https://<your-vercel-app>.vercel.app/reset-password`
  - `http://localhost:5173/dashboard`
  - `https://<your-vercel-app>.vercel.app/dashboard`

## Storage Verification

Verify in **Storage -> Buckets** that `campusdrive-vault` exists and shows **Private** (never public).
All file downloads and previews must flow through short-lived signed URLs issued by the CampusDrive backend after verifying tenant membership.

## Creating an Evaluator Demo Account

1. Go to **Authentication -> Users -> Add user** in Supabase.
2. Create an account using your demo email placeholder (e.g., `demo-evaluator@example.com`) and a strong password (never commit this password to Git).
3. Copy the newly created user's UUID and follow the commented SQL block at the bottom of `seed.sql` to link the user as `org_admin` of **Apex Institute of Technology**.
4. To test cross-tenant isolation, create a second user in **Horizon Robotics Club** and verify neither user can list, preview, download, share, or modify the other organization's resources.

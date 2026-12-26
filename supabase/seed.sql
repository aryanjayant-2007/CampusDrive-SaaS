-- ============================================================================
-- CampusDrive - Safe Development Seed Data
-- ============================================================================
-- IMPORTANT:
--   * Contains NO real credentials, passwords, or personal emails.
--   * Because profiles.id references auth.users(id), create Auth users first
--     via Supabase Dashboard -> Authentication -> Users (or Supabase Admin API),
--     then replace the placeholder UUIDs below or run the snippet selectively.
-- ============================================================================

-- Sample Organizations (Tenants) — safe to insert directly
INSERT INTO public.organizations (
  id, name, slug, description, plan, status, storage_limit_bytes, max_file_size_bytes
)
VALUES
  (
    '11111111-1111-4111-8111-111111111111',
    'Apex Institute of Technology',
    'apex-institute-tech',
    'Centralized academic vault for lecture notes, lab manuals, and placement archives.',
    'pro',
    'active',
    5368709120,  -- 5 GB
    52428800     -- 50 MB
  ),
  (
    '22222222-2222-4222-8222-222222222222',
    'Horizon Robotics Club',
    'horizon-robotics-club',
    'Independent student team workspace for CAD specs, competition reports, and media.',
    'starter',
    'active',
    2147483648,  -- 2 GB
    26214400     -- 25 MB
  )
ON CONFLICT (slug) DO NOTHING;

-- Sample Folders for Organization A (Apex Institute of Technology)
INSERT INTO public.folders (id, organization_id, parent_id, name, color)
VALUES
  ('aaaa0001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111', NULL, 'Academic Syllabus', '#4F46E5'),
  ('aaaa0002-0000-4000-8000-000000000002', '11111111-1111-4111-8111-111111111111', NULL, 'Lab Manuals', '#2563EB'),
  ('aaaa0003-0000-4000-8000-000000000003', '11111111-1111-4111-8111-111111111111', NULL, 'Placement Prep', '#0891B2'),
  ('aaaa0004-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111', 'aaaa0001-0000-4000-8000-000000000001', 'Semester 6', '#6366F1')
ON CONFLICT DO NOTHING;

-- Sample Folders for Organization B (Horizon Robotics Club)
INSERT INTO public.folders (id, organization_id, parent_id, name, color)
VALUES
  ('bbbb0001-0000-4000-8000-000000000001', '22222222-2222-4222-8222-222222222222', NULL, 'Rover Schematics', '#7C3AED'),
  ('bbbb0002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222', NULL, 'Competition Media', '#DB2777')
ON CONFLICT DO NOTHING;

-- ============================================================================
-- Linking an Evaluator Demo Account (MANUAL STEP AFTER CREATING AUTH USER)
-- ============================================================================
-- 1. In Supabase Dashboard -> Authentication -> Users, create a user with your
--    chosen demo email (e.g., evaluator-demo@example.com) and strong password.
--    The handle_new_auth_user() trigger automatically inserts into public.profiles.
--
-- 2. Copy that user's UUID and run the statement below:
--
--    INSERT INTO public.organization_members (organization_id, user_id, role)
--    VALUES (
--      '11111111-1111-4111-8111-111111111111',
--      '<REPLACE_WITH_AUTH_USER_UUID>',
--      'org_admin'
--    )
--    ON CONFLICT (organization_id, user_id) DO NOTHING;
--
-- 3. To promote an account to platform Super Admin (do NOT expose publicly):
--
--    UPDATE public.profiles
--    SET global_role = 'super_admin'
--    WHERE id = '<REPLACE_WITH_SUPER_ADMIN_UUID>';
-- ============================================================================

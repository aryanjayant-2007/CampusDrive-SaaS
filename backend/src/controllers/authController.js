import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getUserMemberships } from '../services/tenantService.js';
import { logActivity } from '../services/activityService.js';

/**
 * GET /api/auth/me
 * Verifies the active Supabase JWT and returns profile + org memberships.
 */
export const getMe = asyncHandler(async (req, res) => {
  const supabase = req.supabase;

  // Auto-accept any pending invitations for this user's verified email
  if (req.profile?.email) {
    const { data: pendingInvites } = await supabase
      .from('invitations')
      .select('id, organization_id, role, expires_at')
      .eq('status', 'pending')
      .eq('email', req.profile.email.toLowerCase());

    const now = Date.now();
    for (const invite of pendingInvites || []) {
      if (new Date(invite.expires_at).getTime() <= now) {
        await supabase
          .from('invitations')
          .update({ status: 'expired' })
          .eq('id', invite.id);
        continue;
      }

      const { data: existingMember } = await supabase
        .from('organization_members')
        .select('id')
        .eq('organization_id', invite.organization_id)
        .eq('user_id', req.user.id)
        .maybeSingle();

      if (!existingMember) {
        await supabase.from('organization_members').insert({
          organization_id: invite.organization_id,
          user_id: req.user.id,
          role: invite.role,
        });
      }

      await supabase
        .from('invitations')
        .update({
          status: 'accepted',
          accepted_at: new Date().toISOString(),
          accepted_by: req.user.id,
        })
        .eq('id', invite.id);

      await logActivity(supabase, {
        organizationId: invite.organization_id,
        actorId: req.user.id,
        action: 'member.joined',
        entityType: 'member',
        entityId: req.user.id,
        entityName: req.profile.email,
        metadata: { role: invite.role, via: 'invitation' },
        req,
      });
    }
  }

  // Update last_login_at (non-blocking)
  supabase
    .from('profiles')
    .update({ last_login_at: new Date().toISOString() })
    .eq('id', req.user.id)
    .then(() => {});

  const memberships = await getUserMemberships(req.adminSupabase, req.user.id);

  res.status(200).json({
    success: true,
    data: {
      user: {
        id: req.profile.id,
        email: req.profile.email,
        full_name: req.profile.full_name,
        avatar_url: req.profile.avatar_url,
        job_title: req.profile.job_title,
        global_role: req.profile.global_role,
        is_active: req.profile.is_active,
        last_login_at: req.profile.last_login_at,
        created_at: req.profile.created_at,
      },
      organizations: memberships,
    },
  });
});

/**
 * PATCH /api/auth/me
 * Updates the current user's own profile (cannot alter global_role or is_active).
 */
export const updateMe = asyncHandler(async (req, res) => {
  const { full_name, job_title, avatar_url } = req.body;
  const updates = {};

  if (full_name !== undefined) updates.full_name = full_name;
  if (job_title !== undefined) updates.job_title = job_title || null;
  if (avatar_url !== undefined) updates.avatar_url = avatar_url || null;

  const { data: profile, error } = await req.supabase
    .from('profiles')
    .update(updates)
    .eq('id', req.user.id)
    .select('id, email, full_name, avatar_url, job_title, global_role, is_active, created_at, updated_at')
    .single();

  if (error) {
    throw ApiError.internal(`Failed to update profile: ${error.message}`);
  }

  res.status(200).json({
    success: true,
    data: { user: profile },
  });
});

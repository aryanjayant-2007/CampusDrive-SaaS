import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateOpaqueToken, sha256Hex } from '../utils/sanitize.js';
import { env } from '../config/env.js';
import { logActivity } from '../services/activityService.js';

/**
 * GET /api/members
 * Lists all members and pending invitations (admins see invitations) for the active org.
 */
export const listMembers = asyncHandler(async (req, res) => {
  const supabase = req.supabase;

  const { data: members, error } = await supabase
    .from('organization_members')
    .select(
      `
      id,
      organization_id,
      user_id,
      role,
      joined_at,
      profile:profiles!organization_members_user_id_fkey (
        id, email, full_name, avatar_url, job_title, last_login_at
      )
    `
    )
    .eq('organization_id', req.organizationId)
    .order('joined_at', { ascending: true });

  if (error) throw ApiError.internal(`Failed to list members: ${error.message}`);

  let invitations = [];
  if (req.isSuperAdmin || req.orgRole === 'org_admin') {
    const { data: invites } = await supabase
      .from('invitations')
      .select('id, email, role, status, expires_at, created_at')
      .eq('organization_id', req.organizationId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false });
    invitations = invites || [];
  }

  res.status(200).json({
    success: true,
    data: {
      members: members || [],
      invitations,
    },
  });
});

/**
 * POST /api/members/invite
 * Org Admin invites a user by email.
 * - If the user already has a CampusDrive profile, adds them directly to the organization.
 * - Otherwise creates a hashed expiring invitation record that auto-activates on signup/login.
 */
export const inviteMember = asyncHandler(async (req, res) => {
  const { email, role } = req.body;
  const normalizedEmail = email.toLowerCase();
  const supabase = req.supabase;

  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('id, email, full_name, avatar_url')
    .eq('email', normalizedEmail)
    .maybeSingle();

  if (existingProfile) {
    const { data: alreadyMember } = await supabase
      .from('organization_members')
      .select('id')
      .eq('organization_id', req.organizationId)
      .eq('user_id', existingProfile.id)
      .maybeSingle();

    if (alreadyMember) {
      throw ApiError.conflict('This user is already a member of the organization.', 'ALREADY_MEMBER');
    }

    const { data: member, error: insertError } = await supabase
      .from('organization_members')
      .insert({
        organization_id: req.organizationId,
        user_id: existingProfile.id,
        role,
        invited_by: req.user.id,
      })
      .select('id, organization_id, user_id, role, joined_at')
      .single();

    if (insertError) throw ApiError.internal(`Failed to add member: ${insertError.message}`);

    await logActivity(supabase, {
      organizationId: req.organizationId,
      actorId: req.user.id,
      action: 'member.added',
      entityType: 'member',
      entityId: existingProfile.id,
      entityName: normalizedEmail,
      metadata: { role },
      req,
    });

    return res.status(201).json({
      success: true,
      data: {
        status: 'added',
        member: { ...member, profile: existingProfile },
      },
    });
  }

  // Create expiring invitation token (only hash stored in DB)
  const rawToken = generateOpaqueToken(24);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

  // Check for existing pending invitation
  const { data: existingInvite } = await supabase
    .from('invitations')
    .select('id')
    .eq('organization_id', req.organizationId)
    .eq('email', normalizedEmail)
    .eq('status', 'pending')
    .maybeSingle();

  if (existingInvite) {
    throw ApiError.conflict('An active invitation for this email already exists.', 'INVITE_EXISTS');
  }

  const { data: invitation, error: inviteError } = await supabase
    .from('invitations')
    .insert({
      organization_id: req.organizationId,
      email: normalizedEmail,
      role,
      token_hash: tokenHash,
      invited_by: req.user.id,
      status: 'pending',
      expires_at: expiresAt,
    })
    .select('id, email, role, status, expires_at, created_at')
    .single();

  if (inviteError) {
    throw ApiError.internal(`Failed to create invitation: ${inviteError.message}`);
  }

  await logActivity(supabase, {
    organizationId: req.organizationId,
    actorId: req.user.id,
    action: 'member.invited',
    entityType: 'invitation',
    entityId: invitation.id,
    entityName: normalizedEmail,
    metadata: { role },
    req,
  });

  return res.status(201).json({
    success: true,
    data: {
      status: 'invited',
      invitation,
      inviteUrl: `${env.frontendUrl}/register?invite=${encodeURIComponent(rawToken)}&email=${encodeURIComponent(normalizedEmail)}`,
    },
  });
});

/**
 * PATCH /api/members/:id
 * Changes an organization member's role (Org Admin or Super Admin only).
 * Protects against removing the last org_admin.
 */
export const updateMemberRole = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { role } = req.body;
  const supabase = req.supabase;

  const { data: target, error: findError } = await supabase
    .from('organization_members')
    .select('id, organization_id, user_id, role')
    .eq('id', id)
    .eq('organization_id', req.organizationId)
    .maybeSingle();

  if (findError) throw ApiError.internal(`Failed to look up member: ${findError.message}`);
  if (!target) throw ApiError.notFound('Member not found in this organization', 'MEMBER_NOT_FOUND');

  if (target.role === 'org_admin' && role !== 'org_admin') {
    const { count: adminCount } = await supabase
      .from('organization_members')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', req.organizationId)
      .eq('role', 'org_admin');

    if ((adminCount || 0) <= 1) {
      throw ApiError.badRequest(
        'Cannot demote the last remaining Organization Admin.',
        null,
        'LAST_ADMIN'
      );
    }
  }

  const { data: updated, error } = await supabase
    .from('organization_members')
    .update({ role })
    .eq('id', id)
    .eq('organization_id', req.organizationId)
    .select('id, organization_id, user_id, role, joined_at')
    .single();

  if (error) throw ApiError.internal(`Failed to update member role: ${error.message}`);

  await logActivity(supabase, {
    organizationId: req.organizationId,
    actorId: req.user.id,
    action: 'member.role_updated',
    entityType: 'member',
    entityId: target.user_id,
    metadata: { from: target.role, to: role },
    req,
  });

  res.status(200).json({
    success: true,
    data: { member: updated },
  });
});

/**
 * DELETE /api/members/:id
 * Removes a member from the organization (Org Admin, Super Admin, or self-leave).
 */
export const removeMember = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const supabase = req.supabase;

  const { data: target, error: findError } = await supabase
    .from('organization_members')
    .select('id, organization_id, user_id, role')
    .eq('id', id)
    .eq('organization_id', req.organizationId)
    .maybeSingle();

  if (findError) throw ApiError.internal(`Failed to look up member: ${findError.message}`);
  if (!target) throw ApiError.notFound('Member not found in this organization', 'MEMBER_NOT_FOUND');

  if (target.role === 'org_admin') {
    const { count: adminCount } = await supabase
      .from('organization_members')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', req.organizationId)
      .eq('role', 'org_admin');

    if ((adminCount || 0) <= 1) {
      throw ApiError.badRequest(
        'Cannot remove the last remaining Organization Admin.',
        null,
        'LAST_ADMIN'
      );
    }
  }

  const { error } = await supabase
    .from('organization_members')
    .delete()
    .eq('id', id)
    .eq('organization_id', req.organizationId);

  if (error) throw ApiError.internal(`Failed to remove member: ${error.message}`);

  await logActivity(supabase, {
    organizationId: req.organizationId,
    actorId: req.user.id,
    action: 'member.removed',
    entityType: 'member',
    entityId: target.user_id,
    metadata: { previous_role: target.role },
    req,
  });

  res.status(200).json({
    success: true,
    data: { removed: true, id },
  });
});

/**
 * DELETE /api/members/invitations/:id
 * Revokes a pending invitation (Org Admin or Super Admin).
 */
export const revokeInvitation = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const supabase = req.supabase;

  const { data: updated, error } = await supabase
    .from('invitations')
    .update({ status: 'revoked' })
    .eq('id', id)
    .eq('organization_id', req.organizationId)
    .eq('status', 'pending')
    .select('id, email, status')
    .maybeSingle();

  if (error) throw ApiError.internal(`Failed to revoke invitation: ${error.message}`);
  if (!updated) throw ApiError.notFound('Pending invitation not found', 'INVITE_NOT_FOUND');

  await logActivity(supabase, {
    organizationId: req.organizationId,
    actorId: req.user.id,
    action: 'member.invitation_revoked',
    entityType: 'invitation',
    entityId: id,
    entityName: updated.email,
    req,
  });

  res.status(200).json({
    success: true,
    data: { invitation: updated },
  });
});

import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { generateOpaqueToken, sha256Hex } from '../utils/sanitize.js';
import { env } from '../config/env.js';
import { createSignedAccessUrl } from '../services/storageService.js';
import { assertFileInOrganization } from '../services/tenantService.js';
import { logActivity } from '../services/activityService.js';

/**
 * GET /api/shares
 * Lists shares scoped strictly to the active organization.
 */
export const listShares = asyncHandler(async (req, res) => {
  const { scope = 'all', file_id, include_revoked = 'false' } = req.query;
  const supabase = req.supabase;

  let query = supabase
    .from('file_shares')
    .select(
      `
      id,
      organization_id,
      file_id,
      shared_by,
      shared_with_user_id,
      is_public_link,
      token_prefix,
      permission,
      expires_at,
      access_count,
      last_accessed_at,
      revoked_at,
      created_at,
      file:files!file_shares_file_id_fkey (
        id, name, extension, mime_type, file_category, size_bytes, is_deleted
      ),
      sharer:profiles!file_shares_shared_by_fkey ( id, full_name, email, avatar_url ),
      recipient:profiles!file_shares_shared_with_user_id_fkey ( id, full_name, email, avatar_url )
    `
    )
    .eq('organization_id', req.organizationId)
    .order('created_at', { ascending: false });

  if (include_revoked !== 'true') {
    query = query.is('revoked_at', null);
  }

  if (file_id) {
    query = query.eq('file_id', file_id);
  }

  if (scope === 'created') {
    query = query.eq('shared_by', req.user.id);
  } else if (scope === 'received') {
    query = query.eq('shared_with_user_id', req.user.id);
  } else if (scope === 'links') {
    query = query.eq('is_public_link', true);
  } else if (!req.isSuperAdmin && req.orgRole !== 'org_admin') {
    query = query.or(`shared_by.eq.${req.user.id},shared_with_user_id.eq.${req.user.id}`);
  }

  const { data, error } = await query;
  if (error) throw ApiError.internal(`Failed to list shares: ${error.message}`);

  res.status(200).json({
    success: true,
    data: { shares: data || [] },
  });
});

/**
 * POST /api/shares
 * Creates either an internal member share or an expiring hashed share link.
 */
export const createShare = asyncHandler(async (req, res) => {
  const {
    file_id,
    permission = 'view',
    is_public_link = false,
    shared_with_user_id,
    expires_in_hours,
  } = req.body;
  const supabase = req.supabase;

  const file = await assertFileInOrganization(supabase, req.organizationId, file_id, {
    includeDeleted: false,
  });

  if (is_public_link && !req.organization.allow_public_links) {
    throw ApiError.forbidden(
      'External share links are disabled by your organization administrator.',
      'PUBLIC_LINKS_DISABLED'
    );
  }

  if (!is_public_link) {
    // Ensure recipient belongs to the SAME organization (strict tenant isolation!)
    const { data: recipientMember } = await supabase
      .from('organization_members')
      .select('id')
      .eq('organization_id', req.organizationId)
      .eq('user_id', shared_with_user_id)
      .maybeSingle();

    if (!recipientMember) {
      throw ApiError.forbidden(
        'Cannot share directly with a user outside your organization.',
        'CROSS_TENANT_SHARE_DENIED'
      );
    }
  }

  const defaultExpiry = Number(req.organization.default_link_expiry_hours || 72);
  const hours = expires_in_hours === null ? null : expires_in_hours || (is_public_link ? defaultExpiry : null);
  const expiresAt = hours ? new Date(Date.now() + hours * 3600 * 1000).toISOString() : null;

  let rawToken = null;
  let tokenHash = null;
  let tokenPrefix = null;

  if (is_public_link) {
    rawToken = generateOpaqueToken(32);
    tokenHash = sha256Hex(rawToken);
    tokenPrefix = rawToken.slice(0, 8);
  }

  const { data: share, error } = await supabase
    .from('file_shares')
    .insert({
      organization_id: req.organizationId,
      file_id: file.id,
      shared_by: req.user.id,
      shared_with_user_id: is_public_link ? null : shared_with_user_id,
      is_public_link,
      token_hash: tokenHash,
      token_prefix: tokenPrefix,
      permission,
      expires_at: expiresAt,
    })
    .select(
      'id, organization_id, file_id, shared_by, shared_with_user_id, is_public_link, token_prefix, permission, expires_at, created_at'
    )
    .single();

  if (error) throw ApiError.internal(`Failed to create share: ${error.message}`);

  await logActivity(supabase, {
    organizationId: req.organizationId,
    actorId: req.user.id,
    action: is_public_link ? 'file.link_created' : 'file.shared',
    entityType: 'file_share',
    entityId: share.id,
    entityName: file.name,
    metadata: { permission, is_public_link, expires_at: expiresAt },
    req,
  });

  res.status(201).json({
    success: true,
    data: {
      share,
      // Plaintext token returned ONLY ONCE on creation
      ...(rawToken
        ? {
            shareToken: rawToken,
            shareUrl: `${env.frontendUrl}/shared/${rawToken}`,
          }
        : {}),
    },
  });
});

/**
 * DELETE /api/shares/:id
 * Revokes an active share (owner, org_admin, or super_admin).
 */
export const revokeShare = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const supabase = req.supabase;

  const { data: existing, error: findError } = await supabase
    .from('file_shares')
    .select('id, organization_id, file_id, shared_by, revoked_at')
    .eq('id', id)
    .eq('organization_id', req.organizationId)
    .maybeSingle();

  if (findError) throw ApiError.internal(`Failed to look up share: ${findError.message}`);
  if (!existing) throw ApiError.notFound('Share record not found in this organization', 'SHARE_NOT_FOUND');

  const canRevoke =
    req.isSuperAdmin || req.orgRole === 'org_admin' || existing.shared_by === req.user.id;
  if (!canRevoke) {
    throw ApiError.forbidden('You do not have permission to revoke this share.');
  }

  const { data: updated, error } = await supabase
    .from('file_shares')
    .update({
      revoked_at: new Date().toISOString(),
      revoked_by: req.user.id,
    })
    .eq('id', id)
    .eq('organization_id', req.organizationId)
    .select('id, revoked_at')
    .single();

  if (error) throw ApiError.internal(`Failed to revoke share: ${error.message}`);

  await logActivity(supabase, {
    organizationId: req.organizationId,
    actorId: req.user.id,
    action: 'file.share_revoked',
    entityType: 'file_share',
    entityId: id,
    req,
  });

  res.status(200).json({
    success: true,
    data: { share: updated, revoked: true },
  });
});

/**
 * GET /api/shares/link/:token
 * Public endpoint to resolve an expiring share link using its SHA-256 hash.
 * Issues a short-lived signed URL only if the link is valid, unrevoked, unexpired,
 * and the owning organization is active.
 */
export const resolveShareLink = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const supabase = req.supabase;
  const tokenHash = sha256Hex(token);

  const { data: share, error } = await supabase
    .from('file_shares')
    .select(
      `
      id,
      organization_id,
      file_id,
      permission,
      expires_at,
      revoked_at,
      access_count,
      is_public_link,
      organization:organizations!file_shares_organization_id_fkey ( id, name, status ),
      file:files!file_shares_file_id_fkey (
        id, name, extension, mime_type, file_category, size_bytes, storage_path, is_deleted
      )
    `
    )
    .eq('token_hash', tokenHash)
    .eq('is_public_link', true)
    .maybeSingle();

  if (error) throw ApiError.internal(`Failed to resolve share link: ${error.message}`);
  if (!share || share.revoked_at) {
    throw ApiError.notFound('This share link is invalid or has been revoked.', 'LINK_REVOKED');
  }

  if (share.expires_at && new Date(share.expires_at).getTime() <= Date.now()) {
    throw ApiError.forbidden('This share link has expired.', 'LINK_EXPIRED');
  }

  if (!share.organization || share.organization.status !== 'active') {
    throw ApiError.forbidden('This organization is currently unavailable.', 'ORG_SUSPENDED');
  }

  if (!share.file || share.file.is_deleted) {
    throw ApiError.notFound('The shared file is no longer available.', 'FILE_NOT_FOUND');
  }

  const signed = await createSignedAccessUrl(supabase, share.file.storage_path, {
    download: share.permission === 'download' && req.query.download === 'true',
    downloadFilename: share.file.name,
  });

  // Track access count non-blockingly
  supabase
    .from('file_shares')
    .update({
      access_count: (share.access_count || 0) + 1,
      last_accessed_at: new Date().toISOString(),
    })
    .eq('id', share.id)
    .then(() => {});

  res.status(200).json({
    success: true,
    data: {
      permission: share.permission,
      expiresAt: share.expires_at,
      organizationName: share.organization.name,
      file: {
        id: share.file.id,
        name: share.file.name,
        extension: share.file.extension,
        mime_type: share.file.mime_type,
        file_category: share.file.file_category,
        size_bytes: share.file.size_bytes,
      },
      url: signed.signedUrl,
      urlExpiresAt: signed.expiresAt,
    },
  });
});

import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { slugify, uniqueSlug } from '../utils/sanitize.js';
import { getUserMemberships } from '../services/tenantService.js';
import { logActivity } from '../services/activityService.js';

/**
 * GET /api/organizations
 * Returns organizations the current user belongs to (or all for Super Admin when ?all=true).
 */
export const listOrganizations = asyncHandler(async (req, res) => {
  if (req.isSuperAdmin && req.query.all === 'true') {
    const { data, error } = await req.supabase
      .from('organizations')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw ApiError.internal(`Failed to list organizations: ${error.message}`);
    return res.status(200).json({
      success: true,
      data: {
        organizations: (data || []).map((org) => ({
          organizationId: org.id,
          role: 'super_admin',
          organization: org,
        })),
      },
    });
  }

  const memberships = await getUserMemberships(req.supabase, req.user.id);
  return res.status(200).json({
    success: true,
    data: { organizations: memberships },
  });
});

/**
 * POST /api/organizations
 * Creates a new tenant organization and assigns the creator as `org_admin`.
 */
export const createOrganization = asyncHandler(async (req, res) => {
  const { name, description, slug } = req.body;
  const supabase = req.supabase;

  let candidateSlug = slug ? slugify(slug) : slugify(name);

  // Check if slug already exists and append a short random suffix if needed
  const { data: existing } = await supabase
    .from('organizations')
    .select('id')
    .eq('slug', candidateSlug)
    .maybeSingle();

  if (existing) {
    if (slug) {
      throw ApiError.conflict('That organization slug is already taken.', 'SLUG_EXISTS');
    }
    candidateSlug = uniqueSlug(name);
  }

  const { data: organization, error: orgError } = await supabase
    .from('organizations')
    .insert({
      name,
      slug: candidateSlug,
      description: description || null,
      plan: 'free',
      status: 'active',
      created_by: req.user.id,
    })
    .select('*')
    .single();

  if (orgError) {
    throw ApiError.internal(`Failed to create organization: ${orgError.message}`);
  }

  const { data: membership, error: memberError } = await supabase
    .from('organization_members')
    .insert({
      organization_id: organization.id,
      user_id: req.user.id,
      role: 'org_admin',
    })
    .select('id, role, joined_at')
    .single();

  if (memberError) {
    // Roll back organization record if membership creation fails
    await supabase.from('organizations').delete().eq('id', organization.id);
    throw ApiError.internal(`Failed to assign organization admin: ${memberError.message}`);
  }

  await logActivity(supabase, {
    organizationId: organization.id,
    actorId: req.user.id,
    action: 'organization.created',
    entityType: 'organization',
    entityId: organization.id,
    entityName: organization.name,
    req,
  });

  res.status(201).json({
    success: true,
    data: {
      organization,
      membership: {
        membershipId: membership.id,
        organizationId: organization.id,
        role: membership.role,
        joinedAt: membership.joined_at,
      },
    },
  });
});

/**
 * GET /api/organizations/:id
 * Returns details for a specific organization only if caller is a member or Super Admin.
 */
export const getOrganizationById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const supabase = req.supabase;

  const { data: organization, error } = await supabase
    .from('organizations')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) throw ApiError.internal(`Failed to fetch organization: ${error.message}`);
  if (!organization) throw ApiError.notFound('Organization not found', 'ORG_NOT_FOUND');

  let role = 'super_admin';
  if (!req.isSuperAdmin) {
    const { data: membership } = await supabase
      .from('organization_members')
      .select('role')
      .eq('organization_id', id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (!membership) {
      throw ApiError.forbidden(
        'You do not have access to this organization.',
        'CROSS_TENANT_ACCESS_DENIED'
      );
    }
    role = membership.role;
  }

  const [{ count: memberCount }, { count: fileCount }, { count: folderCount }] = await Promise.all([
    supabase
      .from('organization_members')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', id),
    supabase
      .from('files')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', id)
      .eq('is_deleted', false),
    supabase
      .from('folders')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', id)
      .eq('is_deleted', false),
  ]);

  res.status(200).json({
    success: true,
    data: {
      organization,
      role,
      counts: {
        members: memberCount || 0,
        files: fileCount || 0,
        folders: folderCount || 0,
      },
    },
  });
});

/**
 * PATCH /api/organizations/:id
 * Updates organization settings (Org Admin or Super Admin only).
 */
export const updateOrganization = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const supabase = req.supabase;

  if (!req.isSuperAdmin) {
    const { data: membership } = await supabase
      .from('organization_members')
      .select('role')
      .eq('organization_id', id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (!membership) {
      throw ApiError.forbidden(
        'You do not have access to this organization.',
        'CROSS_TENANT_ACCESS_DENIED'
      );
    }
    if (membership.role !== 'org_admin') {
      throw ApiError.forbidden('Organization Admin role required.', 'ORG_ADMIN_REQUIRED');
    }
  }

  const allowedFields = [
    'name',
    'description',
    'allow_public_links',
    'default_link_expiry_hours',
    'max_file_size_bytes',
  ];
  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  }

  const { data: updated, error } = await supabase
    .from('organizations')
    .update(updates)
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw ApiError.internal(`Failed to update organization: ${error.message}`);

  await logActivity(supabase, {
    organizationId: id,
    actorId: req.user.id,
    action: 'organization.updated',
    entityType: 'organization',
    entityId: id,
    entityName: updated.name,
    metadata: { fields: Object.keys(updates) },
    req,
  });

  res.status(200).json({
    success: true,
    data: { organization: updated },
  });
});

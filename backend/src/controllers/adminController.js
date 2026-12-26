import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { logActivity } from '../services/activityService.js';

/**
 * GET /api/admin/overview
 * Super Admin platform-wide metrics across all tenant organizations.
 */
export const getPlatformOverview = asyncHandler(async (req, res) => {
  const supabase = req.supabase;

  const [
    { data: orgs, error: orgsError },
    { count: totalUsers },
    { count: totalFiles },
    { data: recentLogs },
  ] = await Promise.all([
    supabase
      .from('organizations')
      .select('id, name, slug, plan, status, storage_used_bytes, storage_limit_bytes, created_at')
      .order('created_at', { ascending: false }),
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('files').select('id', { count: 'exact', head: true }).eq('is_deleted', false),
    supabase
      .from('activity_logs')
      .select(
        `
        id, action, entity_type, entity_name, created_at, organization_id,
        actor:profiles!activity_logs_actor_id_fkey ( full_name, email ),
        organization:organizations!activity_logs_organization_id_fkey ( name )
      `
      )
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  if (orgsError) throw ApiError.internal(`Failed to load organizations: ${orgsError.message}`);

  const allOrgs = orgs || [];
  const totalStorageUsedBytes = allOrgs.reduce((sum, o) => sum + Number(o.storage_used_bytes || 0), 0);
  const totalStorageLimitBytes = allOrgs.reduce((sum, o) => sum + Number(o.storage_limit_bytes || 0), 0);

  // Count members per org
  const { data: memberRows } = await supabase
    .from('organization_members')
    .select('organization_id');

  const memberCountMap = new Map();
  for (const row of memberRows || []) {
    memberCountMap.set(row.organization_id, (memberCountMap.get(row.organization_id) || 0) + 1);
  }

  const enrichedOrgs = allOrgs.map((o) => ({
    ...o,
    member_count: memberCountMap.get(o.id) || 0,
  }));

  res.status(200).json({
    success: true,
    data: {
      metrics: {
        totalOrganizations: allOrgs.length,
        activeOrganizations: allOrgs.filter((o) => o.status === 'active').length,
        suspendedOrganizations: allOrgs.filter((o) => o.status === 'suspended').length,
        totalUsers: totalUsers || 0,
        totalFiles: totalFiles || 0,
        totalStorageUsedBytes,
        totalStorageLimitBytes,
      },
      organizations: enrichedOrgs,
      recentActivity: recentLogs || [],
    },
  });
});

/**
 * PATCH /api/admin/organizations/:id
 * Super Admin can suspend/reactivate organizations, change plans, or adjust storage limits.
 */
export const manageOrganization = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, plan, storage_limit_bytes } = req.body;
  const supabase = req.supabase;

  const updates = {};
  if (status !== undefined) updates.status = status;
  if (plan !== undefined) updates.plan = plan;
  if (storage_limit_bytes !== undefined) updates.storage_limit_bytes = storage_limit_bytes;

  const { data: updated, error } = await supabase
    .from('organizations')
    .update(updates)
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) throw ApiError.internal(`Failed to update organization: ${error.message}`);
  if (!updated) throw ApiError.notFound('Organization not found', 'ORG_NOT_FOUND');

  await logActivity(supabase, {
    organizationId: id,
    actorId: req.user.id,
    action: status === 'suspended' ? 'organization.suspended' : 'organization.admin_updated',
    entityType: 'organization',
    entityId: id,
    entityName: updated.name,
    metadata: updates,
    req,
  });

  res.status(200).json({
    success: true,
    data: { organization: updated },
  });
});

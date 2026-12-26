import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * GET /api/analytics/dashboard
 * Computes live dashboard statistics strictly from database records for the active org.
 */
export const getDashboardAnalytics = asyncHandler(async (req, res) => {
  const orgId = req.organizationId;
  const supabase = req.supabase;

  const [
    { data: files, error: filesError },
    { count: folderCount },
    { count: memberCount },
    { count: shareCount },
    { data: recentActivity },
  ] = await Promise.all([
    supabase
      .from('files')
      .select('id, name, extension, file_category, size_bytes, is_deleted, created_at, updated_at, owner:profiles!files_owner_id_fkey(full_name)')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false }),
    supabase
      .from('folders')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', orgId)
      .eq('is_deleted', false),
    supabase
      .from('organization_members')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', orgId),
    supabase
      .from('file_shares')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', orgId)
      .is('revoked_at', null),
    supabase
      .from('activity_logs')
      .select('id, action, entity_type, entity_name, metadata, created_at, actor:profiles!activity_logs_actor_id_fkey(id, full_name, email)')
      .eq('organization_id', orgId)
      .order('created_at', { ascending: false })
      .limit(12),
  ]);

  if (filesError) throw ApiError.internal(`Failed to compute analytics: ${filesError.message}`);

  const allFiles = files || [];
  const activeFiles = allFiles.filter((f) => !f.is_deleted);
  const trashedFiles = allFiles.filter((f) => f.is_deleted);

  const storageUsedBytes = allFiles.reduce((sum, f) => sum + Number(f.size_bytes || 0), 0);
  const storageLimitBytes = Number(req.organization.storage_limit_bytes || 536870912);
  const storageRemainingBytes = Math.max(storageLimitBytes - storageUsedBytes, 0);
  const usagePercent = storageLimitBytes > 0 ? Math.min(100, Number(((storageUsedBytes / storageLimitBytes) * 100).toFixed(1))) : 0;

  // File type distribution
  const categoryMap = new Map();
  for (const file of activeFiles) {
    const cat = file.file_category || 'other';
    const current = categoryMap.get(cat) || { category: cat, count: 0, bytes: 0 };
    current.count += 1;
    current.bytes += Number(file.size_bytes || 0);
    categoryMap.set(cat, current);
  }

  // Last 7 days upload trend
  const today = new Date();
  const trendMap = new Map();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    trendMap.set(key, {
      date: key,
      label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      bytes: 0,
      files: 0,
    });
  }

  for (const file of activeFiles) {
    const key = String(file.created_at || '').slice(0, 10);
    if (trendMap.has(key)) {
      const bucket = trendMap.get(key);
      bucket.bytes += Number(file.size_bytes || 0);
      bucket.files += 1;
    }
  }

  res.status(200).json({
    success: true,
    data: {
      summary: {
        totalFiles: activeFiles.length,
        trashedFiles: trashedFiles.length,
        totalFolders: folderCount || 0,
        totalMembers: memberCount || 0,
        activeShares: shareCount || 0,
        storageUsedBytes,
        storageLimitBytes,
        storageRemainingBytes,
        usagePercent,
      },
      recentUploads: activeFiles.slice(0, 6),
      recentActivities: recentActivity || [],
      fileTypeDistribution: Array.from(categoryMap.values()),
      uploadTrend: Array.from(trendMap.values()).map((d) => ({
        ...d,
        megabytes: Number((d.bytes / (1024 * 1024)).toFixed(2)),
      })),
    },
  });
});

/**
 * GET /api/analytics/storage
 * Detailed storage breakdown for quota bars, warnings, and admin oversight.
 */
export const getStorageAnalytics = asyncHandler(async (req, res) => {
  const orgId = req.organizationId;
  const supabase = req.supabase;

  const { data: files, error } = await supabase
    .from('files')
    .select('id, name, extension, file_category, size_bytes, is_deleted, created_at')
    .eq('organization_id', orgId)
    .order('size_bytes', { ascending: false });

  if (error) throw ApiError.internal(`Failed to compute storage breakdown: ${error.message}`);

  const allFiles = files || [];
  const activeBytes = allFiles.filter((f) => !f.is_deleted).reduce((s, f) => s + Number(f.size_bytes || 0), 0);
  const trashedBytes = allFiles.filter((f) => f.is_deleted).reduce((s, f) => s + Number(f.size_bytes || 0), 0);
  const usedBytes = activeBytes + trashedBytes;
  const limitBytes = Number(req.organization.storage_limit_bytes || 536870912);
  const remainingBytes = Math.max(limitBytes - usedBytes, 0);
  const usagePercent = limitBytes > 0 ? Math.min(100, Number(((usedBytes / limitBytes) * 100).toFixed(1))) : 0;

  let warningLevel = 'ok';
  if (usagePercent >= 100) warningLevel = 'exceeded';
  else if (usagePercent >= 90) warningLevel = 'critical';
  else if (usagePercent >= 75) warningLevel = 'warning';

  const byCategory = {};
  for (const file of allFiles) {
    const key = file.file_category || 'other';
    byCategory[key] = (byCategory[key] || 0) + Number(file.size_bytes || 0);
  }

  res.status(200).json({
    success: true,
    data: {
      storageLimitBytes: limitBytes,
      storageUsedBytes: usedBytes,
      storageRemainingBytes: remainingBytes,
      activeBytes,
      trashedBytes,
      usagePercent,
      warningLevel,
      byCategory: Object.entries(byCategory).map(([category, bytes]) => ({ category, bytes })),
      largestFiles: allFiles.filter((f) => !f.is_deleted).slice(0, 5),
    },
  });
});

/**
 * GET /api/analytics/activity
 * Paginated organization activity logs (Admin or member view).
 */
export const getActivityLogs = asyncHandler(async (req, res) => {
  const limit = Math.min(Number.parseInt(req.query.limit, 10) || 40, 100);
  const supabase = req.supabase;

  const { data, error } = await supabase
    .from('activity_logs')
    .select(
      `
      id,
      action,
      entity_type,
      entity_id,
      entity_name,
      metadata,
      created_at,
      actor:profiles!activity_logs_actor_id_fkey ( id, full_name, email, avatar_url )
    `
    )
    .eq('organization_id', req.organizationId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw ApiError.internal(`Failed to load activity logs: ${error.message}`);

  res.status(200).json({
    success: true,
    data: { activities: data || [] },
  });
});

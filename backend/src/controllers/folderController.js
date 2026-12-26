import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeLikeQuery } from '../utils/sanitize.js';
import { assertFolderInOrganization } from '../services/tenantService.js';
import { logActivity } from '../services/activityService.js';

/**
 * GET /api/folders
 * Lists folders strictly belonging to the active organization.
 */
export const listFolders = asyncHandler(async (req, res) => {
  const { parent_id, all, search } = req.query;
  const supabase = req.supabase;

  let query = supabase
    .from('folders')
    .select(
      `
      id,
      organization_id,
      parent_id,
      name,
      color,
      created_by,
      created_at,
      updated_at
    `
    )
    .eq('organization_id', req.organizationId)
    .eq('is_deleted', false)
    .order('name', { ascending: true });

  if (all !== 'true' && parent_id !== undefined && parent_id !== '') {
    if (parent_id === 'root') {
      query = query.is('parent_id', null);
    } else {
      query = query.eq('parent_id', parent_id);
    }
  }

  if (search && search.trim()) {
    query = query.ilike('name', `%${escapeLikeQuery(search)}%`);
  }

  const { data, error } = await query;
  if (error) throw ApiError.internal(`Failed to list folders: ${error.message}`);

  res.status(200).json({
    success: true,
    data: { folders: data || [] },
  });
});

/**
 * POST /api/folders
 * Creates a new folder within the active organization.
 */
export const createFolder = asyncHandler(async (req, res) => {
  const { name, parent_id = null, color = '#4F46E5' } = req.body;
  const supabase = req.supabase;

  if (parent_id) {
    await assertFolderInOrganization(supabase, req.organizationId, parent_id);
  }

  const { data: folder, error } = await supabase
    .from('folders')
    .insert({
      organization_id: req.organizationId,
      parent_id: parent_id || null,
      name,
      color,
      created_by: req.user.id,
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw ApiError.conflict('A folder with this name already exists here.', 'FOLDER_EXISTS');
    }
    throw ApiError.internal(`Failed to create folder: ${error.message}`);
  }

  await logActivity(supabase, {
    organizationId: req.organizationId,
    actorId: req.user.id,
    action: 'folder.created',
    entityType: 'folder',
    entityId: folder.id,
    entityName: folder.name,
    req,
  });

  res.status(201).json({
    success: true,
    data: { folder },
  });
});

/**
 * PATCH /api/folders/:id
 * Renames, recolors, or moves a folder within the same organization.
 */
export const updateFolder = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, parent_id, color } = req.body;
  const supabase = req.supabase;

  const existing = await assertFolderInOrganization(supabase, req.organizationId, id);

  if (parent_id !== undefined) {
    if (parent_id === id) {
      throw ApiError.badRequest('A folder cannot be moved into itself.', null, 'INVALID_PARENT');
    }
    if (parent_id !== null) {
      await assertFolderInOrganization(supabase, req.organizationId, parent_id);
    }
  }

  const updates = {};
  if (name !== undefined) updates.name = name;
  if (parent_id !== undefined) updates.parent_id = parent_id;
  if (color !== undefined) updates.color = color;

  const { data: updated, error } = await supabase
    .from('folders')
    .update(updates)
    .eq('id', id)
    .eq('organization_id', req.organizationId)
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw ApiError.conflict('A folder with this name already exists here.', 'FOLDER_EXISTS');
    }
    throw ApiError.internal(`Failed to update folder: ${error.message}`);
  }

  await logActivity(supabase, {
    organizationId: req.organizationId,
    actorId: req.user.id,
    action: 'folder.updated',
    entityType: 'folder',
    entityId: updated.id,
    entityName: existing.name !== updated.name ? `${existing.name} -> ${updated.name}` : updated.name,
    req,
  });

  res.status(200).json({
    success: true,
    data: { folder: updated },
  });
});

/**
 * DELETE /api/folders/:id
 * Soft deletes a folder and detaches contained files to root (moving files safely).
 */
export const deleteFolder = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const supabase = req.supabase;

  const existing = await assertFolderInOrganization(supabase, req.organizationId, id);

  // Move any active files inside this folder up to parent so nothing is silently lost
  await supabase
    .from('files')
    .update({ folder_id: existing.parent_id || null })
    .eq('organization_id', req.organizationId)
    .eq('folder_id', id);

  // Re-parent immediate child folders up one level
  await supabase
    .from('folders')
    .update({ parent_id: existing.parent_id || null })
    .eq('organization_id', req.organizationId)
    .eq('parent_id', id);

  const { error } = await supabase
    .from('folders')
    .delete()
    .eq('id', id)
    .eq('organization_id', req.organizationId);

  if (error) throw ApiError.internal(`Failed to delete folder: ${error.message}`);

  await logActivity(supabase, {
    organizationId: req.organizationId,
    actorId: req.user.id,
    action: 'folder.deleted',
    entityType: 'folder',
    entityId: id,
    entityName: existing.name,
    req,
  });

  res.status(200).json({
    success: true,
    data: { deleted: true, id },
  });
});

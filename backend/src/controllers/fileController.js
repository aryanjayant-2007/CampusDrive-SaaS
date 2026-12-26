import crypto from 'node:crypto';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validateUploadedFile } from '../utils/fileTypes.js';
import { escapeLikeQuery, sha256Hex } from '../utils/sanitize.js';
import {
  buildStoragePath,
  createSignedAccessUrl,
  releaseQuota,
  removeObjectsFromStorage,
  reserveQuota,
  uploadObjectToStorage,
} from '../services/storageService.js';
import { assertFileInOrganization, assertFolderInOrganization } from '../services/tenantService.js';
import { logActivity } from '../services/activityService.js';

/**
 * GET /api/files
 * Lists files scoped strictly to the active organization.
 */
export const listFiles = asyncHandler(async (req, res) => {
  const {
    folder_id,
    search,
    category,
    extension,
    trashed,
    recent,
    sort_by = 'created_at',
    sort_order = 'desc',
    page = 1,
    limit = 50,
  } = req.query;

  const isTrashed = trashed === 'true';
  const supabase = req.supabase;

  let query = supabase
    .from('files')
    .select(
      `
      id,
      organization_id,
      folder_id,
      owner_id,
      name,
      original_name,
      extension,
      mime_type,
      file_category,
      size_bytes,
      description,
      is_deleted,
      deleted_at,
      created_at,
      updated_at,
      owner:profiles!files_owner_id_fkey ( id, full_name, email, avatar_url ),
      folder:folders!files_folder_id_fkey ( id, name, color )
    `,
      { count: 'exact' }
    )
    .eq('organization_id', req.organizationId)
    .eq('is_deleted', isTrashed);

  if (!isTrashed && recent !== 'true' && folder_id !== undefined && folder_id !== '') {
    if (folder_id === 'root') {
      query = query.is('folder_id', null);
    } else {
      query = query.eq('folder_id', folder_id);
    }
  }

  if (search && search.trim()) {
    const safe = escapeLikeQuery(search);
    query = query.ilike('name', `%${safe}%`);
  }

  if (category && category !== 'all') {
    query = query.eq('file_category', category);
  }

  if (extension) {
    query = query.eq('extension', extension.toLowerCase().replace(/^\./, ''));
  }

  const orderColumn = recent === 'true' ? 'updated_at' : sort_by;
  query = query.order(orderColumn, { ascending: sort_order === 'asc' });

  const from = (page - 1) * limit;
  const to = from + limit - 1;
  query = query.range(from, to);

  const { data, error, count } = await query;

  if (error) {
    throw ApiError.internal(`Failed to list files: ${error.message}`);
  }

  res.status(200).json({
    success: true,
    data: {
      files: data || [],
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.max(1, Math.ceil((count || 0) / limit)),
      },
    },
  });
});

/**
 * POST /api/files
 * Handles single or multiple file uploads with:
 *   - Extension, MIME, binary signature, and SVG XSS validation
 *   - Per-file size limit check
 *   - Atomic row-locked organization quota reservation
 *   - Rollback of quota and Storage object on partial failure
 */
export const uploadFiles = asyncHandler(async (req, res) => {
  const incomingFiles = req.files?.length ? req.files : req.file ? [req.file] : [];

  if (incomingFiles.length === 0) {
    throw ApiError.badRequest('No files provided for upload.', null, 'NO_FILES');
  }

  const folderId = req.body?.folder_id ? String(req.body.folder_id).trim() : null;
  const description = req.body?.description ? String(req.body.description).trim().slice(0, 1000) : null;

  const supabase = req.adminSupabase;

  if (folderId) {
    await assertFolderInOrganization(supabase, req.organizationId, folderId);
  }

  const orgMaxSize = Number(req.organization.max_file_size_bytes || 26214400);

  // Pre-validate every file in the batch before touching storage/quota
  const validated = [];
  for (const f of incomingFiles) {
    if (f.size > orgMaxSize) {
      throw ApiError.payloadTooLarge(
        `"${f.originalname}" exceeds the organization's max file size of ${Math.round(orgMaxSize / (1024 * 1024))} MB.`
      );
    }
    const check = validateUploadedFile(f);
    if (!check.valid) {
      throw ApiError.badRequest(check.error, { filename: f.originalname }, 'INVALID_FILE_TYPE');
    }
    validated.push({ raw: f, meta: check });
  }

  const totalBytes = validated.reduce((sum, item) => sum + item.raw.size, 0);

  // Atomically reserve quota for the entire batch
  const quotaResult = await reserveQuota(supabase, req.organizationId, totalBytes);
  if (!quotaResult.allowed) {
    throw ApiError.payloadTooLarge(
      'Upload exceeds your organization storage quota. Delete files or upgrade your plan.',
      'QUOTA_EXCEEDED'
    );
  }

  const uploadedRecords = [];
  const uploadedStoragePaths = [];
  let reservedRemaining = totalBytes;

  try {
    for (const item of validated) {
      const fileId = crypto.randomUUID();
      const storagePath = buildStoragePath(req.organizationId, fileId, item.raw.originalname);

      await uploadObjectToStorage(supabase, storagePath, item.raw.buffer, item.meta.mimeType);
      uploadedStoragePaths.push(storagePath);

      const checksum = sha256Hex(item.raw.buffer);

      const { data: fileRow, error: insertError } = await supabase
        .from('files')
        .insert({
          id: fileId,
          organization_id: req.organizationId,
          folder_id: folderId || null,
          owner_id: req.user.id,
          name: item.raw.originalname.slice(0, 255),
          original_name: item.raw.originalname.slice(0, 255),
          extension: item.meta.extension,
          mime_type: item.meta.mimeType,
          file_category: item.meta.category,
          size_bytes: item.raw.size,
          storage_path: storagePath,
          checksum_sha256: checksum,
          description,
        })
        .select('*')
        .single();

      if (insertError) {
        throw ApiError.internal(`Failed to save file metadata: ${insertError.message}`);
      }

      uploadedRecords.push(fileRow);
      reservedRemaining -= item.raw.size;

      await logActivity(supabase, {
        organizationId: req.organizationId,
        actorId: req.user.id,
        action: 'file.uploaded',
        entityType: 'file',
        entityId: fileRow.id,
        entityName: fileRow.name,
        metadata: {
          size_bytes: fileRow.size_bytes,
          extension: fileRow.extension,
          folder_id: folderId,
        },
        req,
      });
    }
  } catch (err) {
    // Clean up any storage objects uploaded in this failed batch and release quota
    if (uploadedStoragePaths.length > 0) {
      await removeObjectsFromStorage(supabase, uploadedStoragePaths).catch(() => {});
    }
    const insertedIds = uploadedRecords.map((r) => r.id);
    if (insertedIds.length > 0) {
      await supabase
        .from('files')
        .delete()
        .in('id', insertedIds)
        .eq('organization_id', req.organizationId);
    }
    await releaseQuota(supabase, req.organizationId, totalBytes);
    throw err;
  }

  // Safety check in case anything drifted
  if (reservedRemaining > 0) {
    await releaseQuota(supabase, req.organizationId, reservedRemaining);
  }

  res.status(201).json({
    success: true,
    data: {
      files: uploadedRecords,
      quota: quotaResult,
    },
  });
});

/**
 * GET /api/files/:id
 * Returns file metadata (never raw private storage URL) scoped to tenant.
 */
export const getFileById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const supabase = req.supabase;

  const { data: file, error } = await supabase
    .from('files')
    .select(
      `
      id,
      organization_id,
      folder_id,
      owner_id,
      name,
      original_name,
      extension,
      mime_type,
      file_category,
      size_bytes,
      checksum_sha256,
      description,
      is_deleted,
      deleted_at,
      created_at,
      updated_at,
      owner:profiles!files_owner_id_fkey ( id, full_name, email, avatar_url ),
      folder:folders!files_folder_id_fkey ( id, name, color )
    `
    )
    .eq('id', id)
    .eq('organization_id', req.organizationId)
    .maybeSingle();

  if (error) throw ApiError.internal(`Failed to load file: ${error.message}`);
  if (!file) throw ApiError.notFound('File not found in this organization', 'FILE_NOT_FOUND');

  res.status(200).json({
    success: true,
    data: { file },
  });
});

/**
 * PATCH /api/files/:id
 * Rename, move between folders, update description, or restore from trash.
 */
export const updateFile = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { name, folder_id, description, restore } = req.body;
  const supabase = req.supabase;

  const existing = await assertFileInOrganization(supabase, req.organizationId, id, {
    includeDeleted: true,
  });

  // Authorization: owner, org_admin, or super_admin
  const canModify =
    req.isSuperAdmin || req.orgRole === 'org_admin' || existing.owner_id === req.user.id;
  if (!canModify) {
    throw ApiError.forbidden('You can only modify your own files unless you are an Admin.');
  }

  const updates = {};
  let action = 'file.updated';

  if (restore === true && existing.is_deleted) {
    updates.is_deleted = false;
    updates.deleted_at = null;
    updates.deleted_by = null;
    action = 'file.restored';
  }

  if (name !== undefined) {
    updates.name = name;
    if (action === 'file.updated') action = 'file.renamed';
  }

  if (folder_id !== undefined) {
    if (folder_id !== null) {
      await assertFolderInOrganization(supabase, req.organizationId, folder_id);
    }
    updates.folder_id = folder_id;
    if (action === 'file.updated') action = 'file.moved';
  }

  if (description !== undefined) {
    updates.description = description;
  }

  if (Object.keys(updates).length === 0) {
    return res.status(200).json({ success: true, data: { file: existing } });
  }

  const { data: updated, error } = await supabase
    .from('files')
    .update(updates)
    .eq('id', id)
    .eq('organization_id', req.organizationId)
    .select('*')
    .single();

  if (error) throw ApiError.internal(`Failed to update file: ${error.message}`);

  await logActivity(supabase, {
    organizationId: req.organizationId,
    actorId: req.user.id,
    action,
    entityType: 'file',
    entityId: updated.id,
    entityName: updated.name,
    metadata: { changes: Object.keys(updates) },
    req,
  });

  res.status(200).json({
    success: true,
    data: { file: updated },
  });
});

/**
 * DELETE /api/files/:id
 * Soft deletes to Trash by default. Use ?permanent=true to destroy object and free quota.
 */
export const deleteFile = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const permanent = req.query.permanent === 'true';
  const supabase = req.supabase;

  const existing = await assertFileInOrganization(supabase, req.organizationId, id, {
    includeDeleted: true,
  });

  const canDelete =
    req.isSuperAdmin || req.orgRole === 'org_admin' || existing.owner_id === req.user.id;
  if (!canDelete) {
    throw ApiError.forbidden('You can only delete your own files unless you are an Admin.');
  }

  if (permanent) {
    await removeObjectsFromStorage(supabase, [existing.storage_path]);

    const { error } = await supabase
      .from('files')
      .delete()
      .eq('id', id)
      .eq('organization_id', req.organizationId);

    if (error) throw ApiError.internal(`Failed to permanently delete file: ${error.message}`);

    await releaseQuota(supabase, req.organizationId, Number(existing.size_bytes));

    await logActivity(supabase, {
      organizationId: req.organizationId,
      actorId: req.user.id,
      action: 'file.permanently_deleted',
      entityType: 'file',
      entityId: id,
      entityName: existing.name,
      metadata: { freed_bytes: Number(existing.size_bytes) },
      req,
    });

    return res.status(200).json({
      success: true,
      data: { deleted: true, permanent: true, freedBytes: Number(existing.size_bytes) },
    });
  }

  // Soft delete (move to Trash)
  const { data: trashed, error } = await supabase
    .from('files')
    .update({
      is_deleted: true,
      deleted_at: new Date().toISOString(),
      deleted_by: req.user.id,
    })
    .eq('id', id)
    .eq('organization_id', req.organizationId)
    .select('*')
    .single();

  if (error) throw ApiError.internal(`Failed to move file to trash: ${error.message}`);

  await logActivity(supabase, {
    organizationId: req.organizationId,
    actorId: req.user.id,
    action: 'file.trashed',
    entityType: 'file',
    entityId: id,
    entityName: existing.name,
    req,
  });

  return res.status(200).json({
    success: true,
    data: { file: trashed, permanent: false },
  });
});

/**
 * POST /api/files/:id/download
 * Issues a short-lived signed URL for private download or in-app preview.
 * Forces download disposition for SVG previews to mitigate stored XSS risk.
 */
export const downloadFile = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const mode = req.body?.mode || 'download';
  const supabase = req.supabase;

  const file = await assertFileInOrganization(supabase, req.organizationId, id, {
    includeDeleted: false,
  });

  const forceDownload = mode === 'download' || file.extension === 'svg';
  const signed = await createSignedAccessUrl(supabase, file.storage_path, {
    download: forceDownload,
    downloadFilename: file.name,
  });

  await logActivity(supabase, {
    organizationId: req.organizationId,
    actorId: req.user.id,
    action: mode === 'preview' ? 'file.previewed' : 'file.downloaded',
    entityType: 'file',
    entityId: file.id,
    entityName: file.name,
    req,
  });

  res.status(200).json({
    success: true,
    data: {
      url: signed.signedUrl,
      expiresIn: signed.expiresIn,
      expiresAt: signed.expiresAt,
      file: {
        id: file.id,
        name: file.name,
        mime_type: file.mime_type,
        extension: file.extension,
        size_bytes: file.size_bytes,
      },
    },
  });
});

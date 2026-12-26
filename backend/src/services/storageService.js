import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { sanitizeFilename } from '../utils/sanitize.js';

/**
 * Builds deterministic tenant-isolated storage path:
 *   {organization_id}/{file_id}/{safe_filename}
 */
export const buildStoragePath = (organizationId, fileId, originalName) => {
  const safeName = sanitizeFilename(originalName);
  return `${organizationId}/${fileId}/${safeName}`;
};

/**
 * Uploads binary buffer to private Supabase Storage bucket.
 */
export const uploadObjectToStorage = async (supabase, storagePath, buffer, mimeType) => {
  const { error } = await supabase.storage
    .from(env.storageBucket)
    .upload(storagePath, buffer, {
      contentType: mimeType,
      upsert: false,
      cacheControl: '300',
    });

  if (error) {
    throw ApiError.internal(`Storage upload failed: ${error.message}`, 'STORAGE_UPLOAD_ERROR');
  }
  return { bucket: env.storageBucket, path: storagePath };
};

/**
 * Deletes one or more objects from the private Supabase Storage bucket.
 */
export const removeObjectsFromStorage = async (supabase, paths = []) => {
  const cleanPaths = paths.filter(Boolean);
  if (cleanPaths.length === 0) return;

  const { error } = await supabase.storage.from(env.storageBucket).remove(cleanPaths);
  if (error) {
    throw ApiError.internal(`Storage delete failed: ${error.message}`, 'STORAGE_DELETE_ERROR');
  }
};

/**
 * Generates a short-lived signed URL for private file access.
 */
export const createSignedAccessUrl = async (
  supabase,
  storagePath,
  { expiresIn = env.signedUrlExpirySeconds, download = false, downloadFilename = null } = {}
) => {
  const options = {};
  if (download) {
    options.download = downloadFilename ? sanitizeFilename(downloadFilename) : true;
  }

  const { data, error } = await supabase.storage
    .from(env.storageBucket)
    .createSignedUrl(storagePath, expiresIn, options);

  if (error || !data?.signedUrl) {
    throw ApiError.internal(
      `Could not generate secure access URL: ${error?.message || 'unknown error'}`,
      'SIGNED_URL_ERROR'
    );
  }

  return {
    signedUrl: data.signedUrl,
    expiresIn,
    expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
  };
};

/**
 * Atomically reserves storage quota via row-locked PostgreSQL RPC.
 * Falls back to explicit check only if the RPC throws a missing-function error in mocks.
 */
export const reserveQuota = async (supabase, organizationId, bytes) => {
  const { data, error } = await supabase.rpc('reserve_organization_storage', {
    p_org_id: organizationId,
    p_bytes: bytes,
  });

  if (error) {
    throw ApiError.internal(`Quota reservation failed: ${error.message}`, 'QUOTA_RPC_ERROR');
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) {
    throw ApiError.internal('Invalid quota response from database', 'QUOTA_RPC_ERROR');
  }

  return {
    allowed: Boolean(row.allowed),
    storageUsedBytes: Number(row.storage_used_bytes || 0),
    storageLimitBytes: Number(row.storage_limit_bytes || 0),
    remainingBytes: Number(row.remaining_bytes || 0),
  };
};

/**
 * Releases reserved storage quota (on upload rollback or permanent delete).
 */
export const releaseQuota = async (supabase, organizationId, bytes) => {
  if (!bytes || bytes <= 0) return 0;
  const { data, error } = await supabase.rpc('release_organization_storage', {
    p_org_id: organizationId,
    p_bytes: bytes,
  });

  if (error) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('[quota] release failed:', error.message);
    }
    return 0;
  }
  return Number(data || 0);
};

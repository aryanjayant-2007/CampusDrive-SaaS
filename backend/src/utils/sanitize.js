import crypto from 'node:crypto';

/**
 * Sanitizes a user-supplied filename for safe storage path usage.
 * Removes path traversal sequences, null bytes, control chars, and shell-unsafe characters.
 */
export const sanitizeFilename = (rawName = 'file') => {
  const base = String(rawName)
    .replaceAll('\0', '')
    .replace(/[/\\]/g, '_')
    .replace(/\.\.+/g, '.')
    .replace(/[^\w.\-() ]+/g, '_')
    .trim();

  const collapsed = base.replace(/\s+/g, '_').replace(/_+/g, '_');
  if (!collapsed || collapsed === '.' || collapsed === '..') {
    return 'unnamed_file';
  }
  return collapsed.slice(0, 180);
};

/**
 * Generates a URL-safe slug from an organization name.
 */
export const slugify = (input = '') => {
  const base = String(input)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return base || 'organization';
};

/**
 * Generates a unique slug suffix to prevent collisions.
 */
export const uniqueSlug = (name) => {
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${slugify(name)}-${suffix}`;
};

/**
 * Computes SHA-256 hex digest of a Buffer or string.
 */
export const sha256Hex = (value) =>
  crypto.createHash('sha256').update(value).digest('hex');

/**
 * Generates a cryptographically strong opaque token (returned once to caller;
 * only its SHA-256 hash is persisted in PostgreSQL).
 */
export const generateOpaqueToken = (bytes = 32) =>
  crypto.randomBytes(bytes).toString('base64url');

/**
 * Escapes LIKE/ILIKE wildcard characters in user search strings.
 */
export const escapeLikeQuery = (value = '') =>
  String(value).replace(/[\\%_]/g, (match) => `\\${match}`).trim();

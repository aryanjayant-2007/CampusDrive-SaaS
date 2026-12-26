import { ApiError } from '../utils/ApiError.js';

/**
 * Fetches all organization memberships (with organization details) for a user.
 */
export const getUserMemberships = async (supabase, userId) => {
  const { data, error } = await supabase
    .from('organization_members')
    .select(
      `
      id,
      organization_id,
      role,
      joined_at,
      organizations (
        id,
        name,
        slug,
        description,
        logo_url,
        plan,
        status,
        storage_limit_bytes,
        storage_used_bytes,
        max_file_size_bytes,
        allow_public_links,
        default_link_expiry_hours,
        created_at,
        updated_at
      )
    `
    )
    .eq('user_id', userId)
    .order('joined_at', { ascending: true });

  if (error) {
    throw ApiError.internal(`Failed to load organization memberships: ${error.message}`);
  }

  return (data || [])
    .filter((row) => row.organizations)
    .map((row) => ({
      membershipId: row.id,
      organizationId: row.organization_id,
      role: row.role,
      joinedAt: row.joined_at,
      organization: row.organizations,
    }));
};

/**
 * Ensures a folder belongs strictly to the active organization and is not deleted.
 */
export const assertFolderInOrganization = async (supabase, organizationId, folderId) => {
  if (!folderId) return null;
  const { data, error } = await supabase
    .from('folders')
    .select('id, organization_id, parent_id, name, is_deleted')
    .eq('id', folderId)
    .eq('organization_id', organizationId)
    .maybeSingle();

  if (error) {
    throw ApiError.internal(`Failed to verify folder: ${error.message}`);
  }
  if (!data || data.is_deleted) {
    throw ApiError.notFound('Target folder does not exist in this organization', 'FOLDER_NOT_FOUND');
  }
  return data;
};

/**
 * Ensures a file belongs strictly to the active organization.
 */
export const assertFileInOrganization = async (supabase, organizationId, fileId, { includeDeleted = false } = {}) => {
  let query = supabase
    .from('files')
    .select('*')
    .eq('id', fileId)
    .eq('organization_id', organizationId);

  if (!includeDeleted) {
    query = query.eq('is_deleted', false);
  }

  const { data, error } = await query.maybeSingle();

  if (error) {
    throw ApiError.internal(`Failed to verify file: ${error.message}`);
  }
  if (!data) {
    throw ApiError.notFound('File not found in this organization', 'FILE_NOT_FOUND');
  }
  return data;
};

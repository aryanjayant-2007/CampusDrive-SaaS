import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Extracts and validates the active organization (tenant) context for a request.
 * Priority: X-Organization-Id header -> req.params.orgId -> req.query.organization_id -> req.body.organization_id.
 * Also rejects conflicting organization IDs to prevent cross-tenant parameter tampering!
 */
export const requireOrgContext = ({ allowSuspendedForSuperAdmin = false } = {}) =>
  asyncHandler(async (req, _res, next) => {
    const headerOrgId = req.headers['x-organization-id']?.toString().trim() || null;
    const queryOrgId = req.query?.organization_id?.toString().trim() || null;
    const bodyOrgId =
      req.body && typeof req.body === 'object' && req.body.organization_id
        ? String(req.body.organization_id).trim()
        : null;

    // Cross-tenant tampering guard: reject if caller specifies two DIFFERENT org IDs
    const suppliedIds = [headerOrgId, queryOrgId, bodyOrgId].filter(Boolean);
    const uniqueSupplied = [...new Set(suppliedIds)];

    if (uniqueSupplied.length > 1) {
      throw ApiError.forbidden(
        'Conflicting organization identifiers supplied in request.',
        'TENANT_MISMATCH'
      );
    }

    const organizationId = uniqueSupplied[0] || null;
    if (!organizationId) {
      throw ApiError.badRequest(
        'Organization context is required. Provide X-Organization-Id header.',
        null,
        'ORG_CONTEXT_REQUIRED'
      );
    }

    if (!UUID_REGEX.test(organizationId)) {
      throw ApiError.badRequest('Invalid organization ID format.', null, 'INVALID_ORG_ID');
    }

    const supabase = req.supabase;

    const { data: organization, error: orgError } = await supabase
      .from('organizations')
      .select('*')
      .eq('id', organizationId)
      .maybeSingle();

    if (orgError) {
      throw ApiError.internal(`Failed to verify organization: ${orgError.message}`);
    }
    if (!organization) {
      throw ApiError.notFound('Organization not found.', 'ORG_NOT_FOUND');
    }

    // Super Admin can inspect organizations even without explicit membership
    if (req.isSuperAdmin) {
      if (organization.status === 'suspended' && !allowSuspendedForSuperAdmin) {
        req.organizationSuspended = true;
      }
      req.organizationId = organization.id;
      req.organization = organization;
      req.orgRole = 'super_admin';
      return next();
    }

    const { data: membership, error: memberError } = await supabase
      .from('organization_members')
      .select('id, role, joined_at')
      .eq('organization_id', organization.id)
      .eq('user_id', req.user.id)
      .maybeSingle();

    if (memberError) {
      throw ApiError.internal(`Failed to verify organization membership: ${memberError.message}`);
    }

    if (!membership) {
      throw ApiError.forbidden(
        'You do not have permission to access this organization.',
        'CROSS_TENANT_ACCESS_DENIED'
      );
    }

    if (organization.status === 'suspended') {
      throw ApiError.forbidden(
        'This organization has been suspended by a platform administrator.',
        'ORG_SUSPENDED'
      );
    }

    req.organizationId = organization.id;
    req.organization = organization;
    req.orgRole = membership.role;
    req.membership = membership;
    next();
  });

/**
 * Requires Organization Admin role (or platform Super Admin).
 */
export const requireOrgAdmin = (req, _res, next) => {
  if (req.isSuperAdmin || req.orgRole === 'org_admin') {
    return next();
  }
  return next(
    ApiError.forbidden(
      'Organization Admin privileges are required for this action.',
      'ORG_ADMIN_REQUIRED'
    )
  );
};

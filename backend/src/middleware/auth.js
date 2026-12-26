
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getSupabaseAdmin } from '../config/supabase.js';

const extractBearerToken = (req) => {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
};

export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);

  if (!token) {
    throw ApiError.unauthorized(
      'Missing Bearer authorization token',
      'MISSING_TOKEN'
    );
  }

  // Verify user token
  const supabase = req.supabase;
  const { data: authData, error: authError } =
    await supabase.auth.getUser(token);

  if (authError || !authData?.user) {
    throw ApiError.unauthorized(
      'Invalid or expired authentication token',
      'INVALID_TOKEN'
    );
  }

  const authUser = authData.user;
// DEBUG: Check authentication and admin client
console.log('========== AUTH DEBUG ==========');
console.log('[AUTH DEBUG] User ID:', authUser.id);
console.log('[AUTH DEBUG] Email:', authUser.email);

const adminSupabase = getSupabaseAdmin();

console.log(
  '[AUTH DEBUG] Admin client initialized:',
  !!adminSupabase
);
  // Use admin client for backend profile operations
  let { data: profile, error: profileError } = await adminSupabase
    .from('profiles')
    .select(`
      id, email, full_name, avatar_url, job_title,
      global_role, is_active, last_login_at,
      created_at, updated_at
    `)
    .eq('id', authUser.id)
    .maybeSingle();
// DEBUG: Check profile query result
console.log('[AUTH DEBUG] Profile error:', profileError);
console.log('[AUTH DEBUG] Profile found:', !!profile);
console.log('================================');
  if (profileError) {
    throw ApiError.internal(
      `Failed to load user profile: ${profileError.message}`
    );
  }

  // Create missing profile
  if (!profile) {
    const derivedName =
      authUser.user_metadata?.full_name?.trim() ||
      authUser.email?.split('@')[0] ||
      'CampusDrive User';

    const { data: insertedProfile, error: insertError } =
      await adminSupabase
        .from('profiles')
        .insert({
          id: authUser.id,
          email: (authUser.email || '').toLowerCase(),
          full_name: derivedName.slice(0, 120),
          avatar_url: authUser.user_metadata?.avatar_url || null,
        })
        .select(`
          id, email, full_name, avatar_url, job_title,
          global_role, is_active, last_login_at,
          created_at, updated_at
        `)
        .single();

    if (insertError) {
      throw ApiError.internal(
        `Failed to initialize user profile: ${insertError.message}`
      );
    }

    profile = insertedProfile;
  }

  if (!profile.is_active) {
    throw ApiError.forbidden(
      'Your account has been deactivated. Contact an administrator.',
      'ACCOUNT_DISABLED'
    );
  }

  req.accessToken = token;
  req.user = authUser;
  req.profile = profile;
  req.isSuperAdmin = profile.global_role === 'super_admin';

  req.adminSupabase = getSupabaseAdmin();

  next();
});

export const requireSuperAdmin = (req, _res, next) => {
  if (!req.isSuperAdmin) {
    return next(
      ApiError.forbidden(
        'Super Admin privileges required',
        'SUPER_ADMIN_REQUIRED'
      )
    );
  }

  return next();
};

import { createClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from './env.js';

let cachedAdminClient = null;

/**
 * Returns the server-side Supabase admin client using the service_role key.
 * CRITICAL: This client bypasses RLS, so every route/service using it MUST
 * enforce explicit authentication, role checks, and organization_id scoping.
 */
export const getSupabaseAdmin = () => {
  if (cachedAdminClient) return cachedAdminClient;
  if (!isSupabaseConfigured()) {
    const err = new Error(
      'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.'
    );
    err.statusCode = 503;
    err.code = 'SUPABASE_NOT_CONFIGURED';
    throw err;
  }

  cachedAdminClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  return cachedAdminClient;
};

/**
 * Creates a request-scoped Supabase client using the caller's JWT token
 * so queries run under PostgreSQL RLS policies when anon key is available.
 */
export const createUserScopedClient = (accessToken) => {
  if (!env.supabaseUrl || !env.supabaseAnonKey || !accessToken) return null;
  return createClient(env.supabaseUrl, env.supabaseAnonKey, {
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
};

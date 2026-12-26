import dotenv from 'dotenv';

dotenv.config();

const parseOrigins = (raw) => {
  if (!raw) return ['http://localhost:5173'];
  return raw
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
};

const toPositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  isTest: process.env.NODE_ENV === 'test',
  port: toPositiveInt(process.env.PORT, 5000),
  corsOrigins: parseOrigins(process.env.CORS_ORIGIN),
  frontendUrl: (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  studentRollNo: (process.env.STUDENT_ROLL_NO || '').trim(),
  supabaseUrl: (process.env.SUPABASE_URL || '').trim(),
  supabaseAnonKey: (process.env.SUPABASE_ANON_KEY || '').trim(),
  supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
  storageBucket: (process.env.SUPABASE_STORAGE_BUCKET || 'campusdrive-vault').trim(),
  signedUrlExpirySeconds: Math.min(toPositiveInt(process.env.SIGNED_URL_EXPIRY_SECONDS, 120), 600),
  maxFileSizeBytes: toPositiveInt(process.env.MAX_FILE_SIZE_MB, 25) * 1024 * 1024,
  maxFilesPerUpload: Math.min(toPositiveInt(process.env.MAX_FILES_PER_UPLOAD, 10), 20),
  rateLimitWindowMs: toPositiveInt(process.env.RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000),
  rateLimitMaxRequests: toPositiveInt(process.env.RATE_LIMIT_MAX_REQUESTS, 300),
  authRateLimitMax: toPositiveInt(process.env.AUTH_RATE_LIMIT_MAX, 60),
};

export const isSupabaseConfigured = () =>
  Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);

export const validateRuntimeEnv = () => {
  const missing = [];
  if (!env.supabaseUrl) missing.push('SUPABASE_URL');
  if (!env.supabaseServiceRoleKey) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!env.studentRollNo) missing.push('STUDENT_ROLL_NO');
  return missing;
};

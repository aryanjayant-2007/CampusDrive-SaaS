import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { getSupabaseAdmin } from './config/supabase.js';
import { apiRateLimiter } from './middleware/rateLimiter.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import healthRoutes from './routes/healthRoutes.js';
import apiRoutes from './routes/index.js';

/**
 * Factory to build the Express app.
 * Accepts an optional `supabaseClient` override so automated tests can inject
 * an isolated mock without touching live Supabase infrastructure.
 */
export const createApp = ({ supabaseClient = null } = {}) => {
  const app = express();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Security headers
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // Strict CORS allowlist
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow server-to-server requests (curl, health checks, Render monitors)
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        if (env.corsOrigins.includes('*') || env.corsOrigins.includes(normalized)) {
          return callback(null, true);
        }
        return callback(new Error('CORS_NOT_ALLOWED'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Organization-Id'],
      maxAge: 86400,
    })
  );

  // Request logging (disabled during automated test runs)
  if (!env.isTest) {
    app.use(morgan(env.isProd ? 'combined' : 'dev'));
  }

  // Body parsing with conservative payload limits
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Health endpoint MUST remain lightweight & independent of Supabase availability
  app.use('/health', healthRoutes);

  // Attach Supabase client per request for API routes
  app.use('/api', apiRateLimiter, (req, _res, next) => {
    try {
      req.supabase = supabaseClient || getSupabaseAdmin();
      next();
    } catch (err) {
      next(err);
    }
  });

  app.use('/api', apiRoutes);

  // Friendly root endpoint
  app.get('/', (_req, res) => {
    res.json({
      service: 'CampusDrive Multi-Tenant SaaS File Vault API',
      version: '1.0.0',
      health: '/health',
      api: '/api',
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

export default createApp();

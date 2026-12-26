import app from './app.js';
import { env, validateRuntimeEnv } from './config/env.js';

const missingEnv = validateRuntimeEnv();
if (missingEnv.length > 0) {
  console.warn(
    `[CampusDrive] Notice: missing environment variables: ${missingEnv.join(', ')}. ` +
      'See backend/.env.example for setup instructions.'
  );
}

const server = app.listen(env.port, () => {
  console.log(
    `[CampusDrive API] running on http://localhost:${env.port} (${env.nodeEnv})`
  );
  console.log(`[CampusDrive API] health endpoint: http://localhost:${env.port}/health`);
});

const shutdown = (signal) => {
  console.log(`\n[CampusDrive API] received ${signal}, shutting down gracefully...`);
  server.close(() => {
    console.log('[CampusDrive API] server closed.');
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

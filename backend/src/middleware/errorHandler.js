import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';

export const notFoundHandler = (req, _res, next) => {
  next(ApiError.notFound(`Endpoint not found: ${req.method} ${req.originalUrl}`, 'ROUTE_NOT_FOUND'));
};

/**
 * Centralized secure error handler.
 * Never leaks stack traces or internal secrets in production.
 */
export const errorHandler = (err, _req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected error occurred';
  let details = err.details || null;

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      statusCode = 413;
      code = 'FILE_TOO_LARGE';
      message = `File exceeds maximum allowed size of ${Math.round(env.maxFileSizeBytes / (1024 * 1024))} MB.`;
    } else if (err.code === 'LIMIT_FILE_COUNT') {
      statusCode = 400;
      code = 'TOO_MANY_FILES';
      message = `You can upload at most ${env.maxFilesPerUpload} files at once.`;
    } else {
      statusCode = 400;
      code = 'UPLOAD_ERROR';
      message = err.message;
    }
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Malformed JSON request body.';
  } else if (err.message === 'CORS_NOT_ALLOWED') {
    statusCode = 403;
    code = 'CORS_FORBIDDEN';
    message = 'Origin is not permitted by CORS policy.';
  }

  if (statusCode >= 500 && env.isProd) {
    message = 'An internal server error occurred. Please try again later.';
    details = null;
  }

  if (statusCode >= 500 && !env.isTest) {
    console.error(`[ERROR] ${code} (${statusCode}):`, err.stack || err.message);
  }

  const payload = {
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  };

  if (!env.isProd && statusCode >= 500 && err.stack && !env.isTest) {
    payload.error.stack = err.stack;
  }

  res.status(statusCode).json(payload);
};

import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const buildLimiter = ({ windowMs, max, message }) =>
  rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.isTest,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message,
      },
    },
  });

export const apiRateLimiter = buildLimiter({
  windowMs: env.rateLimitWindowMs,
  max: env.rateLimitMaxRequests,
  message: 'Too many requests from this IP. Please slow down and try again later.',
});

export const authRateLimiter = buildLimiter({
  windowMs: env.rateLimitWindowMs,
  max: env.authRateLimitMax,
  message: 'Too many authentication attempts. Please wait a few minutes.',
});

export const uploadRateLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 60,
  message: 'Upload rate limit exceeded. Please try again shortly.',
});

export const publicLinkRateLimiter = buildLimiter({
  windowMs: 15 * 60 * 1000,
  max: 120,
  message: 'Too many share link requests. Please try again shortly.',
});

import { Router } from 'express';
import {
  createShare,
  listShares,
  resolveShareLink,
  revokeShare,
} from '../controllers/shareController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireOrgContext } from '../middleware/tenant.js';
import { publicLinkRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import {
  createShareSchema,
  listSharesQuerySchema,
  shareTokenParamSchema,
} from '../validators/shareValidators.js';

const router = Router();

// Public share link resolution (validates SHA-256 token hash, expiry, revocation & org status)
router.get(
  '/link/:token',
  publicLinkRateLimiter,
  validate({ params: shareTokenParamSchema }),
  resolveShareLink
);

// Authenticated, tenant-scoped share management
router.use(requireAuth, requireOrgContext());

router.get('/', validate({ query: listSharesQuerySchema }), listShares);
router.post('/', validate({ body: createShareSchema }), createShare);
router.delete('/:id', validate({ params: idParamSchema }), revokeShare);

export default router;

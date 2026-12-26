import { Router } from 'express';
import { getMe, updateMe } from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';
import { authRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';
import { updateProfileSchema } from '../validators/organizationValidators.js';

const router = Router();

router.use(authRateLimiter, requireAuth);
router.get('/me', getMe);
router.patch('/me', validate({ body: updateProfileSchema }), updateMe);

export default router;

import { Router } from 'express';
import { getPlatformOverview, manageOrganization } from '../controllers/adminController.js';
import { requireAuth, requireSuperAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { superAdminUpdateOrgSchema } from '../validators/organizationValidators.js';

const router = Router();

router.use(requireAuth, requireSuperAdmin);

router.get('/overview', getPlatformOverview);
router.patch(
  '/organizations/:id',
  validate({ params: idParamSchema, body: superAdminUpdateOrgSchema }),
  manageOrganization
);

export default router;

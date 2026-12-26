import { Router } from 'express';
import {
  createOrganization,
  getOrganizationById,
  listOrganizations,
  updateOrganization,
} from '../controllers/organizationController.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import {
  createOrganizationSchema,
  updateOrganizationSchema,
} from '../validators/organizationValidators.js';

const router = Router();

router.use(requireAuth);

router.get('/', listOrganizations);
router.post('/', validate({ body: createOrganizationSchema }), createOrganization);
router.get('/:id', validate({ params: idParamSchema }), getOrganizationById);
router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateOrganizationSchema }),
  updateOrganization
);

export default router;

import { Router } from 'express';
import {
  inviteMember,
  listMembers,
  removeMember,
  revokeInvitation,
  updateMemberRole,
} from '../controllers/memberController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireOrgAdmin, requireOrgContext } from '../middleware/tenant.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import { inviteMemberSchema, updateMemberSchema } from '../validators/memberValidators.js';

const router = Router();

router.use(requireAuth, requireOrgContext());

router.get('/', listMembers);
router.post('/invite', requireOrgAdmin, validate({ body: inviteMemberSchema }), inviteMember);
router.delete(
  '/invitations/:id',
  requireOrgAdmin,
  validate({ params: idParamSchema }),
  revokeInvitation
);
router.patch(
  '/:id',
  requireOrgAdmin,
  validate({ params: idParamSchema, body: updateMemberSchema }),
  updateMemberRole
);
router.delete('/:id', requireOrgAdmin, validate({ params: idParamSchema }), removeMember);

export default router;

import { Router } from 'express';
import {
  createFolder,
  deleteFolder,
  listFolders,
  updateFolder,
} from '../controllers/folderController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireOrgContext } from '../middleware/tenant.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import {
  createFolderSchema,
  listFoldersQuerySchema,
  updateFolderSchema,
} from '../validators/folderValidators.js';

const router = Router();

router.use(requireAuth, requireOrgContext());

router.get('/', validate({ query: listFoldersQuerySchema }), listFolders);
router.post('/', validate({ body: createFolderSchema }), createFolder);
router.patch('/:id', validate({ params: idParamSchema, body: updateFolderSchema }), updateFolder);
router.delete('/:id', validate({ params: idParamSchema }), deleteFolder);

export default router;

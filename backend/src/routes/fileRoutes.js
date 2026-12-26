import { Router } from 'express';
import {
  deleteFile,
  downloadFile,
  getFileById,
  listFiles,
  updateFile,
  uploadFiles,
} from '../controllers/fileController.js';
import { requireAuth } from '../middleware/auth.js';
import { requireOrgContext } from '../middleware/tenant.js';
import { uploadRateLimiter } from '../middleware/rateLimiter.js';
import { uploadMiddleware } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { idParamSchema } from '../validators/commonValidators.js';
import {
  deleteFileQuerySchema,
  downloadFileBodySchema,
  listFilesQuerySchema,
  updateFileSchema,
} from '../validators/fileValidators.js';
import { env } from '../config/env.js';

const router = Router();

router.use(requireAuth, requireOrgContext());

router.get('/', validate({ query: listFilesQuerySchema }), listFiles);
router.post(
  '/',
  uploadRateLimiter,
  uploadMiddleware.array('files', env.maxFilesPerUpload),
  uploadFiles
);
router.get('/:id', validate({ params: idParamSchema }), getFileById);
router.patch('/:id', validate({ params: idParamSchema, body: updateFileSchema }), updateFile);
router.delete(
  '/:id',
  validate({ params: idParamSchema, query: deleteFileQuerySchema }),
  deleteFile
);
router.post(
  '/:id/download',
  validate({ params: idParamSchema, body: downloadFileBodySchema }),
  downloadFile
);

export default router;

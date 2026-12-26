import multer from 'multer';
import { env } from '../config/env.js';

const storage = multer.memoryStorage();

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: env.maxFileSizeBytes,
    files: env.maxFilesPerUpload,
    fields: 10,
  },
});

import { z } from 'zod';
import { uuidSchema } from './commonValidators.js';

export const listFilesQuerySchema = z.object({
  folder_id: z.union([uuidSchema, z.literal('root'), z.literal('')]).optional(),
  search: z.string().max(120).optional(),
  category: z
    .enum(['all', 'document', 'spreadsheet', 'presentation', 'image', 'video', 'archive', 'text', 'other'])
    .optional(),
  extension: z.string().max(16).optional(),
  trashed: z.enum(['true', 'false']).optional(),
  recent: z.enum(['true', 'false']).optional(),
  sort_by: z.enum(['name', 'size_bytes', 'created_at', 'updated_at', 'deleted_at']).default('created_at'),
  sort_order: z.enum(['asc', 'desc']).default('desc'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const updateFileSchema = z
  .object({
    name: z.string().trim().min(1, 'File name is required').max(255).optional(),
    folder_id: uuidSchema.nullable().optional(),
    description: z.string().max(1000).nullable().optional(),
    restore: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const deleteFileQuerySchema = z.object({
  permanent: z.enum(['true', 'false']).optional(),
});

export const downloadFileBodySchema = z
  .object({
    mode: z.enum(['download', 'preview']).default('download'),
  })
  .optional();

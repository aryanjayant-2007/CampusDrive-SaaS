import { z } from 'zod';
import { uuidSchema } from './commonValidators.js';

export const listFoldersQuerySchema = z.object({
  parent_id: z.union([uuidSchema, z.literal('root'), z.literal('')]).optional(),
  all: z.enum(['true', 'false']).optional(),
  search: z.string().max(120).optional(),
});

export const createFolderSchema = z.object({
  name: z.string().trim().min(1, 'Folder name is required').max(120),
  parent_id: uuidSchema.nullable().optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid hex code')
    .default('#4F46E5'),
});

export const updateFolderSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    parent_id: uuidSchema.nullable().optional(),
    color: z
      .string()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Color must be a valid hex code')
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

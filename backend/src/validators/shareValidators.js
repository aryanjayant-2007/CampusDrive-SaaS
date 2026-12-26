import { z } from 'zod';
import { uuidSchema } from './commonValidators.js';

export const createShareSchema = z
  .object({
    file_id: uuidSchema,
    permission: z.enum(['view', 'download']).default('view'),
    is_public_link: z.boolean().default(false),
    shared_with_user_id: uuidSchema.optional(),
    expires_in_hours: z.coerce.number().int().min(1).max(720).nullable().optional(),
  })
  .refine(
    (data) => data.is_public_link || Boolean(data.shared_with_user_id),
    {
      message: 'Specify shared_with_user_id for member shares or set is_public_link to true.',
      path: ['shared_with_user_id'],
    }
  );

export const listSharesQuerySchema = z.object({
  scope: z.enum(['all', 'created', 'received', 'links']).default('all'),
  file_id: uuidSchema.optional(),
  include_revoked: z.enum(['true', 'false']).default('false'),
});

export const shareTokenParamSchema = z.object({
  token: z.string().min(16).max(128),
});

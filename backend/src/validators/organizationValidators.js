import { z } from 'zod';

export const createOrganizationSchema = z.object({
  name: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(120),
  description: z.string().trim().max(500).optional(),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug can contain lowercase letters, numbers, and hyphens only')
    .max(80)
    .optional(),
});

export const updateOrganizationSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    allow_public_links: z.boolean().optional(),
    default_link_expiry_hours: z.coerce.number().int().min(1).max(720).optional(),
    max_file_size_bytes: z.coerce.number().int().min(1048576).max(52428800).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const superAdminUpdateOrgSchema = z
  .object({
    status: z.enum(['active', 'suspended']).optional(),
    plan: z.enum(['free', 'starter', 'pro', 'enterprise']).optional(),
    storage_limit_bytes: z.coerce.number().int().min(10485760).optional(), // >= 10 MB
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const updateProfileSchema = z
  .object({
    full_name: z.string().trim().min(1).max(120).optional(),
    job_title: z.string().trim().max(100).nullable().optional(),
    avatar_url: z.string().url().max(500).nullable().optional().or(z.literal('')),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one profile field must be provided',
  });

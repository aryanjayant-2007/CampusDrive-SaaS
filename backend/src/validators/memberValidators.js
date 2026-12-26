import { z } from 'zod';

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email('A valid email address is required'),
  role: z.enum(['org_admin', 'org_member']).default('org_member'),
});

export const updateMemberSchema = z.object({
  role: z.enum(['org_admin', 'org_member']),
});

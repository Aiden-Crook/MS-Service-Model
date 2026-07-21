import { z } from 'zod';

export const tenantMembershipSchema = z.object({
  tenantId: z.string().min(1, 'Tenant ID is required'),
  role: z.string().min(1, 'Role is required'),
  remove: z.boolean().optional(),
});

export const userFormSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  role: z.enum(['user', 'org_admin', 'superadmin']),
  organizationId: z.string().optional(),
  password: z.string().min(6, 'Password must be at least 6 characters').optional(),
  tenantMemberships: z.array(tenantMembershipSchema).optional(),
});

export type UserFormValues = z.infer<typeof userFormSchema>;

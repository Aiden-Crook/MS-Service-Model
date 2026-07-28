import { z } from 'zod';

// Mirrors apps/backend/src/utils/password-policy.ts - keep both in sync.
export const passwordSchema = z
  .string()
  .min(10, { message: 'Password must be at least 10 characters' })
  .regex(/[a-zA-Z]/, { message: 'Password must contain at least one letter' })
  .regex(/[0-9]/, { message: 'Password must contain at least one number' });

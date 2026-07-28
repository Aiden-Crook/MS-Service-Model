import { Request } from 'express';
import { Permission } from './rbac.types';

export interface AuthenticatedRequest extends Request {
  user?: JWTPayload;
  tenantId?: string;
  tenantRole?: string;
  permissions?: Permission[];
}

export interface TenantMembership {
  id: string;
  userId: string;
  tenantId: string;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface User {
  id: string;
  email: string;
  name?: string | null;
  password: string;
  role: string;
  isActive: boolean;
  organizationId?: string | null;
  language: string;
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
  tenantMemberships?: TenantMembership[];
}

export interface UserWithoutPassword extends Omit<User, 'password'> {}

export interface RegisterInput {
  email: string;
  password: string;
  name?: string;
  organizationName?: string; // Optional: create org on register
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResponse {
  user: UserWithoutPassword;
  token: string;
}

export interface JWTPayload {
  userId: string;
  email: string;
  role: string;
  organizationId?: string;
  // Standard JWT claims attached by jsonwebtoken at sign/verify time, not set by us directly.
  iat?: number;
  exp?: number;
}

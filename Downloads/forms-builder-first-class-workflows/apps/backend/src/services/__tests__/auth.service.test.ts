import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { AuthService } from '../auth.service';
import { prisma } from '../../lib/prisma';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { loginLockoutService } from '../login-lockout.service';
import { sessionRevocationService } from '../session-revocation.service';

jest.mock('../../lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn()
    },
    organization: {
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn()
    },
    tenant: {
      findUnique: jest.fn()
    },
    tenantMember: {
      create: jest.fn()
    }
  }
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
  compare: jest.fn()
}));

jest.mock('jsonwebtoken', () => ({
  sign: jest.fn(),
  verify: jest.fn(),
  JsonWebTokenError: class JsonWebTokenError extends Error {},
  TokenExpiredError: class TokenExpiredError extends Error {}
}));

jest.mock('../login-lockout.service', () => ({
  loginLockoutService: {
    isLockedOut: jest.fn(),
    recordFailedAttempt: jest.fn(),
    resetAttempts: jest.fn()
  }
}));

jest.mock('../session-revocation.service', () => ({
  sessionRevocationService: {
    invalidateAllSessions: jest.fn(),
    isTokenRevoked: jest.fn()
  }
}));

jest.mock('../email.service', () => ({
  emailService: {
    sendPasswordResetEmail: jest.fn()
  }
}));

const mockDbUser = (overrides: Record<string, any> = {}) => ({
  id: 'user-1',
  email: 'test@example.com',
  name: 'Test User',
  password: 'hashed-password',
  role: 'user',
  department: null,
  language: 'en-US',
  timezone: 'UTC',
  isActive: true,
  organizationId: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides
});

describe('AuthService', () => {
  let authService: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = 'test-secret';
    jest.mocked(loginLockoutService.isLockedOut).mockResolvedValue({ locked: false });
    authService = new AuthService();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('register', () => {
    it('should throw if a user with this email already exists', async () => {
      jest.mocked(prisma.user.findUnique).mockResolvedValue(mockDbUser({ id: 'existing-user' }));

      await expect(
        authService.register({ email: 'test@example.com', password: 'correctHorse99', name: 'Test User' })
      ).rejects.toThrow('User with this email already exists');
    });

    it('should throw if the password fails the password policy', async () => {
      jest.mocked(prisma.user.findUnique).mockResolvedValue(null);

      await expect(
        authService.register({ email: 'test@example.com', password: 'weak', name: 'Test User' })
      ).rejects.toThrow('Password must be at least 10 characters long');
    });

    it('should create a fresh org+tenant and register the user as org_owner when no matching org domain exists', async () => {
      jest.mocked(prisma.user.findUnique).mockResolvedValue(null); // no existing user
      jest.mocked(prisma.user.count).mockResolvedValue(5); // not the first user
      jest.mocked(prisma.organization.findFirst).mockResolvedValue(null); // no domain match
      jest.mocked(prisma.organization.findUnique).mockResolvedValue(null); // slug is free
      jest.mocked(prisma.tenant.findUnique).mockResolvedValue(null); // slug is free
      (bcrypt.hash as unknown as jest.Mock<any>).mockResolvedValue('hashed-password');
      // organization.create is called with `include: { tenants: true }` in the real
      // code, so its actual runtime shape does carry `tenants` - Prisma's static
      // payload typing can't express that generically here, hence the `as any`.
      jest.mocked(prisma.organization.create).mockResolvedValue({
        id: 'org-1',
        tenants: [{ id: 'tenant-1' }]
      } as any);
      jest.mocked(prisma.user.create).mockResolvedValue(mockDbUser({ role: 'org_owner', organizationId: 'org-1' }));
      jest.mocked(prisma.tenantMember.create).mockResolvedValue({} as any);
      (jwt.sign as unknown as jest.Mock<any>).mockReturnValue('mock-token');

      const result = await authService.register({
        email: 'test@example.com',
        password: 'correctHorse99',
        name: 'Test User'
      });

      expect(result.user.email).toBe('test@example.com');
      expect(result.user.role).toBe('org_owner');
      expect(result.token).toBe('mock-token');
      expect(prisma.organization.create).toHaveBeenCalled();
      expect(prisma.tenantMember.create).toHaveBeenCalledWith({
        data: { userId: 'user-1', tenantId: 'tenant-1', role: 'admin' }
      });
    });
  });

  describe('login', () => {
    it('should login a user with valid credentials', async () => {
      jest.mocked(prisma.user.findUnique).mockResolvedValue(mockDbUser());
      (bcrypt.compare as unknown as jest.Mock<any>).mockResolvedValue(true);
      (jwt.sign as unknown as jest.Mock<any>).mockReturnValue('mock-token');

      const result = await authService.login({ email: 'test@example.com', password: 'correctHorse99' });

      expect(result.user.email).toBe('test@example.com');
      expect(result.token).toBe('mock-token');
      expect(loginLockoutService.resetAttempts).toHaveBeenCalledWith('test@example.com');
    });

    it('should throw and record a failed attempt if the user is not found', async () => {
      jest.mocked(prisma.user.findUnique).mockResolvedValue(null);

      await expect(
        authService.login({ email: 'test@example.com', password: 'correctHorse99' })
      ).rejects.toThrow('Invalid email or password');
      expect(loginLockoutService.recordFailedAttempt).toHaveBeenCalledWith('test@example.com');
    });

    it('should throw and record a failed attempt if the password is incorrect', async () => {
      jest.mocked(prisma.user.findUnique).mockResolvedValue(mockDbUser());
      (bcrypt.compare as unknown as jest.Mock<any>).mockResolvedValue(false);

      await expect(
        authService.login({ email: 'test@example.com', password: 'wrong-password' })
      ).rejects.toThrow('Invalid email or password');
      expect(loginLockoutService.recordFailedAttempt).toHaveBeenCalledWith('test@example.com');
    });

    it('should reject login while the account is locked out, without checking the password', async () => {
      jest.mocked(loginLockoutService.isLockedOut).mockResolvedValue({ locked: true, retryAfterSeconds: 300 });

      await expect(
        authService.login({ email: 'test@example.com', password: 'correctHorse99' })
      ).rejects.toThrow('Too many failed login attempts');
      expect(prisma.user.findUnique).not.toHaveBeenCalled();
    });

    it('should throw if the account is deactivated', async () => {
      jest.mocked(prisma.user.findUnique).mockResolvedValue(mockDbUser({ isActive: false }));

      await expect(
        authService.login({ email: 'test@example.com', password: 'correctHorse99' })
      ).rejects.toThrow('Account is deactivated');
    });
  });

  describe('verifyToken', () => {
    it('should verify a valid token', () => {
      const mockPayload = { userId: 'user-1', email: 'test@example.com', role: 'user' };
      (jwt.verify as unknown as jest.Mock<any>).mockReturnValue(mockPayload);

      const result = authService.verifyToken('valid-token');

      expect(result.userId).toBe('user-1');
      expect(jwt.verify).toHaveBeenCalledWith('valid-token', 'test-secret');
    });

    it('should throw for an invalid token', () => {
      (jwt.verify as unknown as jest.Mock<any>).mockImplementation(() => {
        throw new Error('jwt malformed');
      });

      expect(() => authService.verifyToken('invalid-token')).toThrow('Invalid or expired token');
    });
  });

  describe('requestPasswordReset', () => {
    it('should generate a reset token and email it for an existing user', async () => {
      jest.mocked(prisma.user.findUnique).mockResolvedValue(mockDbUser());
      (jwt.sign as unknown as jest.Mock<any>).mockReturnValue('reset-token');

      const result = await authService.requestPasswordReset('test@example.com');

      expect(result.message).toBe('If an account exists, a password reset link has been sent');
    });

    it('should return the same generic message for a non-existent email (no enumeration)', async () => {
      jest.mocked(prisma.user.findUnique).mockResolvedValue(null);

      const result = await authService.requestPasswordReset('nonexistent@example.com');

      expect(result.message).toBe('If an account exists, a password reset link has been sent');
    });
  });

  describe('resetPassword', () => {
    it('should reset the password for a valid reset token and revoke existing sessions', async () => {
      (jwt.verify as unknown as jest.Mock<any>).mockReturnValue({ userId: 'user-1', email: 'test@example.com', type: 'password_reset' });
      (bcrypt.hash as unknown as jest.Mock<any>).mockResolvedValue('new-hashed-password');
      jest.mocked(prisma.user.update).mockResolvedValue(mockDbUser());

      const result = await authService.resetPassword('valid-token', 'correctHorse99');

      expect(result.message).toBe('Password has been reset successfully');
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { password: 'new-hashed-password' }
      });
      expect(sessionRevocationService.invalidateAllSessions).toHaveBeenCalledWith('user-1');
    });

    it('should throw if the token is not actually a password_reset token', async () => {
      (jwt.verify as unknown as jest.Mock<any>).mockReturnValue({ userId: 'user-1', type: 'something_else' });

      await expect(authService.resetPassword('wrong-type-token', 'correctHorse99')).rejects.toThrow('Invalid reset token');
    });

    it('should throw if the new password fails the password policy', async () => {
      (jwt.verify as unknown as jest.Mock<any>).mockReturnValue({ userId: 'user-1', type: 'password_reset' });

      await expect(authService.resetPassword('valid-token', 'weak')).rejects.toThrow('Password must be at least 10 characters long');
    });
  });
});

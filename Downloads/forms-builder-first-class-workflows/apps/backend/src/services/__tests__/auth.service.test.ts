import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { AuthService } from '../auth.service';
import { prisma } from '../../lib/prisma';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

jest.mock('../../lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn()
    },
    passwordReset: {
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
  verify: jest.fn()
}));

describe('AuthService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = 'test-secret';
    process.env.JWT_EXPIRES_IN = '1h';
    process.env.REFRESH_TOKEN_EXPIRES_IN = '7d';
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('register', () => {
    it('should register a new user successfully', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User',
        role: 'user',
        createdAt: new Date()
      };

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');
      (prisma.user.create as jest.Mock).mockResolvedValue(mockUser);
      (jwt.sign as jest.Mock).mockReturnValue('mock-token');

      const result = await AuthService.register({
        email: 'test@example.com',
        password: 'Password123!',
        firstName: 'Test',
        lastName: 'User'
      });

      expect(result.user.email).toBe('test@example.com');
      expect(result.accessToken).toBe('mock-token');
      expect(bcrypt.hash).toHaveBeenCalledWith('Password123!', 12);
    });

    it('should throw error if user already exists', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue({
        id: 'existing-user',
        email: 'test@example.com'
      });

      await expect(
        AuthService.register({
          email: 'test@example.com',
          password: 'Password123!',
          firstName: 'Test',
          lastName: 'User'
        })
      ).rejects.toThrow('User already exists');
    });

    it('should throw error if password is invalid', async () => {
      await expect(
        AuthService.register({
          email: 'test@example.com',
          password: 'weak',
          firstName: 'Test',
          lastName: 'User'
        })
      ).rejects.toThrow('Password must be at least 8 characters long');
    });
  });

  describe('login', () => {
    it('should login user with valid credentials', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        password: 'hashed-password',
        firstName: 'Test',
        lastName: 'User',
        role: 'user',
        tenantId: 'tenant-1'
      };

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (jwt.sign as jest.Mock).mockReturnValue('mock-token');

      const result = await AuthService.login('test@example.com', 'Password123!');

      expect(result.user.email).toBe('test@example.com');
      expect(result.accessToken).toBe('mock-token');
      expect(bcrypt.compare).toHaveBeenCalledWith('Password123!', 'hashed-password');
    });

    it('should throw error if user not found', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        AuthService.login('test@example.com', 'Password123!')
      ).rejects.toThrow('Invalid email or password');
    });

    it('should throw error if password is incorrect', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        password: 'hashed-password',
        firstName: 'Test',
        lastName: 'User',
        role: 'user'
      };

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await expect(
        AuthService.login('test@example.com', 'wrong-password')
      ).rejects.toThrow('Invalid email or password');
    });
  });

  describe('verifyToken', () => {
    it('should verify valid token', () => {
      const mockPayload = {
        userId: 'user-1',
        email: 'test@example.com',
        role: 'user'
      };

      (jwt.verify as jest.Mock).mockReturnValue(mockPayload);

      const result = AuthService.verifyToken('valid-token');

      expect(result.userId).toBe('user-1');
      expect(result.email).toBe('test@example.com');
      expect(jwt.verify).toHaveBeenCalledWith('valid-token', 'test-secret');
    });

    it('should throw error for invalid token', () => {
      (jwt.verify as jest.Mock).mockImplementation(() => {
        throw new Error('Invalid token');
      });

      expect(() => AuthService.verifyToken('invalid-token')).toThrow('Invalid token');
    });

    it('should throw error for expired token', () => {
      (jwt.verify as jest.Mock).mockImplementation(() => {
        const error = new Error('Token expired') as any;
        error.name = 'TokenExpiredError';
        throw error;
      });

      expect(() => AuthService.verifyToken('expired-token')).toThrow('Token expired');
    });
  });

  describe('generateTokens', () => {
    it('should generate access and refresh tokens', () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        role: 'user',
        tenantId: 'tenant-1'
      };

      (jwt.sign as jest.Mock).mockReturnValue('mock-token');

      const result = AuthService.generateTokens(mockUser as any);

      expect(result.accessToken).toBe('mock-token');
      expect(result.refreshToken).toBe('mock-token');
      expect(jwt.sign).toHaveBeenCalledTimes(2);
    });
  });

  describe('requestPasswordReset', () => {
    it('should create password reset token for existing user', async () => {
      const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        firstName: 'Test',
        lastName: 'User'
      };

      (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (prisma.passwordReset.create as jest.Mock).mockResolvedValue({
        id: 'reset-1',
        userId: 'user-1',
        token: 'reset-token',
        expiresAt: new Date()
      });

      const result = await AuthService.requestPasswordReset('test@example.com');

      expect(result).toBeDefined();
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'test@example.com' }
      });
    });

    it('should not throw error if user not found', async () => {
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(null);

      const result = await AuthService.requestPasswordReset('nonexistent@example.com');

      expect(result).toBeUndefined();
    });
  });

  describe('resetPassword', () => {
    it('should reset password with valid token', async () => {
      const mockReset = {
        id: 'reset-1',
        userId: 'user-1',
        token: 'valid-token',
        expiresAt: new Date(Date.now() + 3600000)
      };

      const mockUser = {
        id: 'user-1',
        email: 'test@example.com'
      };

      (prisma.passwordReset.findFirst as jest.Mock).mockResolvedValue(mockReset);
      (prisma.user.findUnique as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.hash as jest.Mock).mockResolvedValue('new-hashed-password');
      (prisma.user.update as jest.Mock).mockResolvedValue(mockUser);

      const result = await AuthService.resetPassword('valid-token', 'NewPassword123!');

      expect(result).toBeDefined();
      expect(bcrypt.hash).toHaveBeenCalledWith('NewPassword123!', 12);
    });

    it('should throw error if token is invalid', async () => {
      (prisma.passwordReset.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        AuthService.resetPassword('invalid-token', 'NewPassword123!')
      ).rejects.toThrow('Invalid or expired reset token');
    });

    it('should throw error if token is expired', async () => {
      const mockReset = {
        id: 'reset-1',
        userId: 'user-1',
        token: 'expired-token',
        expiresAt: new Date(Date.now() - 3600000)
      };

      (prisma.passwordReset.findFirst as jest.Mock).mockResolvedValue(mockReset);

      await expect(
        AuthService.resetPassword('expired-token', 'NewPassword123!')
      ).rejects.toThrow('Invalid or expired reset token');
    });
  });
});

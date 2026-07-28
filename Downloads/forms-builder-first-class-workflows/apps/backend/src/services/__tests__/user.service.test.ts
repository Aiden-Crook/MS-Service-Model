import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { UserService } from '../user.service';
import { prisma } from '../../lib/prisma';
import bcrypt from 'bcryptjs';

jest.mock('../../lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
    },
    organization: {
      findUnique: jest.fn(),
    },
  },
}));

jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
}));

describe('UserService', () => {
  let userService: UserService;

  beforeEach(() => {
    userService = new UserService();
    jest.resetAllMocks();
    (bcrypt.hash as any).mockResolvedValue('hashed-password');
  });

  describe('createUser', () => {
    it('should create a user successfully', async () => {
      const currentUser = { id: 'admin-1', role: 'superadmin' };
      const userData = {
        email: 'newuser@example.com',
        name: 'New User',
        password: 'correctHorse99',
        role: 'user',
      };

      (prisma.user.findUnique as any).mockResolvedValue(null);
      (prisma.user.create as any).mockResolvedValue({
        id: 'user-1',
        ...userData,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await userService.createUser(userData, currentUser);

      expect(result.email).toBe(userData.email);
      expect(prisma.user.create).toHaveBeenCalled();
    });

    it('should throw error if user already exists', async () => {
      const currentUser = { id: 'admin-1', role: 'superadmin' };
      const userData = { email: 'existing@example.com', name: 'Existing' };

      (prisma.user.findUnique as any).mockResolvedValue({ id: 'existing-1' });

      await expect(userService.createUser(userData, currentUser)).rejects.toThrow('User with this email already exists');
    });

    it('should throw error if org admin tries to create superadmin', async () => {
      const currentUser = { id: 'admin-1', role: 'org_admin', organizationId: 'org-1' };
      const userData = { email: 'new@example.com', name: 'New', role: 'superadmin' };

      // Ensure findUnique returns null so it passes the existence check
      (prisma.user.findUnique as any).mockResolvedValue(null);

      await expect(userService.createUser(userData, currentUser)).rejects.toThrow('Unauthorized: Cannot create superadmin');
    });
  });
});

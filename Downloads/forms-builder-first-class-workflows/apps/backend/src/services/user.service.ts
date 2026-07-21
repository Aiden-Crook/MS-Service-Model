import { User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma';
import { UserWithoutPassword } from '../types/auth.types';
import { logger } from '../utils/logger';
import { AppError } from '../utils/AppError';

export class UserService {
  async getUsers(currentUser: any, tenantId?: string, tenantRole?: string): Promise<UserWithoutPassword[]> {
    try {
      let whereClause: any = {};

      if (currentUser.role === 'superadmin') {
        // Superadmin sees all users
        whereClause = {};
      } else if (tenantId && tenantRole === 'admin') {
        // Tenant Admin: sees all users who are members of this tenant
        whereClause = {
          tenantMemberships: {
            some: {
              tenantId: tenantId
            }
          }
        };
      } else if ((currentUser.role === 'org_admin' || currentUser.role === 'org_owner') && currentUser.organizationId) {
        // Org admin/owner sees users in their organization
        whereClause = {
          organizationId: currentUser.organizationId
        };
      } else {
        // Regular users can't see other users list usually, or maybe just themselves?
        // For now, deny or return empty
        return [];
      }

      const users = await prisma.user.findMany({
        where: whereClause,
        orderBy: { createdAt: 'desc' },
        include: {
            organization: true
        }
      });

      return users.map(user => ({
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        isActive: user.isActive,
        organizationId: user.organizationId,
        organizationName: (user as any).organization?.name,
        language: user.language,
        timezone: user.timezone,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      }));
    } catch (error) {
      logger.error('Failed to get users', error);
      throw error;
    }
  }

  async createUser(data: any, currentUser: any): Promise<UserWithoutPassword> {
    try {
      const email = data.email.toLowerCase();

      // 1. Check if user already exists
      const existingUser = await prisma.user.findUnique({
        where: { email }
      });

      if (existingUser) {
        throw new AppError('User with this email already exists', 409);
      }

      // 2. Permission checks
      let organizationId = data.organizationId;
      let role = data.role || 'user';

      if (currentUser.role !== 'superadmin') {
        if (currentUser.role === 'org_admin' || currentUser.role === 'org_owner') {
          // Org admins can only create users in their own org
          organizationId = currentUser.organizationId;
          
          // Cannot create superadmins
          if (role === 'superadmin') {
            throw new AppError('Unauthorized: Cannot create superadmin', 403);
          }
        } else {
          throw new AppError('Unauthorized: Only admins can create users', 403);
        }
      }

      // 3. Check Org Limits if organizationId is set
      if (organizationId) {
        const org = await prisma.organization.findUnique({
          where: { id: organizationId }
        });

        if (org && org.maxUsers !== null) {
          const userCount = await prisma.user.count({
            where: { organizationId, isActive: true }
          });

          if (userCount >= org.maxUsers) {
            throw new AppError(`Organization limit reached: Maximum number of users (${org.maxUsers}) exceeded.`, 403);
          }
        }
      }

      // 4. Hash password (if provided, otherwise use a default or random one)
      // For now, let's require a password or generate a random one.
      // Usually, admin-created users might get a temporary password.
      const password = data.password || Math.random().toString(36).slice(-10);
      const hashedPassword = await bcrypt.hash(password, 12);

      // 5. Create user
      const user = await prisma.user.create({
        data: {
          email,
          name: data.name,
          password: hashedPassword,
          role,
          organizationId,
          isActive: data.isActive !== undefined ? data.isActive : true,
          timezone: data.timezone || 'UTC',
          language: data.language || 'en'
        }
      });

      logger.info('Admin created new user', { userId: user.id, email: user.email, createdBy: currentUser.id });

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        isActive: user.isActive,
        organizationId: user.organizationId,
        language: user.language,
        timezone: user.timezone,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      };
    } catch (error) {
      logger.error('Failed to create user', error);
      throw error;
    }
  }

  async getUser(userId: string, currentUser: any, tenantId?: string, tenantRole?: string): Promise<any> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          organization: true,
          tenantMemberships: {
            include: {
              tenant: true
            }
          }
        }
      });

      if (!user) {
        throw new Error('User not found');
      }

      // Permission check
      if (currentUser.role === 'superadmin') {
        // Allow
      } else if (tenantId && tenantRole === 'admin') {
        // Tenant Admin: Check if target user is in the tenant
        const isMember = user.tenantMemberships.some((tm: any) => tm.tenantId === tenantId);
        if (!isMember) {
            throw new Error('Unauthorized - User not in tenant');
        }
      } else if (currentUser.role === 'org_admin' || currentUser.role === 'org_owner') {
        if (user.organizationId !== currentUser.organizationId) {
            throw new Error('Unauthorized');
        }
      } else {
        if (currentUser.id !== userId) {
            throw new Error('Unauthorized');
        }
      }

      return {
        ...user,
        password: undefined
      };
    } catch (error) {
      logger.error('Failed to get user', error);
      throw error;
    }
  }

  async updateUser(userId: string, data: any, currentUser: any): Promise<UserWithoutPassword> {
    try {
      // 1. Check if target user exists
      const targetUser = await prisma.user.findUnique({
        where: { id: userId },
        include: { organization: true }
      });

      if (!targetUser) {
        throw new Error('User not found');
      }

      // 2. Check Permissions
      if (currentUser.role !== 'superadmin') {
        // Org Admin/Owner checks
        if (currentUser.role === 'org_admin' || currentUser.role === 'org_owner') {
          // Can only update users in same org
          if (targetUser.organizationId !== currentUser.organizationId) {
             throw new Error('Unauthorized: Cannot update user from another organization');
          }
          
          // Cannot change organizationId
          if (data.organizationId && data.organizationId !== targetUser.organizationId) {
            throw new Error('Unauthorized: Org admin cannot change user organization');
          }

          // Cannot promote to superadmin
          if (data.role === 'superadmin') {
            throw new Error('Unauthorized: Cannot promote to superadmin');
          }
        } else {
          // Regular user? Should be caught by route middleware, but safety check
          if (currentUser.id !== userId) {
             throw new Error('Unauthorized');
          }
        }
      }

      // 3. Prepare update data
      const updateData: any = {};
      if (data.name !== undefined) updateData.name = data.name;
      if (data.email !== undefined) updateData.email = data.email;
      if (data.isActive !== undefined) updateData.isActive = data.isActive;
      
      // Role updates
      if (data.role) {
        updateData.role = data.role;
      }

      // Check Organization Limits if changing Org or Activating
      const targetOrgId = data.organizationId !== undefined ? data.organizationId : targetUser.organizationId;
      const targetIsActive = data.isActive !== undefined ? data.isActive : targetUser.isActive;
      
      const isMovingOrg = data.organizationId && data.organizationId !== targetUser.organizationId;
      const isActivating = data.isActive === true && targetUser.isActive === false;

      if (targetOrgId && targetIsActive && (isMovingOrg || isActivating)) {
           const org = await prisma.organization.findUnique({
                 where: { id: targetOrgId },
                 select: { maxUsers: true }
           });

           if (org && org.maxUsers !== null) {
                 const currentCount = await prisma.user.count({
                     where: { 
                         organizationId: targetOrgId,
                         isActive: true
                     }
                 });
                 
                 if (currentCount >= org.maxUsers) {
                     throw new AppError(`Organization limit reached: Maximum number of users (${org.maxUsers}) exceeded.`, 403);
                 }
           }
      }

      // Org updates (Superadmin only effectively, due to checks above)
      if (data.organizationId && data.organizationId !== targetUser.organizationId) {
        updateData.organizationId = data.organizationId;
      }

      // 4. Perform User Update
      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: updateData,
        include: { organization: true }
      });

      // 5. Handle Tenant Memberships if provided
      // Expected format: data.tenantMemberships = [{ tenantId: "...", role: "..." }, ...]
      if (data.tenantMemberships && Array.isArray(data.tenantMemberships)) {
        // Verify tenant access for Org Admin
        if (currentUser.role === 'org_admin' || currentUser.role === 'org_owner') {
           // Ensure all tenants belong to the org
           const tenantIds = data.tenantMemberships.map((tm: any) => tm.tenantId);
           const count = await prisma.tenant.count({
             where: {
               id: { in: tenantIds },
               organizationId: currentUser.organizationId
             }
           });
           if (count !== tenantIds.length) {
             throw new Error('Unauthorized: Cannot assign to tenants outside organization');
           }
        }

        // Transactional update of memberships
        await prisma.$transaction(async (tx) => {
            // For simplicity, we might upsert or delete/create. 
            // Let's assume we are REPLACING the list or UPDATING specific ones. 
            // Requirement: "modify what tenancy a user belongs too"
            // Let's assume the frontend sends the FULL list of desired memberships.
            
            // However, to be safe, let's loop and upsert.
            for (const membership of data.tenantMemberships) {
                if (membership.remove) {
                     await tx.tenantMember.deleteMany({
                        where: {
                            userId: userId,
                            tenantId: membership.tenantId
                        }
                     });
                } else {
                    await tx.tenantMember.upsert({
                        where: {
                            userId_tenantId: {
                                userId: userId,
                                tenantId: membership.tenantId
                            }
                        },
                        update: {
                            role: membership.role
                        },
                        create: {
                            userId: userId,
                            tenantId: membership.tenantId,
                            role: membership.role
                        }
                    });
                }
            }
        });
      }

      return {
        id: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
        role: updatedUser.role,
        isActive: updatedUser.isActive,
        organizationId: updatedUser.organizationId,
        language: updatedUser.language,
        timezone: updatedUser.timezone,
        createdAt: updatedUser.createdAt,
        updatedAt: updatedUser.updatedAt,
      };

    } catch (error) {
      logger.error('Failed to update user', error);
      throw error;
    }
  }
}

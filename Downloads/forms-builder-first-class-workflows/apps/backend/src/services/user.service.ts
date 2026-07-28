import { User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { prisma } from '../lib/prisma';
import { UserWithoutPassword } from '../types/auth.types';
import { logger } from '../utils/logger';
import { AppError } from '../utils/AppError';
import { validatePassword } from '../utils/password-policy';
import { sessionRevocationService } from './session-revocation.service';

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
      if (data.password) {
        const passwordCheck = validatePassword(data.password);
        if (!passwordCheck.valid) {
          throw new AppError(passwordCheck.message || 'Invalid password', 400);
        }
      }
      const password = data.password || crypto.randomBytes(16).toString('base64url');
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

      logger.info('Admin created new user', { userId: user.id, email: user.email, createdBy: currentUser.userId });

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
        if (currentUser.userId !== userId) {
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

          // Only an org_owner can grant admin/owner-tier roles - previously an org_admin
          // could promote any user in their org (including themselves) straight to
          // org_owner (all permissions, same as superadmin, just org-scoped) with no
          // further check at all.
          if ((data.role === 'org_admin' || data.role === 'org_owner') && currentUser.role !== 'org_owner') {
            throw new Error('Unauthorized: Only an org owner can grant admin or owner role');
          }
        } else {
          // Regular user? Should be caught by route middleware, but safety check
          if (currentUser.userId !== userId) {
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

      // Deactivating someone shouldn't leave their existing session usable until
      // it naturally expires (up to 7 days) - isActive was previously only ever
      // checked at login time, never on subsequent requests.
      if (data.isActive === false && targetUser.isActive !== false) {
        await sessionRevocationService.invalidateAllSessions(userId);
      }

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

  // Anonymizes rather than hard-deletes: the User row is referenced by forms,
  // submissions, comments, audit logs, etc. across the app, several of which
  // (audit logs, form revisions) have their own legitimate reasons to keep
  // existing records intact. A hard delete would either violate those foreign
  // keys or require cascading through all of them, silently destroying data
  // (e.g. every form the user ever built) that other users may still depend
  // on. Clearing the personal fields and deactivating the account satisfies
  // "this person's data is gone" without that blast radius.
  async deleteUser(userId: string, currentUser: any): Promise<{ message: string }> {
    try {
      const targetUser = await prisma.user.findUnique({ where: { id: userId } });
      if (!targetUser) {
        throw new AppError('User not found', 404);
      }

      if (currentUser.userId === userId) {
        throw new AppError('You cannot delete your own account', 400);
      }

      if (currentUser.role !== 'superadmin') {
        if (currentUser.role === 'org_admin' || currentUser.role === 'org_owner') {
          if (targetUser.organizationId !== currentUser.organizationId) {
            throw new AppError('Unauthorized: Cannot delete a user from another organization', 403);
          }
          if (targetUser.role === 'superadmin') {
            throw new AppError('Unauthorized: Cannot delete a superadmin', 403);
          }
        } else {
          throw new AppError('Unauthorized', 403);
        }
      }

      await prisma.user.update({
        where: { id: userId },
        data: {
          email: `deleted-user-${userId}@deleted.invalid`,
          name: 'Deleted User',
          password: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12),
          isActive: false,
        }
      });

      await sessionRevocationService.invalidateAllSessions(userId);

      logger.info('User deleted (anonymized)', { userId, deletedBy: currentUser.userId });

      return { message: 'User deleted' };
    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.error('Failed to delete user', error);
      throw error;
    }
  }
}

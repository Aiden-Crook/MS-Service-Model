import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../lib/prisma';
import { RegisterInput, LoginInput, AuthResponse, UserWithoutPassword, JWTPayload } from '../types/auth.types';
import { logger } from '../utils/logger';
import { AppError } from '../utils/AppError';

export class AuthService {
  private get jwtSecret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('JWT_SECRET environment variable is not set');
      }
      logger.warn('JWT_SECRET not set, using default dev secret');
      return 'dev-secret-key-for-form-builder-2024';
    }
    return secret;
  }

  private get jwtExpiresIn(): string {
    return process.env.JWT_EXPIRES_IN || '7d';
  }

  async register(data: RegisterInput): Promise<AuthResponse> {
    try {
      const email = data.email.toLowerCase();

      // Check if user already exists
      const existingUser = await prisma.user.findUnique({
        where: { email }
      });

      if (existingUser) {
        throw new AppError('User with this email already exists', 409);
      }

      // Hash password
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(data.password, saltRounds);

      // Check if this is the first user (Global Admin)
      const userCount = await prisma.user.count();
      const isFirstUser = userCount === 0;

      // Check for matching Organization domain
      const emailDomain = email.split('@')[1];
      let matchingOrg = null;
      
      if (emailDomain) {
        matchingOrg = await prisma.organization.findFirst({
          where: { domain: emailDomain },
          select: { id: true, domain: true, maxUsers: true } // Select limits
        });
      }

      let userRole = 'user';
      let userOrgId: string | null = null;

      if (isFirstUser) {
         userRole = 'superadmin';
       } else if (matchingOrg) {
        userOrgId = matchingOrg.id;
        
        // Check Organization User Limit
        if (matchingOrg.maxUsers !== null) {
             const currentUserCount = await prisma.user.count({
                 where: { 
                     organizationId: matchingOrg.id,
                     isActive: true
                 }
             });
             
             if (currentUserCount >= matchingOrg.maxUsers) {
                 throw new AppError(`Organization limit reached: Maximum number of users (${matchingOrg.maxUsers}) exceeded.`, 403);
             }
        }
      }

      // Create User (Global or Linked)
      const user = await prisma.user.create({
        data: {
          email,
          password: hashedPassword,
          name: data.name,
          role: userRole,
          organizationId: userOrgId,
          isActive: true,
          timezone: 'UTC',
        }
      });

      // If linked to an Org, we might want to add them to a default tenant or just leave them at Org level
      // For now, we leave them at Org level. Org Admins can assign them to Tenants.

      logger.info('New user registered', { userId: user.id, email: user.email, orgId: user.organizationId, role: user.role });

      // Generate JWT token
      const token = this.generateToken(user);

      const userWithoutPassword: UserWithoutPassword = {
        id: user.id,
        email: user.email,
        name: user.name || undefined,
        role: user.role,
        isActive: user.isActive,
        organizationId: user.organizationId,
        language: user.language,
        timezone: user.timezone,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      };

      return { user: userWithoutPassword, token };
    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.error('Failed to register user', { email: data.email, error });
      throw new AppError('Registration failed', 500);
    }
  }

  async login(data: LoginInput): Promise<AuthResponse> {
    try {
      const email = data.email.toLowerCase();

      // Find user by email
      const user = await prisma.user.findUnique({
        where: { email }
      });

      if (!user) {
        logger.warn('Login failed: User not found', { email });
        throw new AppError('Invalid email or password', 401);
      }

      if (!user.isActive) {
        logger.warn('Login failed: Account deactivated', { userId: user.id, email: user.email });
        throw new AppError('Account is deactivated', 403);
      }

      // Check password
      const isPasswordValid = await bcrypt.compare(data.password, user.password);
      if (!isPasswordValid) {
        logger.warn('Login failed: Invalid password', { userId: user.id, email: user.email });
        throw new AppError('Invalid email or password', 401);
      }

      logger.info('User logged in', { userId: user.id, email: user.email });

      // Generate JWT token
      const token = this.generateToken(user);

      const userWithoutPassword: UserWithoutPassword = {
        id: user.id,
        email: user.email,
        name: user.name || undefined,
        role: user.role,
        isActive: user.isActive,
        organizationId: user.organizationId,
        language: user.language,
        timezone: user.timezone,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      };

      return { user: userWithoutPassword, token };
    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.error('Failed to login user', { email: data.email, error });
      throw new AppError(`Login failed: ${error instanceof Error ? error.message : 'Unknown error'}`, 500);
    }
  }

  async getProfile(userId: string): Promise<UserWithoutPassword> {
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        include: {
          tenantMemberships: true
        }
      });

      if (!user) {
        throw new AppError('User not found', 404);
      }

      const userWithoutPassword: UserWithoutPassword = {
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
        tenantMemberships: user.tenantMemberships
      };

      return userWithoutPassword;
    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.error('Failed to get user profile', { userId, error });
      throw new AppError('Failed to get profile', 500);
    }
  }

  async updateProfile(userId: string, data: { name?: string; email?: string; language?: string; timezone?: string }): Promise<UserWithoutPassword> {
    try {
      // Check if email is being changed and if it's already taken
      if (data.email) {
        const existingUser = await prisma.user.findFirst({
          where: {
            email: data.email,
            id: { not: userId }
          }
        });

        if (existingUser) {
          throw new AppError('Email is already taken', 409);
        }
      }

      const user = await prisma.user.update({
        where: { id: userId },
        data: {
          name: data.name,
          email: data.email,
          language: data.language,
          timezone: data.timezone,
        }
      });

      logger.info('User profile updated', { userId, changes: Object.keys(data) });

      const userWithoutPassword: UserWithoutPassword = {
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

      return userWithoutPassword;
    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.error('Failed to update user profile', { userId, error });
      throw new AppError('Failed to update profile', 500);
    }
  }

  async requestPasswordReset(email: string): Promise<{ message: string }> {
    try {
      const user = await prisma.user.findUnique({
        where: { email: email.toLowerCase() }
      });

      // Always return success to prevent email enumeration
      if (!user) {
        logger.info('Password reset requested for non-existent email', { email });
        return { message: 'If an account exists, a password reset link has been sent' };
      }

      // Generate reset token
      const resetToken = jwt.sign(
        { userId: user.id, email: user.email, type: 'password_reset' },
        this.jwtSecret,
        { expiresIn: '1h' }
      );

      // In production, send email with reset link
      // For now, log the token (in production, use email service)
      const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;
      
      logger.info('Password reset requested', { 
        userId: user.id, 
        email: user.email,
        resetUrl // Remove this in production, send via email instead
      });

      // TODO: Send email with resetUrl
      // await emailService.sendPasswordResetEmail(user.email, resetUrl);

      return { message: 'If an account exists, a password reset link has been sent' };
    } catch (error) {
      logger.error('Failed to request password reset', { email, error });
      throw new AppError('Failed to process password reset request', 500);
    }
  }

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    try {
      // Verify token
      const decoded = jwt.verify(token, this.jwtSecret) as any;
      
      if (decoded.type !== 'password_reset') {
        throw new AppError('Invalid reset token', 400);
      }

      // Validate password
      if (newPassword.length < 6) {
        throw new AppError('Password must be at least 6 characters long', 400);
      }

      // Hash new password
      const saltRounds = 12;
      const hashedPassword = await bcrypt.hash(newPassword, saltRounds);

      // Update user password
      await prisma.user.update({
        where: { id: decoded.userId },
        data: { password: hashedPassword }
      });

      logger.info('Password reset successful', { userId: decoded.userId });

      return { message: 'Password has been reset successfully' };
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) {
        throw new AppError('Invalid or expired reset token', 400);
      }
      if (error instanceof AppError) throw error;
      logger.error('Failed to reset password', { error });
      throw new AppError('Failed to reset password', 500);
    }
  }

  async impersonate(adminUserId: string, targetUserId: string): Promise<AuthResponse> {
    try {
      // 1. Verify Admin
      const admin = await prisma.user.findUnique({ where: { id: adminUserId } });
      if (!admin || (admin.role !== 'superadmin' && admin.role !== 'org_admin')) {
        throw new AppError('Unauthorized to impersonate', 403);
      }

      // 2. Find Target User
      const targetUser = await prisma.user.findUnique({ where: { id: targetUserId } });
      if (!targetUser) {
        throw new AppError('User not found', 404);
      }

      // 3. Authorization Logic
      if (admin.role === 'org_admin' && targetUser.organizationId !== admin.organizationId) {
         throw new AppError('Unauthorized to impersonate user from another organization', 403);
      }

      // 4. Generate Token for Target User
      logger.warn(`User ${admin.email} is impersonating ${targetUser.email}`);

      const token = this.generateToken(targetUser);

      const userWithoutPassword: UserWithoutPassword = {
        id: targetUser.id,
        email: targetUser.email,
        name: targetUser.name || undefined,
        role: targetUser.role,
        isActive: targetUser.isActive,
        organizationId: targetUser.organizationId,
        language: targetUser.language,
        timezone: targetUser.timezone,
        createdAt: targetUser.createdAt,
        updatedAt: targetUser.updatedAt,
      };

      return { user: userWithoutPassword, token };

    } catch (error) {
      if (error instanceof AppError) throw error;
      logger.error('Impersonation failed', { adminUserId, targetUserId, error });
      throw new AppError('Impersonation failed', 500);
    }
  }

  private generateToken(user: any): string {
    const payload: JWTPayload = {
      userId: user.id,
      email: user.email,
      role: user.role,
      organizationId: user.organizationId,
    };

    return jwt.sign(payload, this.jwtSecret, {
      expiresIn: this.jwtExpiresIn,
    } as jwt.SignOptions);
  }

  verifyToken(token: string): JWTPayload {
    try {
      return jwt.verify(token, this.jwtSecret) as JWTPayload;
    } catch (error) {
      throw new AppError('Invalid or expired token', 401);
    }
  }
}

import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { AuditService } from '../services/audit.service';
import { RegisterInput, LoginInput, AuthenticatedRequest } from '../types/auth.types';
import { GlobalRole } from '../types/rbac.types';
import { logger } from '../utils/logger';
import { validatePassword } from '../utils/password-policy';
import { sessionRevocationService } from '../services/session-revocation.service';

export class AuthController {
  private authService: AuthService;

  constructor() {
    this.authService = new AuthService();
  }

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data: RegisterInput = req.body;

      // Basic validation
      if (!data.email || !data.password) {
        res.status(400).json({
          success: false,
          error: 'Email and password are required'
        });
        return;
      }

      const passwordCheck = validatePassword(data.password);
      if (!passwordCheck.valid) {
        res.status(400).json({
          success: false,
          error: passwordCheck.message
        });
        return;
      }

      const result = await this.authService.register(data);

      // Set HttpOnly cookie
      res.cookie('authToken', result.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      });

      res.status(201).json({
        success: true,
        data: result,
        message: 'User registered successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const data: LoginInput = req.body;
      logger.info('Login attempt', { email: data?.email, bodyType: typeof req.body, hasBody: !!req.body });

      // Basic validation
      if (!data?.email || !data?.password) {
        logger.warn('Login failed: Missing email or password', { body: req.body });
        res.status(400).json({
          success: false,
          error: 'Email and password are required'
        });
        return;
      }

      const result = await this.authService.login(data);

      if (result.user.organizationId) {
        AuditService.log({
          action: 'LOGIN',
          entity: 'Auth',
          entityId: result.user.id,
          userId: result.user.id,
          organizationId: result.user.organizationId,
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'],
        });
      }

      res.cookie('authToken', result.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      });

      res.json({
        success: true,
        data: result,
        message: 'Login successful'
      });
    } catch (error) {
      next(error);
    }
  };

  impersonate = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
        return;
      }

      // Explicit role check in controller for better security boundary
      if (req.user.role !== GlobalRole.SUPER_ADMIN && req.user.role !== GlobalRole.ORG_ADMIN && req.user.role !== GlobalRole.ORG_OWNER) {
        res.status(403).json({
          success: false,
          error: 'Insufficient permissions to impersonate'
        });
        return;
      }

      const { targetUserId } = req.body;
      if (!targetUserId) {
        res.status(400).json({
          success: false,
          error: 'Target user ID is required'
        });
        return;
      }

      const result = await this.authService.impersonate(req.user.userId, targetUserId);

      res.cookie('authToken', result.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
      });

      res.json({
        success: true,
        data: result,
        message: 'Impersonation successful'
      });
    } catch (error) {
      next(error);
    }
  };

  getProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
        return;
      }

      const user = await this.authService.getProfile(req.user.userId);

      res.json({
        success: true,
        data: user
      });
    } catch (error) {
      next(error);
    }
  };

  updateProfile = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        res.status(401).json({
          success: false,
          error: 'Authentication required'
        });
        return;
      }

      const updateData = req.body;
      const user = await this.authService.updateProfile(req.user.userId, updateData);

      res.json({
        success: true,
        data: user,
        message: 'Profile updated successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  requestPasswordReset = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { email } = req.body;

      if (!email) {
        res.status(400).json({
          success: false,
          error: 'Email is required'
        });
        return;
      }

      const result = await this.authService.requestPasswordReset(email);

      res.json({
        success: true,
        message: result.message
      });
    } catch (error) {
      next(error);
    }
  };

  resetPassword = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { token, password } = req.body;

      if (!token || !password) {
        res.status(400).json({
          success: false,
          error: 'Token and password are required'
        });
        return;
      }

      const result = await this.authService.resetPassword(token, password);

      res.json({
        success: true,
        message: result.message
      });
    } catch (error) {
      next(error);
    }
  };

  logout = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      const token = (authHeader && authHeader.split(' ')[1]) || req.cookies?.authToken;

      if (token) {
        try {
          const decoded = this.authService.verifyToken(token);
          await sessionRevocationService.invalidateAllSessions(decoded.userId);
        } catch {
          // Token already invalid/expired - nothing to revoke, still clear the cookie below.
        }
      }

      res.clearCookie('authToken');
      res.json({
        success: true,
        message: 'Logged out successfully'
      });
    } catch (error) {
      next(error);
    }
  };
}

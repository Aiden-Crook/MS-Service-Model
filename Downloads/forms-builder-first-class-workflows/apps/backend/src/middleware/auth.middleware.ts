import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import { AuthService } from '../services/auth.service';
import { JWTPayload, AuthenticatedRequest } from '../types/auth.types';
import { Permission, ROLE_PERMISSIONS, GlobalRole, TenantRole } from '../types/rbac.types';
import { logger } from '../utils/logger';
import { sessionRevocationService } from '../services/session-revocation.service';

const authService = new AuthService();

export const authenticateToken = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    let token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    // Fallback to cookie if Authorization header is missing
    if (!token && req.cookies && req.cookies.authToken) {
      token = req.cookies.authToken;
    }

    if (!token) {
      res.status(401).json({
        success: false,
        error: 'Access token required'
      });
      return;
    }

    const decoded = authService.verifyToken(token);

    if (await sessionRevocationService.isTokenRevoked(decoded.userId, decoded.iat)) {
      res.status(401).json({
        success: false,
        error: 'Session has been revoked, please log in again'
      });
      return;
    }

    const authReq = req as AuthenticatedRequest;
    authReq.user = decoded;

    // Extract tenant context: prefer subdomain/middleware set tenantId, fallback to header
    const tenantId = req.tenantId || (req.headers['x-tenant-id'] as string);

    // Default permissions based on global role
    let permissions: Permission[] = ROLE_PERMISSIONS[decoded.role] || [];

    if (tenantId) {
      authReq.tenantId = tenantId;

      // Fetch tenant role if user is logged in
      if (decoded.userId) {
        try {
          const tenantMember = await prisma.tenantMember.findUnique({
            where: {
              userId_tenantId: {
                userId: decoded.userId,
                tenantId: tenantId
              }
            }
          });

          if (tenantMember) {
            authReq.tenantRole = tenantMember.role;
            // If user is a tenant member, use tenant permissions
            // Unless they are a superadmin, who keeps their global permissions (ALL)
            if (decoded.role !== GlobalRole.SUPER_ADMIN) {
              permissions = ROLE_PERMISSIONS[tenantMember.role] || [];
            }
          } else if (decoded.role !== GlobalRole.SUPER_ADMIN && decoded.role !== GlobalRole.ORG_OWNER && decoded.role !== GlobalRole.ORG_ADMIN) {
            // If not a member and not a global admin, they shouldn't be accessing this tenant
            // But we'll let the specific route handlers decide if they want to block non-members
            // For now, give them empty permissions if they are not members
            permissions = [];
          }
        } catch (dbError) {
          logger.error('Error fetching tenant role:', dbError);
        }
      }
    }

    authReq.permissions = permissions;

    next();
  } catch (error) {
    res.status(401).json({
      success: false,
      error: 'Invalid or expired token'
    });
  }
};

export const optionalAuthenticateToken = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    let token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    // Fallback to cookie if Authorization header is missing
    if (!token && req.cookies && req.cookies.authToken) {
      token = req.cookies.authToken;
    }

    if (!token) {
      next();
      return;
    }

    const decoded = authService.verifyToken(token);

    if (await sessionRevocationService.isTokenRevoked(decoded.userId, decoded.iat)) {
      // Optional auth: a revoked token just means "proceed as anonymous", not a hard failure.
      next();
      return;
    }

    const authReq = req as AuthenticatedRequest;
    authReq.user = decoded;

    // Extract tenant context: prefer subdomain/middleware set tenantId, fallback to header
    const tenantId = req.tenantId || (req.headers['x-tenant-id'] as string);

    // Default permissions based on global role
    let permissions: Permission[] = ROLE_PERMISSIONS[decoded.role] || [];

    if (tenantId) {
      authReq.tenantId = tenantId;

      // Fetch tenant role if user is logged in
      if (decoded.userId) {
        try {
          const tenantMember = await prisma.tenantMember.findUnique({
            where: {
              userId_tenantId: {
                userId: decoded.userId,
                tenantId: tenantId
              }
            }
          });

          if (tenantMember) {
            authReq.tenantRole = tenantMember.role;
            if (decoded.role !== GlobalRole.SUPER_ADMIN) {
              permissions = ROLE_PERMISSIONS[tenantMember.role] || [];
            }
          }
        } catch (dbError) {
          logger.error('Error fetching tenant role (optional auth):', dbError);
        }
      }
    }

    authReq.permissions = permissions;
    next();
  } catch (error) {
    // If token is invalid, just proceed as anonymous instead of failing
    // This allows the controller to decide if it accepts anonymous access
    logger.warn('Optional auth failed (invalid token), proceeding as anonymous:', error);
    next();
  }
};

export const protect = authenticateToken;

export const requirePermission = (requiredPermission: Permission) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const reqAuth = req as AuthenticatedRequest;

    if (!reqAuth.user) {
      res.status(401).json({ success: false, error: 'Authentication required' });
      return;
    }

    // Superadmin always has access
    if (reqAuth.user.role === GlobalRole.SUPER_ADMIN) {
      next();
      return;
    }

    if (reqAuth.permissions && reqAuth.permissions.includes(requiredPermission)) {
      next();
      return;
    }

    res.status(403).json({
      success: false,
      error: `Insufficient permissions. Required: ${requiredPermission}`
    });
  };
};

// Global/org-level admins can act across every tenant without a tenantMember row of their own —
// shared by requireTenantMembership below and by any controller that can't use it directly as
// route middleware (e.g. a route that must also serve requests with no tenant context at all).
export function isGlobalTenantAdmin(role: string | undefined): boolean {
  return [GlobalRole.SUPER_ADMIN, GlobalRole.ORG_ADMIN, GlobalRole.ORG_OWNER].includes(role as GlobalRole);
}

// Requires the caller to actually belong to the tenant they're claiming (via req.tenantId),
// rather than trusting that a tenantId was merely supplied. req.tenantId itself is derived from
// the client-controllable x-tenant-id header when no subdomain resolved it (see
// authenticateToken above), so its mere presence proves nothing — authenticateToken already
// looks up tenantMember and clears req.tenantRole for non-members, but deliberately does not
// block by itself (see its comment); this middleware is what actually enforces it. Use this on
// any route that reads/writes a specific tenant-scoped resource by id, immediately after protect.
export const requireTenantMembership = (req: Request, res: Response, next: NextFunction): void => {
  const reqAuth = req as AuthenticatedRequest;

  if (!reqAuth.user) {
    res.status(401).json({ success: false, error: 'Authentication required' });
    return;
  }

  if (isGlobalTenantAdmin(reqAuth.user.role)) {
    next();
    return;
  }

  if (!reqAuth.tenantId) {
    res.status(400).json({ success: false, error: 'Tenant ID is required' });
    return;
  }

  if (!reqAuth.tenantRole) {
    res.status(403).json({ success: false, error: 'You are not a member of this tenant' });
    return;
  }

  next();
};

// Deprecated: Use requirePermission where possible, but kept for backward compatibility
// and updated to use the new constants where applicable.
export const restrictTo = (...roles: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const reqAuth = req as AuthenticatedRequest;
    const user = reqAuth.user;
    const tenantRole = reqAuth.tenantRole;

    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
      return;
    }

    // 1. Tenant Context Priority
    if (tenantRole) {
      // Allow global superadmin to bypass tenant role restrictions
      if (user.role === GlobalRole.SUPER_ADMIN) {
        next();
        return;
      }

      if (roles.includes(tenantRole)) {
        next();
        return;
      }
      res.status(403).json({
        success: false,
        error: 'You do not have permission to perform this action (Tenant Restricted)'
      });
      return;
    }

    // 2. Global Role Fallback
    if (user.role === GlobalRole.SUPER_ADMIN) {
      next();
      return;
    }

    if (!roles.includes(user.role)) {
      res.status(403).json({
        success: false,
        error: 'You do not have permission to perform this action'
      });
      return;
    }

    next();
  };
};

export const requireRole = (requiredRole: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const reqAuth = req as AuthenticatedRequest;
    const user = reqAuth.user;
    const tenantRole = reqAuth.tenantRole;

    if (!user) {
      res.status(401).json({
        success: false,
        error: 'Authentication required'
      });
      return;
    }

    // 1. Tenant Context Priority
    if (tenantRole) {
      if (user.role === GlobalRole.SUPER_ADMIN || user.role === GlobalRole.ORG_ADMIN || user.role === GlobalRole.ORG_OWNER) {
        next();
        return;
      }

      // Simple hierarchy check for tenant roles
      const roleHierarchy: Record<string, number> = {
        [TenantRole.VIEWER]: 1,
        [TenantRole.EDITOR]: 2,
        [TenantRole.ADMIN]: 3
      };

      const userLevel = roleHierarchy[tenantRole] || 0;
      const requiredLevel = roleHierarchy[requiredRole] || 0;

      if (requiredLevel > 0) {
        if (userLevel >= requiredLevel) {
          next();
          return;
        }
        res.status(403).json({
          success: false,
          error: 'Insufficient permissions (Tenant Role)'
        });
        return;
      }

      if (tenantRole === requiredRole) {
        next();
        return;
      }

      if (tenantRole === TenantRole.ADMIN && requiredRole !== GlobalRole.SUPER_ADMIN && requiredRole !== GlobalRole.ORG_ADMIN && requiredRole !== GlobalRole.ORG_OWNER) {
        next();
        return;
      }

      res.status(403).json({
        success: false,
        error: 'Insufficient permissions'
      });
      return;
    }

    // 2. Global Role Fallback
    if (user.role === GlobalRole.SUPER_ADMIN) {
      next();
      return;
    }

    if (user.role !== requiredRole && user.role !== TenantRole.ADMIN && user.role !== GlobalRole.ORG_ADMIN && user.role !== GlobalRole.ORG_OWNER) {
      res.status(403).json({
        success: false,
        error: 'Insufficient permissions'
      });
      return;
    }

    next();
  };
};

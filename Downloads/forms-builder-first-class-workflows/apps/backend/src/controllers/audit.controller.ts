import { Request, Response, NextFunction } from 'express';
import { AuditService } from '../services/audit.service';
import { AppError } from '../utils/AppError';
import { AuthenticatedRequest } from '../types/auth.types';

export class AuditController {
  // Get logs for a specific organization (Org Admin or Super Admin)
  async getOrganizationLogs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const user = req.user;
      const { organizationId } = req.params;
      const { startDate, endDate, limit, offset } = req.query;

      if (!user) {
        return next(new AppError('Authentication required', 401));
      }

      // Permission Check
      if (user.role !== 'superadmin') {
        if (user.organizationId !== organizationId) {
          return next(new AppError('You do not have permission to view these logs', 403));
        }
        if (user.role !== 'org_admin') {
             return next(new AppError('You do not have permission to view audit logs', 403));
        }
      }

      const result = await AuditService.getLogs({
        organizationId,
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        limit: limit ? parseInt(limit as string) : 50,
        offset: offset ? parseInt(offset as string) : 0,
      });

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  // Get all logs (Super Admin only)
  async getAllLogs(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const user = req.user;
      const { organizationId, startDate, endDate, limit, offset } = req.query;

      if (!user) {
        return next(new AppError('Authentication required', 401));
      }

      // Permission Check
      if (user.role !== 'superadmin') {
        return next(new AppError('You do not have permission to view system logs', 403));
      }

      const result = await AuditService.getLogs({
        organizationId: organizationId as string,
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
        limit: limit ? parseInt(limit as string) : 50,
        offset: offset ? parseInt(offset as string) : 0,
      });

      res.status(200).json({
        status: 'success',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

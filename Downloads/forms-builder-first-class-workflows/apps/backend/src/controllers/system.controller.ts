import { Request, Response, NextFunction } from 'express';
import { SystemService } from '../services/system.service';
import { SchedulerService } from '../services/scheduler.service';
import { AuthenticatedRequest } from '../types/auth.types';

export class SystemController {
  static async checkInit(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const isInitialized = await SystemService.isInitialized();
      res.json({
        success: true,
        data: { isInitialized }
      });
    } catch (error) {
      next(error);
    }
  }

  static async setup(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const result = await SystemService.setup(req.body);
      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  }

  static async migrate(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      await SystemService.migrate();
      res.json({
        success: true,
        message: 'Migrations completed successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  static async getStats(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user || (req.user.role !== 'superadmin' && req.user.role !== 'admin')) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }
      const stats = await SystemService.getStats();
      res.json({
        status: 'success',
        data: stats
      });
    } catch (error) {
      next(error);
    }
  }

  static async getSchedulerStatus(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user || (req.user.role !== 'superadmin' && req.user.role !== 'admin')) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }
      const schedules = await SchedulerService.getSchedulesStatus();
      res.json({
        status: 'success',
        data: schedules
      });
    } catch (error) {
      next(error);
    }
  }

  static async getQueueMetrics(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user || (req.user.role !== 'superadmin' && req.user.role !== 'admin')) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }
      const metrics = await SystemService.getQueueMetrics();
      res.json({
        status: 'success',
        data: metrics
      });
    } catch (error) {
      next(error);
    }
  }

  static async getDetailedMetrics(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user || (req.user.role !== 'superadmin' && req.user.role !== 'admin')) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }
      const metrics = await SystemService.getDetailedMetrics();
      res.json({
        status: 'success',
        data: metrics
      });
    } catch (error) {
      next(error);
    }
  }

  static async getDetailedHealth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user || (req.user.role !== 'superadmin' && req.user.role !== 'admin')) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }
      const health = await SystemService.getDetailedHealth();
      res.json({
        status: 'success',
        data: health
      });
    } catch (error) {
      next(error);
    }
  }

  static async getPerformanceMetrics(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      if (!req.user || (req.user.role !== 'superadmin' && req.user.role !== 'admin')) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }
      const performance = await SystemService.getPerformanceMetrics();
      res.json({
        status: 'success',
        data: performance
      });
    } catch (error) {
      next(error);
    }
  }
}

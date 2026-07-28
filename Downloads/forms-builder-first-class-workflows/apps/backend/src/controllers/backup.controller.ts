import { Request, Response, NextFunction } from 'express';
import { BackupService } from '../services/backup.service';
import { SchedulerService } from '../services/scheduler.service';
import { AuthenticatedRequest } from '../types/auth.types';
import { AuditService } from '../services/audit.service';
import { verifyFormManageAccess as verifyFormAccess } from '../utils/form-access.util';

export class BackupController {
  static async getBackups(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const formId = req.params.formId || req.params.id;
      const access = await verifyFormAccess(req, formId);
      if (!access.allowed) {
        res.status(access.status).json({ error: access.error });
        return;
      }
      const backups = await BackupService.getBackups(formId);
      res.json(backups);
    } catch (error) {
      next(error);
    }
  }

  static async createBackup(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const formId = req.params.formId || req.params.id;
      const access = await verifyFormAccess(req, formId);
      if (!access.allowed) {
        res.status(access.status).json({ error: access.error });
        return;
      }
      const userId = req.user?.userId;
      const backup = await BackupService.createBackup(formId, userId);
      res.status(201).json(backup);
    } catch (error) {
      next(error);
    }
  }

  static async getSchedule(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const formId = req.params.formId || req.params.id;
      const access = await verifyFormAccess(req, formId);
      if (!access.allowed) {
        res.status(access.status).json({ error: access.error });
        return;
      }
      const schedule = await BackupService.getSchedule(formId);
      res.json(schedule);
    } catch (error) {
      next(error);
    }
  }

  static async updateSchedule(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const formId = req.params.formId || req.params.id;
      const access = await verifyFormAccess(req, formId);
      if (!access.allowed) {
        res.status(access.status).json({ error: access.error });
        return;
      }
      const schedule = await BackupService.updateSchedule(formId, req.body);

      // Update scheduler
      SchedulerService.scheduleBackup(schedule);

      res.json(schedule);
    } catch (error) {
      next(error);
    }
  }

  static async deleteBackup(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const formId = req.params.formId || req.params.id;
      const { backupId } = req.params;
      const access = await verifyFormAccess(req, formId);
      if (!access.allowed) {
        res.status(access.status).json({ error: access.error });
        return;
      }
      await BackupService.deleteBackup(backupId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }

  static async restoreBackup(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const formId = req.params.formId || req.params.id;
      const { backupId } = req.params;
      const access = await verifyFormAccess(req, formId);
      if (!access.allowed) {
        res.status(access.status).json({ error: access.error });
        return;
      }

      const restored = await BackupService.restoreBackup(formId, backupId);

      if (req.user?.organizationId) {
        AuditService.log({
          action: 'RESTORE_FORM_BACKUP',
          entity: 'Form',
          entityId: formId,
          details: { backupId },
          userId: req.user.userId,
          organizationId: req.user.organizationId,
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'],
        });
      }

      res.json(restored);
    } catch (error) {
      next(error);
    }
  }
}

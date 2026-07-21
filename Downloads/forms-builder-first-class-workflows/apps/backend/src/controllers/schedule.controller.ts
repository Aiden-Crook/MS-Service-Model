import { Request, Response, NextFunction } from 'express';
import { prisma } from '../lib/prisma';
import { SchedulerService } from '../services/scheduler.service';
import { formRepository } from '../repositories/form.repository';
import { AppError } from '../utils/AppError';
import { AuthenticatedRequest } from '../types/auth.types';

export class ScheduleController {
  static async getFormSchedules(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id: formId } = req.params;
      const userId = req.user?.userId;

      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      // Verify form ownership/access
      const form = await formRepository.getOwnerInfo(formId);
      if (!form || form.userId !== userId) {
          // Assuming only owner can manage schedules for now
          // Or check for admin role
          const userRole = req.user?.role;
          if (userRole !== 'superadmin' && userRole !== 'admin') {
             res.status(403).json({ error: 'Access denied' });
             return;
          }
      }

      const schedules = await SchedulerService.getFormSchedulesStatus(formId);
      res.json(schedules);
    } catch (error) {
      next(error);
    }
  }

  static async createFormSchedule(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { id: formId } = req.params;
      const { name, frequency, cronExpression, time, dayOfWeek, dayOfMonth, isEnabled, data } = req.body;
      const userId = req.user?.userId;

      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      // Verify form ownership/access
      const form = await formRepository.getOwnerInfo(formId);
      if (!form || form.userId !== userId) {
          const userRole = req.user?.role;
          if (userRole !== 'superadmin' && userRole !== 'admin') {
             res.status(403).json({ error: 'Access denied' });
             return;
          }
      }

      // Create schedule
      const schedule = await prisma.formSchedule.create({
        data: {
          formId,
          name,
          frequency,
          cronExpression,
          time,
          dayOfWeek,
          dayOfMonth,
          isEnabled: isEnabled !== undefined ? isEnabled : true,
          data: data, // Prisma handles Json
          createdBy: userId
        }
      });

      // Update scheduler
      SchedulerService.scheduleForm(schedule);

      res.status(201).json(schedule);
    } catch (error) {
      next(error);
    }
  }

  static async updateFormSchedule(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { scheduleId } = req.params;
      const updates = req.body;
      const userId = req.user?.userId;

      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      // Verify ownership via schedule -> form
      const schedule = await prisma.formSchedule.findUnique({
          where: { id: scheduleId },
          include: { form: { select: { userId: true } } }
      });

      if (!schedule) {
        res.status(404).json({ error: 'Schedule not found' });
        return;
      }

      if (schedule.form.userId !== userId) {
          const userRole = req.user?.role;
          if (userRole !== 'superadmin' && userRole !== 'admin') {
             res.status(403).json({ error: 'Access denied' });
             return;
          }
      }

      // Update schedule
      const updatedSchedule = await prisma.formSchedule.update({
        where: { id: scheduleId },
        data: {
          name: updates.name,
          frequency: updates.frequency,
          cronExpression: updates.cronExpression,
          time: updates.time,
          dayOfWeek: updates.dayOfWeek,
          dayOfMonth: updates.dayOfMonth,
          isEnabled: updates.isEnabled,
          data: updates.data
        }
      });

      // Update scheduler
      SchedulerService.scheduleForm(updatedSchedule);

      res.json(updatedSchedule);
    } catch (error) {
      next(error);
    }
  }

  static async deleteFormSchedule(req: AuthenticatedRequest, res: Response, next: NextFunction) {
    try {
      const { scheduleId } = req.params;
      const userId = req.user?.userId;

      if (!userId) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }

      // Verify ownership
      const schedule = await prisma.formSchedule.findUnique({
          where: { id: scheduleId },
          include: { form: { select: { userId: true } } }
      });

      if (!schedule) {
        res.status(404).json({ error: 'Schedule not found' });
        return;
      }

      if (schedule.form.userId !== userId) {
          const userRole = req.user?.role;
          if (userRole !== 'superadmin' && userRole !== 'admin') {
             res.status(403).json({ error: 'Access denied' });
             return;
          }
      }

      await prisma.formSchedule.delete({
        where: { id: scheduleId }
      });

      // Remove from scheduler
      SchedulerService.removeSchedule(scheduleId);

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}

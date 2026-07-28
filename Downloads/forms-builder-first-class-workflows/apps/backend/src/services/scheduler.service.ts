import cron, { ScheduledTask } from 'node-cron';
import cronParser from 'cron-parser';
import { prisma } from '../lib/prisma';
import { BackupService } from './backup.service';
import { formService } from './form.service';
import { logger } from '../utils/logger';

export class SchedulerService {
  private static tasks: Map<string, ScheduledTask> = new Map();
  private static initialized = false;

  static isHealthy(): boolean {
    return this.initialized;
  }

  /**
   * Initialize all schedules from database
   */
  static async init() {
    logger.info('Initializing scheduler...');
    
    // Backup Schedules
    const backupSchedules = await prisma.backupSchedule.findMany({
      where: { isEnabled: true },
    });

    // Form Schedules
    const formSchedules = await prisma.formSchedule.findMany({
      where: { isEnabled: true },
    });

    // Clear existing tasks
    this.tasks.forEach((task) => task.stop());
    this.tasks.clear();

    for (const schedule of backupSchedules) {
      this.scheduleBackup(schedule);
    }

    for (const schedule of formSchedules) {
      this.scheduleForm(schedule);
    }
    
    logger.info(`Initialized ${this.tasks.size} schedules (${backupSchedules.length} backups, ${formSchedules.length} forms).`);
    this.initialized = true;
  }

  /**
   * Schedule a single backup
   */
  static scheduleBackup(schedule: any) {
    // Stop existing task if any
    if (this.tasks.has(schedule.id)) {
      this.tasks.get(schedule.id)?.stop();
      this.tasks.delete(schedule.id);
    }

    if (!schedule.isEnabled) return;

    const [hour, minute] = schedule.time.split(':');
    let cronExpression = `${minute} ${hour} * * *`; // Default daily

    if (schedule.frequency === 'weekly') {
      // 0-6 (Sunday-Saturday)
      cronExpression = `${minute} ${hour} * * ${schedule.dayOfWeek}`;
    } else if (schedule.frequency === 'monthly') {
      // 1-31
      cronExpression = `${minute} ${hour} ${schedule.dayOfMonth} * *`;
    }

    // Validate cron expression
    if (!cron.validate(cronExpression)) {
      logger.error(`Invalid cron expression for backup schedule ${schedule.id}: ${cronExpression}`);
      return;
    }

    const task = cron.schedule(cronExpression, async () => {
      logger.info(`Running scheduled backup for form ${schedule.formId}`);
      try {
        await BackupService.createBackup(schedule.formId, 'SYSTEM_SCHEDULER');
        
        // Update last run time
        await prisma.backupSchedule.update({
          where: { id: schedule.id },
          data: { lastRun: new Date() },
        });
      } catch (error) {
        logger.error(`Scheduled backup failed for form ${schedule.formId}:`, error);
      }
    });

    this.tasks.set(schedule.id, task);
  }

  /**
   * Helper to get cron expression from schedule object
   */
  private static getCronExpression(schedule: any): string {
    if (schedule.frequency === 'cron' && schedule.cronExpression) {
      return schedule.cronExpression;
    }
    
    const time = schedule.time || '00:00';
    const [hour, minute] = time.split(':');
    let cronExpression = `${minute} ${hour} * * *`; // Default daily

    if (schedule.frequency === 'weekly') {
      cronExpression = `${minute} ${hour} * * ${schedule.dayOfWeek || 0}`;
    } else if (schedule.frequency === 'monthly') {
      cronExpression = `${minute} ${hour} ${schedule.dayOfMonth || 1} * *`;
    }
    
    return cronExpression;
  }

  /**
   * Schedule a form execution
   */
  static scheduleForm(schedule: any) {
    // Stop existing task if any
    if (this.tasks.has(schedule.id)) {
      this.tasks.get(schedule.id)?.stop();
      this.tasks.delete(schedule.id);
    }

    if (!schedule.isEnabled) return;

    const cronExpression = this.getCronExpression(schedule);

    // Validate cron expression
    if (!cron.validate(cronExpression)) {
      logger.error(`Invalid cron expression for form schedule ${schedule.id}: ${cronExpression}`);
      return;
    }

    const task = cron.schedule(cronExpression, async () => {
      logger.info(`Running scheduled form execution for form ${schedule.formId}`);
      try {
        const data = schedule.data ? (typeof schedule.data === 'string' ? JSON.parse(schedule.data) : schedule.data) : {};

        // Create a submission
        await formService.submitForm(
            schedule.formId,
            { data },
            'SYSTEM_SCHEDULER',
            'SYSTEM_SCHEDULER',
            false // Not test mode, so it triggers workflows properly
        );
        
        // Update last run time
        await prisma.formSchedule.update({
          where: { id: schedule.id },
          data: { lastRun: new Date() },
        });
      } catch (error) {
        logger.error(`Scheduled execution failed for form ${schedule.formId}:`, error);
      }
    });

    this.tasks.set(schedule.id, task);
  }

  /**
   * Get all backup schedules with status
   */
  static async getSchedulesStatus() {
    const schedules = await prisma.backupSchedule.findMany({
      include: {
        form: {
          select: {
            title: true,
            tenant: {
              select: {
                name: true
              }
            }
          }
        }
      }
    });

    return schedules.map(s => ({
      id: s.id,
      formId: s.formId,
      formTitle: s.form.title,
      tenantName: s.form.tenant?.name,
      frequency: s.frequency,
      time: s.time,
      dayOfWeek: s.dayOfWeek,
      dayOfMonth: s.dayOfMonth,
      lastRun: s.lastRun,
      isEnabled: s.isEnabled,
      isInMemory: this.tasks.has(s.id)
    }));
  }

  /**
   * Get all form schedules with status
   */
  static async getFormSchedulesStatus(formId?: string) {
    const whereClause: any = {};
    if (formId) whereClause.formId = formId;

    const schedules = await prisma.formSchedule.findMany({
      where: whereClause,
      include: {
        form: {
          select: {
            title: true,
            tenant: {
              select: {
                name: true
              }
            }
          }
        }
      }
    });

    return schedules.map(s => {
      let nextRun = null;
      try {
        const expression = this.getCronExpression(s);
        // logger.info(`Calculating next run for ${s.id} with expression: ${expression}`);
        if (expression && cron.validate(expression)) {
            const interval = cronParser.parse(expression);
            nextRun = interval.next().toDate();
            // logger.info(`Next run for ${s.id}: ${nextRun}`);
        } else {
             logger.warn(`Invalid cron expression for ${s.id}: ${expression}`);
        }
      } catch (e) {
        logger.error(`Error calculating next run for ${s.id}:`, e);
      }

      return {
        id: s.id,
        formId: s.formId,
        formTitle: s.form.title,
        tenantName: s.form.tenant?.name,
        name: s.name,
        frequency: s.frequency,
        cronExpression: s.cronExpression,
        time: s.time,
        dayOfWeek: s.dayOfWeek,
        dayOfMonth: s.dayOfMonth,
        lastRun: s.lastRun,
        nextRun: nextRun,
        isEnabled: s.isEnabled,
        isInMemory: this.tasks.has(s.id),
        data: s.data
      };
    });
  }

  /**
   * Remove a schedule (backup or form)
   */
  static removeSchedule(scheduleId: string) {
    if (this.tasks.has(scheduleId)) {
      this.tasks.get(scheduleId)?.stop();
      this.tasks.delete(scheduleId);
    }
  }
}

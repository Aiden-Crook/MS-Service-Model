import { prisma } from '../lib/prisma';
import { AppError } from '../utils/AppError';

export class BackupService {
  /**
   * Create a backup for a specific form
   */
  static async createBackup(formId: string, userId?: string) {
    const form = await prisma.form.findUnique({
      where: { id: formId },
      include: {
        submissions: {
          include: {
            approvals: true,
            workflowExecutions: true,
          },
        },
        revisions: true,
        assignments: true,
      },
    });

    if (!form) {
      throw new AppError('Form not found', 404);
    }

    // Create backup object containing all data
    const backupData = {
      timestamp: new Date().toISOString(),
      form: {
        ...form,
        // submissions, revisions, assignments are already included
      },
      version: '1.0',
    };

    const serializedData = JSON.stringify(backupData);
    const size = Buffer.byteLength(serializedData, 'utf8');

    // Store backup
    const backup = await prisma.formBackup.create({
      data: {
        formId,
        data: serializedData,
        size,
        createdBy: userId,
      },
    });

    return backup;
  }

  /**
   * Get all backups for a form
   */
  static async getBackups(formId: string) {
    return prisma.formBackup.findMany({
      where: { formId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        formId: true,
        size: true,
        createdAt: true,
        createdBy: true,
        // Exclude heavy 'data' field from list view
      },
    });
  }

  /**
   * Get a specific backup with data
   */
  static async getBackup(backupId: string) {
    const backup = await prisma.formBackup.findUnique({
      where: { id: backupId },
    });

    if (!backup) {
      throw new AppError('Backup not found', 404);
    }

    return backup;
  }

  /**
   * Delete a backup
   */
  static async deleteBackup(backupId: string) {
    return prisma.formBackup.delete({
      where: { id: backupId },
    });
  }

  /**
   * Create or update backup schedule
   */
  static async updateSchedule(
    formId: string,
    data: {
      frequency: string;
      dayOfWeek?: number;
      dayOfMonth?: number;
      time: string;
      isEnabled?: boolean;
    }
  ) {
    return prisma.backupSchedule.upsert({
      where: { formId },
      create: {
        formId,
        frequency: data.frequency,
        dayOfWeek: data.dayOfWeek,
        dayOfMonth: data.dayOfMonth,
        time: data.time,
        isEnabled: data.isEnabled ?? true,
      },
      update: {
        frequency: data.frequency,
        dayOfWeek: data.dayOfWeek,
        dayOfMonth: data.dayOfMonth,
        time: data.time,
        isEnabled: data.isEnabled,
      },
    });
  }

  /**
   * Get schedule for a form
   */
  static async getSchedule(formId: string) {
    return prisma.backupSchedule.findUnique({
      where: { formId },
    });
  }
}

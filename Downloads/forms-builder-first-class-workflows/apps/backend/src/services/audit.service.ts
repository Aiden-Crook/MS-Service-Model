import { prisma } from '../lib/prisma';
import { logger } from '../utils/logger';

export class AuditService {
  static async log(params: {
    action: string;
    entity: string;
    entityId?: string;
    details?: any;
    userId?: string;
    organizationId: string;
    ipAddress?: string;
    userAgent?: string;
  }) {
    try {
      // Check if audit logging is enabled for the organization
      // Optimization: In a real scenario, this should be cached (e.g., Redis) to avoid extra DB call per action
      const organization = await prisma.organization.findUnique({
        where: { id: params.organizationId },
        select: { auditLogsEnabled: true },
      });

      if (!organization?.auditLogsEnabled) {
        return; // Feature not enabled
      }

      await prisma.auditLog.create({
        data: {
          action: params.action,
          entity: params.entity,
          entityId: params.entityId,
          details: params.details ? JSON.stringify(params.details) : undefined,
          userId: params.userId,
          organizationId: params.organizationId,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
        },
      });
    } catch (error) {
      // Fail silently to avoid blocking main business logic, but log error
      logger.error('Failed to create audit log', error);
    }
  }

  static async getLogs(params: {
    organizationId?: string;
    startDate?: Date;
    endDate?: Date;
    limit?: number;
    offset?: number;
  }) {
    const where: any = {};
    if (params.organizationId) {
      where.organizationId = params.organizationId;
    }
    if (params.startDate || params.endDate) {
      where.createdAt = {};
      if (params.startDate) where.createdAt.gte = params.startDate;
      if (params.endDate) where.createdAt.lte = params.endDate;
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        take: params.limit || 50,
        skip: params.offset || 0,
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              name: true,
              email: true,
            },
          },
          organization: {
            select: {
              name: true,
            },
          },
        },
      }),
      prisma.auditLog.count({ where }),
    ]);

    return { logs, total };
  }
}

import { prisma } from '../lib/prisma';
import { AppError } from '../utils/AppError';
import { Workflow } from '@prisma/client';

export class WorkflowDefinitionService {
  
  async create(data: {
    name: string;
    description?: string;
    triggerType: string;
    triggerConfig?: any;
    steps: any;
    userId: string;
    tenantId?: string;
  }) {
    return prisma.workflow.create({
      data: {
        name: data.name,
        description: data.description,
        triggerType: data.triggerType,
        triggerConfig: data.triggerConfig ?? {},
        steps: data.steps,
        userId: data.userId,
        tenantId: data.tenantId,
        isActive: true
      }
    });
  }

  async update(id: string, data: any, userId: string) {
    const workflow = await prisma.workflow.findUnique({ where: { id } });
    if (!workflow) throw new AppError('Workflow not found', 404);
    
    // Check ownership/permission (simplified)
    if (workflow.userId !== userId && workflow.tenantId === null) {
       // If it's a personal workflow
       throw new AppError('Access denied', 403);
    }
    
    return prisma.workflow.update({
      where: { id },
      data
    });
  }

  async delete(id: string, userId: string) {
    const workflow = await prisma.workflow.findUnique({ where: { id } });
    if (!workflow) throw new AppError('Workflow not found', 404);
    
    if (workflow.userId !== userId && workflow.tenantId === null) {
       throw new AppError('Access denied', 403);
    }

    return prisma.workflow.delete({ where: { id } });
  }

  async get(id: string, userId: string) {
    const workflow = await prisma.workflow.findUnique({ where: { id } });
    if (!workflow) throw new AppError('Workflow not found', 404);
    
    // Basic access check
    // In real app, check tenant membership etc.
    return workflow;
  }

  async list(userId: string, tenantId?: string) {
    const where: any = {
      OR: [
        { userId: userId }
      ]
    };

    if (tenantId) {
      where.OR.push({ tenantId: tenantId });
    }

    return prisma.workflow.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: {
          select: { executions: true }
        }
      }
    });
  }
}

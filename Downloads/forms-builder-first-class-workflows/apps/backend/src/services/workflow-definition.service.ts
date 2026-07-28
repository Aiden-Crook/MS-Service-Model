import { prisma } from '../lib/prisma';
import { AppError } from '../utils/AppError';
import { Workflow } from '@prisma/client';
import { isGlobalTenantAdmin } from '../middleware/auth.middleware';

export class WorkflowDefinitionService {

  // Standalone workflows can be personal (tenantId null, owned by userId) or tenant-scoped.
  // A tenant-scoped workflow's real automation logic/config is sensitive - any authenticated
  // user must not be able to read/list/update/delete another tenant's workflows just because
  // they know or guess the tenantId.
  private async verifyTenantAccess(userId: string, role: string | undefined, tenantId: string): Promise<boolean> {
    if (isGlobalTenantAdmin(role)) return true;
    const membership = await prisma.tenantMember.findUnique({
      where: { userId_tenantId: { userId, tenantId } }
    });
    return !!membership;
  }

  private async assertWorkflowAccess(workflow: Workflow, userId: string, role: string | undefined) {
    if (workflow.tenantId) {
      if (!(await this.verifyTenantAccess(userId, role, workflow.tenantId))) {
        throw new AppError('Access denied', 403);
      }
    } else if (workflow.userId !== userId) {
      throw new AppError('Access denied', 403);
    }
  }

  async create(data: {
    name: string;
    description?: string;
    triggerType: string;
    triggerConfig?: any;
    steps: any;
    userId: string;
    role?: string;
    tenantId?: string;
  }) {
    if (data.tenantId && !(await this.verifyTenantAccess(data.userId, data.role, data.tenantId))) {
      throw new AppError('You are not a member of this tenant', 403);
    }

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

  async update(id: string, data: any, userId: string, role?: string) {
    const workflow = await prisma.workflow.findUnique({ where: { id } });
    if (!workflow) throw new AppError('Workflow not found', 404);
    await this.assertWorkflowAccess(workflow, userId, role);

    return prisma.workflow.update({
      where: { id },
      data
    });
  }

  async delete(id: string, userId: string, role?: string) {
    const workflow = await prisma.workflow.findUnique({ where: { id } });
    if (!workflow) throw new AppError('Workflow not found', 404);
    await this.assertWorkflowAccess(workflow, userId, role);

    return prisma.workflow.delete({ where: { id } });
  }

  async get(id: string, userId: string, role?: string) {
    const workflow = await prisma.workflow.findUnique({ where: { id } });
    if (!workflow) throw new AppError('Workflow not found', 404);
    await this.assertWorkflowAccess(workflow, userId, role);

    return workflow;
  }

  async list(userId: string, role: string | undefined, tenantId?: string) {
    const where: any = {
      OR: [
        { userId: userId }
      ]
    };

    if (tenantId && (await this.verifyTenantAccess(userId, role, tenantId))) {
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

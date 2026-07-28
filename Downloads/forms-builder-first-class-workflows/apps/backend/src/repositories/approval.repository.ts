import { prisma } from '../lib/prisma';
import { ApprovalEntity, CreateApprovalDTO, UpdateApprovalStatusDTO, ReturnTargetOption } from '../types/approval.types';

export class ApprovalRepository {
  async create(data: CreateApprovalDTO): Promise<ApprovalEntity> {
    return await prisma.approval.create({
      data: {
        submissionId: data.submissionId,
        stepId: data.stepId,
        stepName: data.stepName,
        assignedTo: data.assignedTo,
        comments: data.comments,
        status: 'PENDING',
        token: data.token,
        tokenExpires: data.tokenExpires
      }
    });
  }

  async findByToken(token: string): Promise<ApprovalEntity | null> {
    return await prisma.approval.findUnique({
      where: { token },
      include: {
        submission: {
          include: {
            form: true
          }
        }
      }
    });
  }

  async findById(id: string): Promise<ApprovalEntity | null> {
    return await prisma.approval.findUnique({
      where: { id }
    });
  }

  async findBySubmissionId(submissionId: string): Promise<ApprovalEntity[]> {
    return await prisma.approval.findMany({
      where: { submissionId },
      orderBy: { createdAt: 'desc' }
    });
  }

  async findByAssignee(assignee: string, email?: string): Promise<ApprovalEntity[]> {
    return await prisma.approval.findMany({
      where: { 
        OR: [
          { assignedTo: assignee },
          ...(email ? [{ assignedTo: email }] : [])
        ]
      },
      orderBy: { createdAt: 'desc' },
      include: {
        submission: {
          include: {
            form: true
          }
        }
      }
    });
  }

  async updateStatus(id: string, data: UpdateApprovalStatusDTO): Promise<ApprovalEntity> {
    const existing = await prisma.approval.findUnique({ where: { id } });
    // metadata is written elsewhere via JSON.stringify() into this Json column, so a plain
    // cast would leave it as a raw string at runtime (same pitfall as workflow_executions.context).
    const rawMetadata = existing?.metadata as unknown;
    const existingMetadata: Record<string, any> =
      (typeof rawMetadata === 'string' ? JSON.parse(rawMetadata) : rawMetadata) || {};

    const approval = await prisma.approval.update({
      where: { id },
      data: {
        status: data.status,
        reviewedBy: data.reviewedBy,
        reviewedAt: new Date(),
        comments: data.comments,
        ...(data.status === 'RETURNED'
          ? { metadata: { ...existingMetadata, returnToStepId: data.returnToStepId } }
          : {})
      }
    });

    return approval;
  }

  /**
   * Steps this submission has already passed through (approved), in order, that a
   * reviewer could send the submission back to. Excludes the generic auto-created
   * "submission_approval" gate, which isn't a real workflow step.
   */
  async findReturnTargets(submissionId: string, allowedStepIds?: string[]): Promise<ReturnTargetOption[]> {
    const approvals = await prisma.approval.findMany({
      where: {
        submissionId,
        status: 'APPROVED',
        NOT: { stepId: 'submission_approval' },
        ...(allowedStepIds ? { stepId: { in: allowedStepIds } } : {})
      },
      orderBy: { createdAt: 'asc' }
    });

    return approvals.map(a => ({
      stepId: a.stepId,
      stepName: a.stepName,
      assignedTo: a.assignedTo,
      approvedAt: a.reviewedAt
    }));
  }
}

export const approvalRepository = new ApprovalRepository();

import { prisma } from '../lib/prisma';
import { ApprovalEntity, CreateApprovalDTO, UpdateApprovalStatusDTO } from '../types/approval.types';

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
    const approval = await prisma.approval.update({
      where: { id },
      data: {
        status: data.status,
        reviewedBy: data.reviewedBy,
        reviewedAt: new Date(),
        comments: data.comments
      }
    });

    // Also update the submission status if needed
    // This logic might belong in the service, but let's keep repository focused on data access
    
    return approval;
  }
}

export const approvalRepository = new ApprovalRepository();

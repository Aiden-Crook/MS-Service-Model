import { prisma } from '../lib/prisma';
import { AssignmentEntity, CreateAssignmentDTO } from '../types/approval.types';

export class AssignmentRepository {
  async create(data: CreateAssignmentDTO): Promise<AssignmentEntity> {
    return await prisma.formAssignment.create({
      data: {
        formId: data.formId,
        assignee: data.assignee,
        dueDate: data.dueDate,
        metadata: data.metadata || undefined,
        status: 'PENDING'
      }
    });
  }

  async findById(id: string): Promise<AssignmentEntity | null> {
    const assignment = await prisma.formAssignment.findUnique({
      where: { id },
      include: {
        form: true
      }
    });
    
    if (assignment) {
      return {
        ...assignment,
        metadata: assignment.metadata ? (typeof assignment.metadata === 'string' ? JSON.parse(assignment.metadata) : assignment.metadata) : null
      };
    }
    
    return null;
  }

  async findByAssignee(assignee: string): Promise<AssignmentEntity[]> {
    const assignments = await prisma.formAssignment.findMany({
      where: { assignee },
      orderBy: { createdAt: 'desc' },
      include: {
        form: true
      }
    });

    return assignments.map(a => ({
      ...a,
      metadata: a.metadata ? (typeof a.metadata === 'string' ? JSON.parse(a.metadata) : a.metadata) : null
    }));
  }

  async updateStatus(id: string, status: string): Promise<AssignmentEntity> {
    const assignment = await prisma.formAssignment.update({
      where: { id },
      data: { status }
    });
    
    return {
      ...assignment,
      metadata: assignment.metadata ? (typeof assignment.metadata === 'string' ? JSON.parse(assignment.metadata) : assignment.metadata) : null
    };
  }
}

export const assignmentRepository = new AssignmentRepository();

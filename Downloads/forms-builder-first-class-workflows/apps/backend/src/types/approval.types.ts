export interface CreateApprovalDTO {
  submissionId: string;
  stepId: string;
  stepName: string;
  assignedTo?: string;
  comments?: string;
  token?: string;
  tokenExpires?: Date;
}

export interface UpdateApprovalStatusDTO {
  status: 'APPROVED' | 'REJECTED' | 'SKIPPED';
  reviewedBy: string;
  comments?: string;
}

export interface ApprovalEntity {
  id: string;
  submissionId: string;
  stepId: string;
  stepName: string;
  status: string;
  assignedTo?: string | null;
  token?: string | null;
  tokenExpires?: Date | null;
  comments?: string | null;
  reviewedAt?: Date | null;
  reviewedBy?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateAssignmentDTO {
  formId: string;
  assignee: string;
  dueDate?: Date;
  metadata?: any;
}

export interface AssignmentEntity {
  id: string;
  formId: string;
  assignee: string;
  status: string;
  dueDate?: Date | null;
  metadata?: any | null;
  createdAt: Date;
  updatedAt: Date;
}

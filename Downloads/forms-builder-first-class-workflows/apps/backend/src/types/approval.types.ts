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
  status: 'APPROVED' | 'REJECTED' | 'SKIPPED' | 'RETURNED';
  reviewedBy: string;
  comments?: string;
  // Only meaningful when status is 'RETURNED': either the stepId (an approval_request
  // action id) to send this submission back to, or the literal string 'submitter' to
  // send it back to the original submitter for revision.
  returnToStepId?: string;
  // Field edits the reviewer made on their scoped page(s) before deciding (e.g. an
  // "Outcome" field driving downstream workflow branching). Merged into the
  // submission's data before any waiting workflow execution resumes.
  data?: Record<string, any>;
}

export interface ReturnTargetOption {
  stepId: string;
  stepName: string;
  assignedTo?: string | null;
  approvedAt: Date | null;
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

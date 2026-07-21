export interface EmailJobData {
  to: string;
  subject: string;
  html: string;
}

export interface ImageProcessingJobData {
  buffer: string;
  originalName: string;
  mimeType: string;
  userId?: string;
  tenantId?: string;
  options?: {
    submissionId?: string;
    type?: 'System' | 'Submission';
  };
}

export interface WorkflowExecutionJobData {
  submissionId: string;
  eventType?: string;
  eventContext?: any;
  isTest?: boolean;
  excludeWorkflowIds?: string[];
}

export interface DataExportJobData {
  formId: string;
  format: 'csv' | 'pdf';
  tenantId: string;
  userId: string;
}

export const EMAIL_QUEUE_NAME = 'emails';
export const IMAGE_QUEUE_NAME = 'image-processing';
export const WORKFLOW_QUEUE_NAME = 'workflow-execution';
export const EXPORT_QUEUE_NAME = 'data-export';

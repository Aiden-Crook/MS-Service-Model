export interface WorkflowDefinition {
  id: string;
  name: string;
  description?: string;
  triggerType: 'form_submission' | 'webhook' | 'schedule' | 'manual' | 'api';
  triggerConfig: any;
  steps: any[]; // WorkflowAction[]
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  userId: string;
  tenantId?: string;
}

export interface WorkflowExecutionResult {
    executed: boolean;
    generatedFiles: any[];
    executedSync: boolean;
}

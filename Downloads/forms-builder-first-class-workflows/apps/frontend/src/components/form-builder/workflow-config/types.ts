import { WorkflowAction, FormField, FormVariable } from '@/types/form-builder';
import { Integration } from '@/services/integration.service';

export interface ActionConfigProps {
  action: WorkflowAction;
  onChange: (updates: Partial<WorkflowAction>) => void;
  variables: FormVariable[];
  fields: FormField[];
  integrations?: Integration[];
  onCreateIntegration?: (type: string) => void;
}

import React, { useState } from 'react';
import { WorkflowAction, FormField, FormVariable } from '@/types/form-builder';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Trash2, X, Maximize2, Minimize2 } from 'lucide-react';
import { DocumentTemplateConfig } from './DocumentTemplateConfig';
import { ConditionBuilder } from './ConditionBuilder';
import { Integration } from '@/services/integration.service';
import {
  SendEmailConfig,
  ApiCallConfig,
  DelayConfig,
  RedirectConfig,
  ShowMessageConfig,
  ApprovalRequestConfig,
  WaitForApprovalConfig,
  UpdateVariableConfig,
  LoopConfig,
  TransformDataConfig,
  GoogleSheetsAppendConfig,
  GotoConfig,
  IntegrationConfig,
  UpdateStyleConfig,
  PluginActionConfig,
  SupabaseActionConfig,
  FilterConfig,
  MergeConfig,
  CompareConfig,
  StopErrorConfig,
  SwitchConfig,
  ExecuteSubWorkflowConfig,
  RedirectToFormConfig,
  CustomCodeConfig,
  DataOperationConfig,
  FileOperationConfig,
  FormatOperationConfig,
  DateTimeConfig,
  NetworkingConfig,
  CommunicationConfig,
  UtilityConfig,
  CustomFinishPageConfig,
  AiGenerateConfig
} from './workflow-config';
import { usePluginsOptional } from '@/lib/plugin-context';

interface WorkflowPropertiesPanelProps {
  action: WorkflowAction | null;
  onChange: (action: WorkflowAction) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
  variables: any[];
  fields: FormField[];
  integrations: Integration[];
  onCreateIntegration: (type: string) => void;
  allActions?: WorkflowAction[];
}

export function WorkflowPropertiesPanel({
  action,
  onChange,
  onDelete,
  onClose,
  variables,
  fields,
  integrations,
  onCreateIntegration,
  allActions = []
}: WorkflowPropertiesPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const { plugins } = usePluginsOptional() || { plugins: [] };
  const plugin = action ? plugins.find(p => p.key === action.type) : undefined;

  if (!action) {
    return (
      <div className="w-80 border-l bg-gray-50 h-full p-6 flex flex-col items-center justify-center text-center">
        <p className="text-gray-500">Select an action to configure its properties.</p>
      </div>
    );
  }

  const commonProps = {
    action,
    onChange: (updates: Partial<WorkflowAction>) => onChange({ ...action, ...updates }),
    variables,
    fields,
    integrations,
    onCreateIntegration
  };

  return (
    <div className={`${isExpanded ? 'w-[800px]' : 'w-96'} transition-all duration-300 border-l bg-white h-full flex flex-col shadow-xl z-10`}>
      <div className="p-4 border-b flex items-center justify-between bg-gray-50">
        <div>
          <h3 className="font-semibold text-gray-900">Action Properties</h3>
          <p className="text-xs text-gray-500 capitalize">{action.type?.replace(/_/g, ' ') || 'Action'}</p>
        </div>
        <div className="flex items-center gap-1">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setIsExpanded(!isExpanded)} 
            title={isExpanded ? "Collapse" : "Expand"}
            aria-label={isExpanded ? "Collapse panel" : "Expand panel"}
          >
            {isExpanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => onDelete(action.id)} 
            className="text-red-500 hover:text-red-700 hover:bg-red-50"
            title="Delete Action"
            aria-label="Delete Action"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={onClose}
            title="Close Panel"
            aria-label="Close Panel"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* General Settings */}
        <div className="space-y-4 p-4 bg-gray-50 rounded-lg border">
          <h4 className="font-medium text-sm text-gray-900">General Settings</h4>
          <div className="space-y-2">
            <Label>Name</Label>
            <Input 
              value={action.config.title || ''} 
              onChange={(e) => onChange({ ...action, config: { ...action.config, title: e.target.value } })}
              placeholder={action.type?.replace(/_/g, ' ') || 'Action name'}
            />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea 
              value={action.config.description || ''} 
              onChange={(e) => onChange({ ...action, config: { ...action.config, description: e.target.value } })}
              placeholder="Describe what this step does..."
              rows={2}
            />
          </div>
        </div>

        {/* Action Configuration Fields */}
        {action.type === 'send_email' && <SendEmailConfig {...commonProps} />}
        
        {action.type === 'generate_document' && (
           <DocumentTemplateConfig
             action={action}
             onChange={(updates) => onChange({ ...action, ...updates })}
             fields={fields}
             variables={variables}
           />
         )}

        {(action.type === 'api_call' || action.type === 'webhook') && <ApiCallConfig {...commonProps} />}

        {action.type === 'ai_generate' && <AiGenerateConfig {...commonProps} />}

        {action.type === 'delay' && <DelayConfig {...commonProps} />}

        {action.type === 'redirect' && <RedirectConfig {...commonProps} />}

        {action.type === 'show_message' && <ShowMessageConfig {...commonProps} />}

        {action.type === 'custom_finish_page' && <CustomFinishPageConfig {...commonProps} />}

        {action.type === 'approval_request' && <ApprovalRequestConfig {...commonProps} />}

        {action.type === 'wait_for_approval' && <WaitForApprovalConfig {...commonProps} />}

        {action.type === 'google_sheets_append' && <GoogleSheetsAppendConfig {...commonProps} />}

        {action.type.startsWith('supabase_') && <SupabaseActionConfig {...commonProps} />}

        {/* Generic Integration Config for CRM, Messaging, FTP, etc. */}
        {(action.type === 'create_salesforce_record' || 
          action.type === 'create_dynamics_record' || 
          action.type === 'send_slack' || 
          action.type === 'send_discord' || 
          action.type === 'send_teams' || 
          action.type === 'ftp_upload' ||
          action.type === 'pdf_generate') && <IntegrationConfig {...commonProps} />}

        {action.type === 'transform_data' && <TransformDataConfig {...commonProps} />}

        {action.type === 'loop' && <LoopConfig {...commonProps} />}

        {action.type === 'update_variable' && <UpdateVariableConfig {...commonProps} />}

        {action.type === 'goto' && <GotoConfig {...commonProps} allActions={allActions} />}

        {action.type === 'update_style' && <UpdateStyleConfig {...commonProps} />}

        {action.type === 'filter' && <FilterConfig {...commonProps} />}

        {action.type === 'merge' && <MergeConfig {...commonProps} />}

        {action.type === 'compare' && <CompareConfig {...commonProps} />}

        {action.type === 'stop_error' && <StopErrorConfig {...commonProps} />}

        {action.type === 'switch' && <SwitchConfig {...commonProps} />}

        {action.type === 'execute_sub_workflow' && <ExecuteSubWorkflowConfig {...commonProps} />}

        {action.type === 'redirect_to_form' && <RedirectToFormConfig {...commonProps} />}

        {action.type === 'custom_code' && <CustomCodeConfig {...commonProps} />}

        {(action.type === 'limit' || 
          action.type === 'sort' || 
          action.type === 'remove_duplicates' || 
          action.type === 'aggregate' || 
          action.type === 'split_out') && <DataOperationConfig {...commonProps} />}

        {(action.type === 'convert_to_file' || 
          action.type === 'extract_from_file' || 
          action.type === 'compression' || 
          action.type === 'edit_image') && <FileOperationConfig {...commonProps} />}

        {(action.type === 'html_operation' || 
          action.type === 'markdown_operation' || 
          action.type === 'xml_operation' || 
          action.type === 'json_operation' || 
          action.type === 'binary_operation') && <FormatOperationConfig {...commonProps} />}

        {action.type === 'date_time_manipulation' && <DateTimeConfig {...commonProps} />}

        {(action.type === 'http_request' || 
          action.type === 'respond_to_webhook' || 
          action.type === 'ftp_operation' || 
          action.type === 'sftp_operation') && <NetworkingConfig {...commonProps} />}

        {(action.type === 'telegram_notification' || 
          action.type === 'whatsapp_notification' || 
          action.type === 'outlook_operation' || 
          action.type === 'respond_to_chat') && <CommunicationConfig {...commonProps} />}

        {(action.type === 'no_op' || 
          action.type === 'human_in_the_loop' || 
          action.type === 'datatable_operation' || 
          action.type === 'execution_data' ||
          action.type === 'crypto_utilities') && <UtilityConfig {...commonProps} />}

        {plugin && <PluginActionConfig {...commonProps} plugin={plugin} />}

        {/* Condition Builder - Special handling for 'condition' type vs others */}
        {action.type === 'condition' ? (
          <div className="space-y-4 border rounded-md p-4 bg-blue-50/50">
            <div className="flex items-center gap-2 mb-2">
              <span className="text-sm font-semibold text-blue-900">Branching Logic</span>
              <span className="text-xs text-blue-600 bg-blue-100 px-2 py-0.5 rounded-full">Required</span>
            </div>
            <p className="text-xs text-blue-700 mb-4">
              Define the conditions that must be met to take the "True" branch. If these conditions fail, the "False" branch will be taken.
            </p>
            <ConditionBuilder
              conditions={action.conditions || []}
              onChange={(conditions) => onChange({ ...action, conditions })}
              fields={fields}
              variables={variables}
            />
          </div>
        ) : (
          <div className="space-y-4 border rounded-md p-4 bg-gray-50/50">
             <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                   <span className="text-sm font-semibold text-gray-900">Execution Logic</span>
                   {action.conditions && action.conditions.length > 0 && (
                      <span className="text-xs text-blue-600 bg-blue-100 px-2 py-0.5 rounded-full">Active</span>
                   )}
                </div>
             </div>
             <p className="text-xs text-gray-500 mb-2">
                Only run this action if the following conditions are met. If empty, the action always runs.
             </p>
             <ConditionBuilder
                conditions={action.conditions || []}
                onChange={(conditions) => onChange({ ...action, conditions })}
                fields={fields}
                variables={variables}
                emptyLabel="Add Execution Condition"
             />
          </div>
        )}
      </div>
    </div>
  );
}

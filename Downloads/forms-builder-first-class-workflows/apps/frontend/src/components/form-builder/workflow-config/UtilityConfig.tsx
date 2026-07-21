import React from 'react';
import { Label } from '@/components/ui/label';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function UtilityConfig({ action, onChange, variables }: ActionConfigProps) {
  const updateConfig = (key: string, value: any) => {
    onChange({
      ...action,
      config: {
        ...action.config,
        [key]: value
      }
    });
  };

  return (
    <>
      {action.type === 'crypto_utilities' && (
        <>
          <div className="grid gap-2">
            <Label>Operation</Label>
            <Select 
              value={action.config.operation || 'hash'} 
              onValueChange={(val) => updateConfig('operation', val)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="hash">Hash (SHA-256)</SelectItem>
                <SelectItem value="hmac">HMAC</SelectItem>
                <SelectItem value="encrypt">Encrypt (AES)</SelectItem>
                <SelectItem value="decrypt">Decrypt (AES)</SelectItem>
                <SelectItem value="generate_key">Generate Random Key</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Input Data</Label>
            <InputWithVariables
              value={action.config.inputData || ''}
              onChange={(val) => updateConfig('inputData', val)}
              variables={variables}
              placeholder="Data to process"
            />
          </div>
          {(action.config.operation === 'encrypt' || action.config.operation === 'decrypt' || action.config.operation === 'hmac') && (
            <div className="grid gap-2">
              <Label>Secret Key</Label>
              <InputWithVariables
                value={action.config.secretKey || ''}
                onChange={(val) => updateConfig('secretKey', val)}
                variables={variables}
                placeholder="Encryption key or HMAC secret"
                type="password"
              />
            </div>
          )}
        </>
      )}

      {action.type === 'human_in_the_loop' && (
        <>
          <div className="grid gap-2">
            <Label>Instruction for Human</Label>
            <InputWithVariables
              value={action.config.instruction || ''}
              onChange={(val) => updateConfig('instruction', val)}
              variables={variables}
              placeholder="Please review the data and confirm"
              multiline
            />
          </div>
          <div className="grid gap-2">
            <Label>Assign To (Email)</Label>
            <InputWithVariables
              value={action.config.assignee || ''}
              onChange={(val) => updateConfig('assignee', val)}
              variables={variables}
              placeholder="admin@example.com"
            />
          </div>
          <div className="grid gap-2">
            <Label>Timeout (Hours)</Label>
            <InputWithVariables
              value={action.config.timeoutHours || '24'}
              onChange={(val) => updateConfig('timeoutHours', val)}
              variables={variables}
              placeholder="24"
            />
          </div>
        </>
      )}

      {action.type === 'datatable_operation' && (
        <>
          <div className="grid gap-2">
            <Label>Data Table ID</Label>
            <InputWithVariables
              value={action.config.tableId || ''}
              onChange={(val) => updateConfig('tableId', val)}
              variables={variables}
              placeholder="UsersTable"
            />
          </div>
          <div className="grid gap-2">
            <Label>Operation</Label>
            <Select 
              value={action.config.operation || 'select'} 
              onValueChange={(val) => updateConfig('operation', val)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="select">Select Rows</SelectItem>
                <SelectItem value="insert">Insert Row</SelectItem>
                <SelectItem value="update">Update Row</SelectItem>
                <SelectItem value="delete">Delete Row</SelectItem>
                <SelectItem value="clear">Clear Table</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </>
      )}

      {action.type === 'execution_data' && (
        <div className="grid gap-2">
          <Label>Information to Retrieve</Label>
          <Select 
            value={action.config.retrieveType || 'workflow_id'} 
            onValueChange={(val) => updateConfig('retrieveType', val)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="workflow_id">Workflow ID</SelectItem>
              <SelectItem value="execution_id">Execution ID</SelectItem>
              <SelectItem value="start_time">Start Time</SelectItem>
              <SelectItem value="initiator">Initiator</SelectItem>
              <SelectItem value="retry_count">Retry Count</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {action.type === 'no_op' && (
        <div className="text-sm text-gray-500 italic">
          This step does nothing and passes data through. Useful for organization or as a placeholder.
        </div>
      )}

      <div className="grid gap-2 mt-2">
        <Label>Output Variable Name</Label>
        <InputWithVariables
          value={action.config.variableName || ''}
          onChange={(val) => updateConfig('variableName', val)}
          variables={variables}
          placeholder="utilityResult"
        />
      </div>
    </>
  );
}

import React from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { InputWithVariables } from '../InputWithVariables';
import { Input } from '@/components/ui/input';
import { ActionConfigProps } from './types';

import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function ApiCallConfig({ action, onChange, variables, integrations, onCreateIntegration }: ActionConfigProps) {
  const updateConfig = (key: string, value: any) => {
    onChange({
      ...action,
      config: {
        ...action.config,
        [key]: value
      }
    });
  };

  const integrationType = 'rest_api';
  const filteredIntegrations = integrations?.filter(i => i.type === integrationType) || [];
  const selectedIntegration = filteredIntegrations.find(i => i.id === action.config.integrationId);

  return (
    <div className="space-y-4">
      <div className="grid gap-2">
        <Label>Select API Account (Optional)</Label>
        <Select 
          value={action.config.integrationId || ''} 
          onValueChange={(val) => {
            if (val === '_create_new' && onCreateIntegration) {
              onCreateIntegration(integrationType);
              return;
            }
            updateConfig('integrationId', val);
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select API account..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">Manual Configuration</SelectItem>
            {filteredIntegrations.map(i => (
              <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
            ))}
            <SelectItem value="_create_new" className="text-blue-600 font-medium border-t mt-1 pt-1">+ Add New Account</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {selectedIntegration && (
        <div className="p-2 bg-emerald-50 border border-emerald-100 rounded text-[10px] text-emerald-800 flex items-center gap-2">
          <div className="h-2 w-2 rounded-full bg-emerald-500" />
          Using managed credentials and base URL from <strong>{selectedIntegration.name}</strong>
        </div>
      )}

      <div className="grid grid-cols-[100px_1fr] gap-2">
        <Select 
          value={action.config.method || 'POST'}
          onValueChange={(val) => updateConfig('method', val)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="GET">GET</SelectItem>
            <SelectItem value="POST">POST</SelectItem>
            <SelectItem value="PUT">PUT</SelectItem>
            <SelectItem value="DELETE">DELETE</SelectItem>
          </SelectContent>
        </Select>
        <InputWithVariables
          value={action.config.url || ''}
          onChange={(val) => updateConfig('url', val)}
          variables={variables}
          placeholder={selectedIntegration ? "Relative path (e.g. /users)" : "https://api.example.com/endpoint"}
        />
      </div>
      <div className="grid gap-2">
        <Label>Headers (JSON)</Label>
        <InputWithVariables
          value={action.config.headers || ''}
          onChange={(val) => updateConfig('headers', val)}
          variables={variables}
          placeholder='{"Authorization": "Bearer {{token}}", "Content-Type": "application/json"}'
          multiline
          className="font-mono text-xs"
        />
      </div>
      <div className="grid gap-2">
        <Label>Body (JSON)</Label>
        <InputWithVariables
          value={action.config.body || ''}
          onChange={(val) => updateConfig('body', val)}
          variables={variables}
          placeholder='{"data": "{{field_1}}"}'
          multiline
          className="font-mono text-xs"
        />
      </div>
      <div className="grid gap-2">
        <Label>Save Response To Variable</Label>
        <Input 
          value={action.config.responseVariable || ''}
          onChange={(e) => updateConfig('responseVariable', e.target.value)}
          placeholder="e.g. apiResponse"
        />
        <p className="text-xs text-gray-500">
          Response data will be available in subsequent steps as <code>variables.apiResponse</code>
        </p>
      </div>
    </div>
  );
}

import React from 'react';
import { Label } from '@/components/ui/label';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';
import { Switch } from '@/components/ui/switch';

export function StopErrorConfig({ action, onChange, variables }: ActionConfigProps) {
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
    <div className="space-y-4">
      <div className="p-3 bg-red-50 text-red-700 text-xs rounded-md">
        <strong>Stop and Error:</strong> Immediately terminates the workflow execution and returns an error message.
      </div>

      <div className="grid gap-2">
        <Label>Error Message</Label>
        <InputWithVariables
          value={action.config.message || ''}
          onChange={(val) => updateConfig('message', val)}
          variables={variables}
          placeholder="Something went wrong..."
          multiline
        />
      </div>

      <div className="grid gap-2">
        <Label>Error Code</Label>
        <input
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          value={action.config.errorCode || 'WORKFLOW_ERROR'}
          onChange={(e) => updateConfig('errorCode', e.target.value)}
        />
      </div>

      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <Label>Notify Admin</Label>
          <p className="text-xs text-muted-foreground">Send an alert when this error occurs</p>
        </div>
        <Switch
          checked={action.config.notifyAdmin || false}
          onCheckedChange={(val) => updateConfig('notifyAdmin', val)}
        />
      </div>
    </div>
  );
}

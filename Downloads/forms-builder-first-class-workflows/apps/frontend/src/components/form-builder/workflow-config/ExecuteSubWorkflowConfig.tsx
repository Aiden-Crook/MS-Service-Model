import React from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ActionConfigProps } from './types';

export function ExecuteSubWorkflowConfig({ action, onChange }: ActionConfigProps) {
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
      <div className="p-3 bg-blue-50 text-blue-700 text-xs rounded-md">
        <strong>Execute Sub Workflow:</strong> Runs another workflow as a nested process.
      </div>

      <div className="grid gap-2">
        <Label>Select Workflow</Label>
        <Select
          value={action.config.workflowId || ''}
          onValueChange={(val) => updateConfig('workflowId', val)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Choose a workflow..." />
          </SelectTrigger>
          <SelectContent>
            {/* This would ideally be populated from an API */}
            <SelectItem value="wf-1">User Onboarding</SelectItem>
            <SelectItem value="wf-2">Inventory Sync</SelectItem>
            <SelectItem value="wf-3">Notification Dispatcher</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label>Wait for completion</Label>
        <div className="flex items-center space-x-2">
          <input
            type="checkbox"
            className="rounded border-gray-300"
            checked={action.config.waitForCompletion !== false}
            onChange={(e) => updateConfig('waitForCompletion', e.target.checked)}
          />
          <span className="text-sm text-gray-600">Wait for sub-workflow to finish before continuing</span>
        </div>
      </div>
    </div>
  );
}

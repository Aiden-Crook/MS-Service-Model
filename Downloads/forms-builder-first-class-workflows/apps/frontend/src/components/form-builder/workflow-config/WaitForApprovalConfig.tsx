import React from 'react';
import { ActionConfigProps } from './types';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function WaitForApprovalConfig({ action, onChange, variables }: ActionConfigProps) {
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
      <div className="p-3 bg-yellow-50 text-yellow-800 rounded-md text-sm border border-yellow-200">
        <p>
          This action pauses the workflow execution until an approval is received.
        </p>
        <p className="mt-2">
            It will wait for the most recent approval request created in the workflow.
        </p>
      </div>

      <div className="grid gap-2">
        <Label>While Waiting (Page Complete triggers only)</Label>
        <Select
          value={action.config.waitMode || 'live'}
          onValueChange={(val) => updateConfig('waitMode', val)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="live">Submitter waits on the page (live)</SelectItem>
            <SelectItem value="async">Submitter is emailed a resume link (async)</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-gray-500">
          Only applies when this workflow&apos;s trigger is Page Complete. Ignored for other triggers.
        </p>
      </div>
    </div>
  );
}

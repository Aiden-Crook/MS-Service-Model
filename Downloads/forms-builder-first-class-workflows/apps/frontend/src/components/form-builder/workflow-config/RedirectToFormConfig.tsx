import React from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ActionConfigProps } from './types';

export function RedirectToFormConfig({ action, onChange }: ActionConfigProps) {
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
      <div className="p-3 bg-green-50 text-green-700 text-xs rounded-md">
        <strong>Redirect to Form:</strong> Stops current flow and sends the user to another form.
      </div>

      <div className="grid gap-2">
        <Label>Target Form</Label>
        <Select
          value={action.config.formId || ''}
          onValueChange={(val) => updateConfig('formId', val)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select target form..." />
          </SelectTrigger>
          <SelectContent>
            {/* This would ideally be populated from an API */}
            <SelectItem value="form-1">Customer Feedback</SelectItem>
            <SelectItem value="form-2">Support Ticket</SelectItem>
            <SelectItem value="form-3">Registration Form</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label>Pass Data</Label>
        <div className="flex items-center space-x-2">
          <input
            type="checkbox"
            className="rounded border-gray-300"
            checked={action.config.passData !== false}
            onChange={(e) => updateConfig('passData', e.target.checked)}
          />
          <span className="text-sm text-gray-600">Pass current form data to target form</span>
        </div>
      </div>
    </div>
  );
}

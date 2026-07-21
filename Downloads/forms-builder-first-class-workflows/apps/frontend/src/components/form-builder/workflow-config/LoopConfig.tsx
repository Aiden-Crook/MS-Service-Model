import React from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ActionConfigProps } from './types';

export function LoopConfig({ action, onChange, variables }: ActionConfigProps) {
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
    <div className="grid gap-2">
      <Label>Loop Over Variable</Label>
      <p className="text-xs text-gray-500 mb-2">
        Select an array variable to iterate over. Child actions will run for each item.
      </p>
      <Select
        value={action.config.variable || ''}
        onValueChange={(val) => updateConfig('variable', val)}
      >
        <SelectTrigger>
          <SelectValue placeholder="Select array variable..." />
        </SelectTrigger>
        <SelectContent>
          {variables.map(v => (
            <SelectItem key={v.id} value={v.name || v.id}>
              {v.name} <span className="text-xs text-gray-400">({v.type})</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="mt-4 p-3 bg-blue-50 text-blue-700 text-xs rounded-md">
        <strong>Tip:</strong> Inside the loop, use the variable <code>item</code> to access the current item, and <code>loopIndex</code> for the current index.
      </div>
    </div>
  );
}

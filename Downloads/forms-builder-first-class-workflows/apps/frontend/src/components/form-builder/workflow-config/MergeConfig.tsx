import React from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ActionConfigProps } from './types';

export function MergeConfig({ action, onChange, variables }: ActionConfigProps) {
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
      <div className="p-3 bg-purple-50 text-purple-700 text-xs rounded-md">
        <strong>Merge:</strong> Combines data from multiple branches or arrays into a single result.
      </div>

      <div className="grid gap-2">
        <Label>Merge Strategy</Label>
        <Select
          value={action.config.strategy || 'append'}
          onValueChange={(val) => updateConfig('strategy', val)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="append">Append (Join arrays)</SelectItem>
            <SelectItem value="merge_objects">Deep Merge (Combine objects)</SelectItem>
            <SelectItem value="overwrite">Overwrite (Last one wins)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label>Output Variable Name</Label>
        <input
          className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          value={action.config.outputVariable || 'mergedData'}
          onChange={(e) => updateConfig('outputVariable', e.target.value)}
          placeholder="e.target.mergedResult"
        />
      </div>
    </div>
  );
}

import React from 'react';
import { Label } from '@/components/ui/label';
import { ConditionBuilder } from '../ConditionBuilder';
import { ActionConfigProps } from './types';

export function FilterConfig({ action, onChange, fields, variables }: ActionConfigProps) {
  return (
    <div className="space-y-4">
      <div className="p-3 bg-blue-50 text-blue-700 text-xs rounded-md">
        <strong>Filter:</strong> Only items that match these conditions will continue to the next step. 
        If used inside a loop, it filters the current iteration.
      </div>
      
      <div className="space-y-2">
        <Label>Filter Conditions</Label>
        <ConditionBuilder
          conditions={action.config.conditions || []}
          onChange={(conditions) => onChange({
            ...action,
            config: { ...action.config, conditions }
          })}
          fields={fields}
          variables={variables}
          title="Rules"
          emptyLabel="Add Filter Rule"
        />
      </div>
    </div>
  );
}

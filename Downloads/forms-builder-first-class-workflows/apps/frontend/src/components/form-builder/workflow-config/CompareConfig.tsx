import React from 'react';
import { Label } from '@/components/ui/label';
import { ConditionBuilder } from '../ConditionBuilder';
import { ActionConfigProps } from './types';

export function CompareConfig({ action, onChange, fields, variables }: ActionConfigProps) {
  return (
    <div className="space-y-4">
      <div className="p-3 bg-amber-50 text-amber-700 text-xs rounded-md">
        <strong>Compare:</strong> Compares two or more values to determine the execution path.
        Works similarly to an 'If' statement but optimized for value comparison.
      </div>
      
      <div className="space-y-2">
        <Label>Comparison Rules</Label>
        <ConditionBuilder
          conditions={action.conditions || []}
          onChange={(conditions) => onChange({
            ...action,
            conditions
          })}
          fields={fields}
          variables={variables}
          title="Conditions"
          emptyLabel="Add Comparison"
        />
      </div>
    </div>
  );
}

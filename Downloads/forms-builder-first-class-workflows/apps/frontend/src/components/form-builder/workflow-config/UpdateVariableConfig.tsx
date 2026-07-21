import React from 'react';
import { Label } from '@/components/ui/label';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';

export function UpdateVariableConfig({ action, onChange, variables }: ActionConfigProps) {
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
      <div className="grid gap-2">
        <Label>Variable Name</Label>
        <InputWithVariables
          value={action.config.name || ''}
          onChange={(val) => updateConfig('name', val)}
          variables={variables}
          placeholder="variableName"
        />
      </div>
      <div className="grid gap-2">
        <Label>Value</Label>
        <InputWithVariables
          value={action.config.value || ''}
          onChange={(val) => updateConfig('value', val)}
          variables={variables}
          placeholder="New Value"
        />
      </div>
    </div>
  );
}

import React from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';

export function ShowMessageConfig({ action, onChange, variables }: ActionConfigProps) {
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
        <Label>Message Type</Label>
        <Select
          value={action.config.type || 'success'}
          onValueChange={(val) => updateConfig('type', val)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="success">Success</SelectItem>
            <SelectItem value="error">Error</SelectItem>
            <SelectItem value="info">Info</SelectItem>
            <SelectItem value="warning">Warning</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-2">
        <Label>Message Text</Label>
        <InputWithVariables
          value={action.config.message || ''}
          onChange={(val) => updateConfig('message', val)}
          variables={variables}
          placeholder="Thank you for your submission!"
          multiline
        />
      </div>
    </div>
  );
}

import React from 'react';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';

export function RedirectConfig({ action, onChange, variables }: ActionConfigProps) {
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
      <Label>Redirect URL</Label>
      <InputWithVariables
        value={action.config.url || ''}
        onChange={(val) => updateConfig('url', val)}
        variables={variables}
        placeholder="https://example.com/thank-you"
      />
      <div className="flex items-center justify-between pt-2">
        <Label>Open in New Tab</Label>
        <Switch
          checked={action.config.openInNewTab || false}
          onCheckedChange={(checked) => updateConfig('openInNewTab', checked)}
        />
      </div>
    </div>
  );
}

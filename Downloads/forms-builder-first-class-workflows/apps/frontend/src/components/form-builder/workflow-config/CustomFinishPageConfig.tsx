import React from 'react';
import { Label } from '@/components/ui/label';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';

/**
 * Configuration component for the Custom Finish Page workflow action.
 * Allows users to define title, content, button text, and redirect URL.
 */
export function CustomFinishPageConfig({ action, onChange, variables }: ActionConfigProps) {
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
        <Label>Page Title</Label>
        <InputWithVariables
          value={action.config.title || ''}
          onChange={(val) => updateConfig('title', val)}
          variables={variables}
          placeholder="Submission Complete"
        />
      </div>

      <div className="grid gap-2">
        <Label>Page Content (Markdown/HTML supported)</Label>
        <InputWithVariables
          value={action.config.content || ''}
          onChange={(val) => updateConfig('content', val)}
          variables={variables}
          placeholder="Thank you for your submission! We will get back to you soon."
          multiline

        />
      </div>

      <div className="grid gap-2">
        <Label>Button Text (Optional)</Label>
        <InputWithVariables
          value={action.config.buttonText || ''}
          onChange={(val) => updateConfig('buttonText', val)}
          variables={variables}
          placeholder="Go Back"
        />
      </div>

      <div className="grid gap-2">
        <Label>Redirect URL (Optional)</Label>
        <InputWithVariables
          value={action.config.redirectUrl || ''}
          onChange={(val) => updateConfig('redirectUrl', val)}
          variables={variables}
          placeholder="https://example.com"
        />
      </div>
    </div>
  );
}

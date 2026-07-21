import React, { useEffect, useState } from 'react';
import { Label } from '@/components/ui/label';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';
import { integrationService, Integration } from '@/services/integration.service';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

export function SendEmailConfig({ action, onChange, variables }: ActionConfigProps) {
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchIntegrations = async () => {
      try {
        const allIntegrations = await integrationService.getIntegrations();
        const emailIntegrations = allIntegrations.filter(i => 
          ['smtp', 'gmail', 'microsoft'].includes(i.type)
        );
        setIntegrations(emailIntegrations);
      } catch (error) {
        console.error('Failed to fetch integrations:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchIntegrations();
  }, []);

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
        <Label>Email Service (Integration)</Label>
        <Select
          value={action.config.integrationId || 'default'}
          onValueChange={(value) => updateConfig('integrationId', value === 'default' ? undefined : value)}
          disabled={loading}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select an email service" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="default">Default System Email</SelectItem>
            {integrations.map((integration) => (
              <SelectItem key={integration.id} value={integration.id}>
                {integration.name} ({integration.type})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          Select which email integration to use for sending this email.
        </p>
      </div>

      <div className="grid gap-2">
        <Label>To Email</Label>
        <InputWithVariables
          value={action.config.to || ''}
          onChange={(val) => updateConfig('to', val)}
          variables={variables}
          placeholder="recipient@example.com"
        />
      </div>
      <div className="grid gap-2">
        <Label>Subject</Label>
        <InputWithVariables
          value={action.config.subject || ''}
          onChange={(val) => updateConfig('subject', val)}
          variables={variables}
          placeholder="Email Subject"
        />
      </div>
      <div className="grid gap-2">
        <Label>Message Body</Label>
        <InputWithVariables
          value={action.config.body || ''}
          onChange={(val) => updateConfig('body', val)}
          variables={variables}
          placeholder="Hello {{firstName}}, ..."
          multiline
        />
      </div>
    </div>
  );
}

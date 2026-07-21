import React from 'react';
import { Label } from '@/components/ui/label';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function CommunicationConfig({ action, onChange, variables, integrations, onCreateIntegration }: ActionConfigProps) {
  const updateConfig = (key: string, value: any) => {
    onChange({
      ...action,
      config: {
        ...action.config,
        [key]: value
      }
    });
  };

  const getIntegrationType = () => {
    switch (action.type) {
      case 'telegram_notification': return 'telegram';
      case 'whatsapp_notification': return 'whatsapp';
      case 'outlook_operation': return 'microsoft';
      default: return null;
    }
  };

  const integrationType = getIntegrationType();
  const filteredIntegrations = integrations?.filter(i => i.type === integrationType) || [];
  const selectedIntegration = filteredIntegrations.find(i => i.id === action.config.integrationId);

  return (
    <div className="space-y-4">
      {integrationType && (
        <>
          <div className="grid gap-2">
            <Label>Select {integrationType.charAt(0).toUpperCase() + integrationType.slice(1)} Account</Label>
            <Select 
              value={action.config.integrationId || ''} 
              onValueChange={(val) => {
                if (val === '_create_new' && onCreateIntegration) {
                  onCreateIntegration(integrationType);
                  return;
                }
                updateConfig('integrationId', val);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder={`Select ${integrationType} account...`} />
              </SelectTrigger>
              <SelectContent>
                {filteredIntegrations.map(i => (
                  <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
                ))}
                <SelectItem value="_create_new" className="text-blue-600 font-medium border-t mt-1 pt-1">+ Add New Account</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {!action.config.integrationId && (
            <div className="p-4 border border-dashed rounded-md bg-amber-50 flex flex-col items-center justify-center text-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <p className="text-xs font-medium text-amber-800">Integration Required</p>
              <p className="text-[10px] text-amber-700">Please select or create a {integrationType} integration to use this action.</p>
              <Button 
                variant="outline" 
                size="sm" 
                className="mt-1 h-7 text-[10px] border-amber-200 hover:bg-amber-100"
                onClick={() => onCreateIntegration?.(integrationType)}
              >
                Create Integration
              </Button>
            </div>
          )}

          {selectedIntegration && (
            <div className="p-2 bg-emerald-50 border border-emerald-100 rounded text-[10px] text-emerald-800 flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-emerald-500" />
              Using managed credentials from <strong>{selectedIntegration.name}</strong>
            </div>
          )}
        </>
      )}

      {action.type === 'telegram_notification' && (
        <div className="grid gap-2">
          <Label>Chat ID</Label>
          <InputWithVariables
            value={action.config.chatId || ''}
            onChange={(val) => updateConfig('chatId', val)}
            variables={variables}
            placeholder="@channelname or 12345678"
          />
        </div>
      )}

      {action.type === 'whatsapp_notification' && (
        <>
          <div className="grid gap-2">
            <Label>Recipient Phone</Label>
            <InputWithVariables
              value={action.config.to || ''}
              onChange={(val) => updateConfig('to', val)}
              variables={variables}
              placeholder="1234567890"
            />
          </div>
          <div className="grid gap-2">
            <Label>Template Name</Label>
            <InputWithVariables
              value={action.config.templateName || ''}
              onChange={(val) => updateConfig('templateName', val)}
              variables={variables}
              placeholder="hello_world"
            />
          </div>
        </>
      )}

      {action.type === 'outlook_operation' && (
        <>
          <div className="grid gap-2">
            <Label>Operation</Label>
            <Select 
              value={action.config.operation || 'send_email'} 
              onValueChange={(val) => updateConfig('operation', val)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="send_email">Send Email</SelectItem>
                <SelectItem value="create_event">Create Calendar Event</SelectItem>
                <SelectItem value="create_task">Create Task</SelectItem>
                <SelectItem value="get_emails">Get Recent Emails</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Subject</Label>
            <InputWithVariables
              value={action.config.subject || ''}
              onChange={(val) => updateConfig('subject', val)}
              variables={variables}
              placeholder="Subject line"
            />
          </div>
        </>
      )}

      {action.type === 'respond_to_chat' && (
        <div className="grid gap-2">
          <Label>Response Text</Label>
          <InputWithVariables
            value={action.config.message || ''}
            onChange={(val) => updateConfig('message', val)}
            variables={variables}
            placeholder="How can I help you today?"
            multiline
          />
        </div>
      )}

      {(action.type !== 'respond_to_chat' && action.type !== 'outlook_operation') && (
        <div className="grid gap-2">
          <Label>Message Content</Label>
          <InputWithVariables
            value={action.config.message || ''}
            onChange={(val) => updateConfig('message', val)}
            variables={variables}
            placeholder="Message text here..."
            multiline
          />
        </div>
      )}
    </div>
  );
}

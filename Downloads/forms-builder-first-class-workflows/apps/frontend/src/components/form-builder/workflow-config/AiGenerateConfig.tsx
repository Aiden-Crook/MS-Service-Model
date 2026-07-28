import React from 'react';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { InputWithVariables } from '../InputWithVariables';
import { Input } from '@/components/ui/input';
import { ActionConfigProps } from './types';

const LLM_INTEGRATION_TYPES = ['openai', 'anthropic', 'ollama'];

const DEFAULT_MODELS: Record<string, string> = {
  openai: 'gpt-4o-mini',
  anthropic: 'claude-3-5-sonnet-20241022',
  ollama: 'llama3.2',
};

export function AiGenerateConfig({ action, onChange, variables, integrations, onCreateIntegration }: ActionConfigProps) {
  const updateConfig = (key: string, value: any) => {
    onChange({
      ...action,
      config: {
        ...action.config,
        [key]: value,
      },
    });
  };

  const filteredIntegrations = integrations?.filter(i => LLM_INTEGRATION_TYPES.includes(i.type)) || [];
  const selectedIntegration = filteredIntegrations.find(i => i.id === action.config.integrationId);

  return (
    <div className="space-y-4">
      <div className="grid gap-2">
        <Label>LLM Account</Label>
        <Select
          value={action.config.integrationId || ''}
          onValueChange={(val) => {
            if (val === '_create_new' && onCreateIntegration) {
              onCreateIntegration('openai');
              return;
            }
            updateConfig('integrationId', val);
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select an OpenAI, Anthropic, or Ollama account..." />
          </SelectTrigger>
          <SelectContent>
            {filteredIntegrations.map(i => (
              <SelectItem key={i.id} value={i.id}>{i.name} ({i.type})</SelectItem>
            ))}
            <SelectItem value="_create_new" className="text-blue-600 font-medium border-t mt-1 pt-1">+ Add New Account</SelectItem>
          </SelectContent>
        </Select>
        {!selectedIntegration && (
          <p className="text-xs text-gray-500">
            No LLM account selected yet - add an OpenAI, Anthropic, or Ollama integration first.
          </p>
        )}
      </div>

      <div className="grid gap-2">
        <Label>Model</Label>
        <Input
          value={action.config.model || ''}
          onChange={(e) => updateConfig('model', e.target.value)}
          placeholder={selectedIntegration ? DEFAULT_MODELS[selectedIntegration.type] : 'e.g. gpt-4o-mini'}
        />
        <p className="text-xs text-gray-500">
          Leave blank to use a sensible default for the selected provider.
        </p>
      </div>

      <div className="grid gap-2">
        <Label>System Prompt (optional)</Label>
        <InputWithVariables
          value={action.config.systemPrompt || ''}
          onChange={(val) => updateConfig('systemPrompt', val)}
          variables={variables}
          placeholder="e.g. You are a helpful assistant that summarizes customer feedback in one sentence."
          multiline
        />
      </div>

      <div className="grid gap-2">
        <Label>Prompt</Label>
        <InputWithVariables
          value={action.config.prompt || ''}
          onChange={(val) => updateConfig('prompt', val)}
          variables={variables}
          placeholder="e.g. Summarize this feedback: {{Comments}}"
          multiline
        />
      </div>

      <div className="grid gap-2">
        <Label>Max Tokens</Label>
        <Input
          type="number"
          value={action.config.maxTokens ?? ''}
          onChange={(e) => updateConfig('maxTokens', e.target.value ? parseInt(e.target.value, 10) : undefined)}
          placeholder="1024"
        />
      </div>

      <div className="grid gap-2">
        <Label>Save Response To Variable</Label>
        <Input
          value={action.config.targetVariable || ''}
          onChange={(e) => updateConfig('targetVariable', e.target.value)}
          placeholder="e.g. ai_result"
        />
        <p className="text-xs text-gray-500">
          The model's text response will be available in subsequent steps as <code>{`{{variables.${action.config.targetVariable || 'ai_result'}}}`}</code>
        </p>
      </div>
    </div>
  );
}

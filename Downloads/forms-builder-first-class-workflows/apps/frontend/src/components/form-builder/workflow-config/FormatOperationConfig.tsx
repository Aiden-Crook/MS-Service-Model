import React from 'react';
import { Label } from '@/components/ui/label';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function FormatOperationConfig({ action, onChange, variables }: ActionConfigProps) {
  const updateConfig = (key: string, value: any) => {
    onChange({
      ...action,
      config: {
        ...action.config,
        [key]: value
      }
    });
  };

  const getFormatName = () => {
    switch (action.type) {
      case 'html_operation': return 'HTML';
      case 'markdown_operation': return 'Markdown';
      case 'xml_operation': return 'XML';
      case 'json_operation': return 'JSON';
      case 'binary_operation': return 'Binary';
      default: return 'Format';
    }
  };

  return (
    <>
      <div className="grid gap-2">
        <Label>Operation Type</Label>
        <Select 
          value={action.config.operationType || 'parse'} 
          onValueChange={(val) => updateConfig('operationType', val)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="parse">Parse (String to Object)</SelectItem>
            <SelectItem value="stringify">Stringify (Object to String)</SelectItem>
            <SelectItem value="transform">Transform</SelectItem>
            <SelectItem value="validate">Validate</SelectItem>
            {action.type === 'html_operation' && <SelectItem value="sanitize">Sanitize</SelectItem>}
            {action.type === 'markdown_operation' && <SelectItem value="to_html">Convert to HTML</SelectItem>}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label>Input Data</Label>
        <InputWithVariables
          value={action.config.inputData || ''}
          onChange={(val) => updateConfig('inputData', val)}
          variables={variables}
          placeholder={`Enter ${getFormatName()} or variable`}
          multiline
        />
      </div>

      <div className="grid gap-2">
        <Label>Output Variable Name</Label>
        <InputWithVariables
          value={action.config.variableName || ''}
          onChange={(val) => updateConfig('variableName', val)}
          variables={variables}
          placeholder="formattedOutput"
        />
      </div>
    </>
  );
}

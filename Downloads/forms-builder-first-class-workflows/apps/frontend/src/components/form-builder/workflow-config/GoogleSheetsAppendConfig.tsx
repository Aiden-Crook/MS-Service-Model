import React, { useState } from 'react';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle, AlertTriangle } from 'lucide-react';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';

export function GoogleSheetsAppendConfig({ action, onChange, variables, integrations, onCreateIntegration }: ActionConfigProps) {
  const [validationResult, setValidationResult] = useState<{ success: boolean; message: string } | null>(null);

  const updateConfig = (key: string, value: any) => {
    onChange({
      ...action,
      config: {
        ...action.config,
        [key]: value
      }
    });
    if (key === 'values') {
        setValidationResult(null);
    }
  };

  const validateJson = (json: string) => {
    if (!json.trim()) {
        setValidationResult(null);
        return;
    }
    try {
        JSON.parse(json);
        setValidationResult({ success: true, message: 'Valid JSON.' });
    } catch (e) {
        setValidationResult({ success: false, message: 'Invalid JSON: ' + (e as Error).message });
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-2">
        <Label>Select Integration</Label>
        <Select 
          value={action.config.integrationId || ''}
          onValueChange={(val) => {
            if (val === '_create_new' && onCreateIntegration) {
              onCreateIntegration('google_sheets');
              return;
            }
            updateConfig('integrationId', val);
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select Google Sheets connection..." />
          </SelectTrigger>
          <SelectContent>
            {integrations?.filter(i => i.type === 'google_sheets').map(i => (
              <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>
            ))}
            <SelectItem value="_create_new" className="text-blue-600 font-medium border-t mt-1 pt-1">
              + Create New Integration
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label>Spreadsheet ID</Label>
        <InputWithVariables
          value={action.config.spreadsheetId || ''}
          onChange={(val) => updateConfig('spreadsheetId', val)}
          variables={variables}
          placeholder="1BxiMVs0XRA5nFMdKvBdBkj..."
        />
      </div>
      <div className="grid gap-2">
        <Label>Sheet Name (Range)</Label>
        <InputWithVariables
          value={action.config.range || ''}
          onChange={(val) => updateConfig('range', val)}
          variables={variables}
          placeholder="Sheet1!A1"
        />
      </div>
      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <Label>Values (JSON Array of Arrays)</Label>
          <Button 
              variant="outline" 
              size="sm" 
              className="h-6 text-[10px] gap-1 px-2"
              onClick={() => validateJson(action.config.values || '')}
          >
              Validate JSON
          </Button>
        </div>
        <InputWithVariables
          value={action.config.values || ''}
          onChange={(val) => updateConfig('values', val)}
          variables={variables}
          placeholder='[ ["{{date}}", "{{name}}", "{{email}}"] ]'
          multiline
          className={`font-mono text-xs ${validationResult ? (validationResult.success ? 'border-green-500' : 'border-red-500') : ''}`}
        />
         {validationResult && (
              <div className={`text-[10px] flex items-center gap-1.5 p-1.5 rounded border ${validationResult.success ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                  {validationResult.success ? <CheckCircle className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                  <span>{validationResult.message}</span>
              </div>
         )}
      </div>
    </div>
  );
}

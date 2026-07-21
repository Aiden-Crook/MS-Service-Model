import React, { useState } from 'react';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Play, CheckCircle, AlertTriangle } from 'lucide-react';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function CustomCodeConfig({ action, onChange, variables }: ActionConfigProps) {
  const [validationResult, setValidationResult] = useState<{ success: boolean; message: string } | null>(null);

  const updateConfig = (key: string, value: any) => {
    onChange({
      ...action,
      config: {
        ...action.config,
        [key]: value
      }
    });
    if (key === 'code') {
        setValidationResult(null);
    }
  };

  const validateCode = (code: string, language: string) => {
    if (!code.trim()) {
        setValidationResult(null);
        return;
    }

    if (language === 'javascript') {
        try {
          // eslint-disable-next-line no-new-func
          new Function('data', 'context', code);
          setValidationResult({ success: true, message: 'Syntax is valid JavaScript.' });
        } catch (e) {
          setValidationResult({ success: false, message: (e as Error).message });
        }
    } else {
        // Simple Python validation (just checks if it's non-empty for now as we can't run python in browser easily)
        setValidationResult({ success: true, message: 'Python code saved. Validation will occur on the server.' });
    }
  };

  const language = action.config.language || 'javascript';

  return (
    <>
      <div className="grid gap-2">
        <Label>Language</Label>
        <Select value={language} onValueChange={(val) => updateConfig('language', val)}>
          <SelectTrigger>
            <SelectValue placeholder="Select language" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="javascript">JavaScript</SelectItem>
            <SelectItem value="python">Python</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label>Output Variable Name</Label>
        <InputWithVariables
          value={action.config.variableName || ''}
          onChange={(val) => updateConfig('variableName', val)}
          variables={variables}
          placeholder="e.g. processedResult"
        />
      </div>

      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <Label>Code</Label>
          <Button 
              variant="outline" 
              size="sm" 
              className="h-7 text-xs gap-1"
              onClick={() => validateCode(action.config.code || '', language)}
          >
              <Play className="h-3 w-3" />
              Validate Syntax
          </Button>
        </div>
        <InputWithVariables
          value={action.config.code || ''}
          onChange={(val) => updateConfig('code', val)}
          variables={variables}
          placeholder={language === 'javascript' ? "return data.value * 2;" : "return data['value'] * 2"}
          multiline
          insertFormat={language === 'javascript' ? "js" : "template"}
          className={`font-mono text-xs h-48 ${validationResult ? (validationResult.success ? 'border-green-500 focus-visible:ring-green-500' : 'border-red-500 focus-visible:ring-red-500') : ''}`}
        />
        
        {validationResult && (
          <div className={`text-xs flex items-center gap-2 p-2 rounded border ${validationResult.success ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
              {validationResult.success ? <CheckCircle className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
              <span>{validationResult.message}</span>
          </div>
        )}

        <div className="text-xs text-gray-500 space-y-1">
          <p>Available objects: <code>data</code> (form data), <code>context</code> (workflow variables).</p>
          {language === 'javascript' && (
            <p className="text-amber-600"><strong>Note:</strong> Use <code>data.variableName</code> to access form data.</p>
          )}
        </div>
      </div>
    </>
  );
}

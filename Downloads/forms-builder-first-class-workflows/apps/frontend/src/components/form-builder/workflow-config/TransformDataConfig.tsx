import React, { useState } from 'react';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Play, CheckCircle, AlertTriangle } from 'lucide-react';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';

export function TransformDataConfig({ action, onChange, variables }: ActionConfigProps) {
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

  const validateJsCode = (code: string) => {
    if (!code.trim()) {
        setValidationResult(null);
        return;
    }

    if (code.includes('{{') || code.includes('}}')) {
         setValidationResult({ 
             success: false, 
             message: "Template syntax '{{...}}' is not supported in JavaScript code. Use 'data.variableName' instead." 
         });
         return;
    }

    try {
      // eslint-disable-next-line no-new-func
      new Function('data', 'context', code);
      setValidationResult({ success: true, message: 'Syntax is valid JavaScript.' });
    } catch (e) {
      setValidationResult({ success: false, message: (e as Error).message });
    }
  };

  return (
    <>
      <div className="grid gap-2">
        <Label>Output Variable Name</Label>
        <InputWithVariables
          value={action.config.variableName || ''}
          onChange={(val) => updateConfig('variableName', val)}
          variables={variables}
          placeholder="e.g. fullName"
        />
      </div>
      <div className="grid gap-2">
        <div className="flex items-center justify-between">
          <Label>Transformation Code (JavaScript)</Label>
          <Button 
              variant="outline" 
              size="sm" 
              className="h-7 text-xs gap-1"
              onClick={() => validateJsCode(action.config.code || '')}
          >
              <Play className="h-3 w-3" />
              Validate Syntax
          </Button>
        </div>
        <InputWithVariables
          value={action.config.code || ''}
          onChange={(val) => updateConfig('code', val)}
          variables={variables}
          placeholder="return data.firstName + ' ' + data.lastName;"
          multiline
          insertFormat="js"
          className={`font-mono text-xs h-32 ${validationResult ? (validationResult.success ? 'border-green-500 focus-visible:ring-green-500' : 'border-red-500 focus-visible:ring-red-500') : ''}`}
        />
        
        {validationResult && (
          <div className={`text-xs flex items-center gap-2 p-2 rounded border ${validationResult.success ? 'bg-green-50 border-green-200 text-green-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
              {validationResult.success ? <CheckCircle className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
              <span>{validationResult.message}</span>
          </div>
        )}

        <div className="text-xs text-gray-500 space-y-1">
          <p>Available objects: <code>data</code> (form data), <code>context</code> (workflow variables).</p>
          <p className="text-amber-600"><strong>Note:</strong> Do not use <code>&#123;&#123;variable&#125;&#125;</code> syntax here. Use JavaScript directly (e.g., <code>data.firstName</code>).</p>
        </div>
      </div>
    </>
  );
}

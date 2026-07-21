import React from 'react';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Plus, Trash2 } from 'lucide-react';
import { ActionConfigProps } from './types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function SwitchConfig({ action, onChange, variables }: ActionConfigProps) {
  const cases = action.config.cases || ['Default'];
  const switchVariable = action.config.variable || '';

  const updateConfig = (key: string, value: any) => {
    onChange({
      ...action,
      config: {
        ...action.config,
        [key]: value
      }
    });
  };

  const addCase = () => {
    updateConfig('cases', [...cases, `Case ${cases.length + 1}`]);
  };

  const updateCase = (index: number, value: string) => {
    const newCases = [...cases];
    newCases[index] = value;
    updateConfig('cases', newCases);
  };

  const removeCase = (index: number) => {
    if (cases.length <= 1) return;
    const newCases = cases.filter((_: any, i: number) => i !== index);
    updateConfig('cases', newCases);
  };

  return (
    <div className="space-y-4">
      <div className="p-3 bg-indigo-50 text-indigo-700 text-xs rounded-md">
        <strong>Switch:</strong> Evaluates a variable and branches the workflow based on its value.
      </div>

      <div className="grid gap-2">
        <Label>Switch Variable</Label>
        <Select
          value={switchVariable}
          onValueChange={(val) => updateConfig('variable', val)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Select variable to switch on..." />
          </SelectTrigger>
          <SelectContent>
            {variables.map(v => (
              <SelectItem key={v.id} value={v.name || v.id}>
                {v.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Branches (Cases)</Label>
          <Button variant="outline" size="sm" onClick={addCase} className="h-7 px-2">
            <Plus className="h-3 w-3 mr-1" /> Add Case
          </Button>
        </div>
        
        <div className="space-y-2">
          {cases.map((caseLabel: string, index: number) => (
            <div key={index} className="flex items-center gap-2">
              <input
                className="flex-1 h-8 rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                value={caseLabel}
                onChange={(e) => updateCase(index, e.target.value)}
                placeholder={`Case ${index + 1}`}
              />
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-gray-400 hover:text-red-500"
                onClick={() => removeCase(index)}
                disabled={cases.length <= 1}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

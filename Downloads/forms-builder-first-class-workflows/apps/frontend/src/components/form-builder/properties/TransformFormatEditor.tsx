import React from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { InputWithVariables } from '../InputWithVariables';

interface TransformFormatEditorProps {
  value: string;
  onChange: (value: string) => void;
  variables?: any[];
}

export function TransformFormatEditor({ value, onChange, variables = [] }: TransformFormatEditorProps) {
  // Parse existing value to determine mode
  const getMode = (val: string): 'text' | 'date' | 'custom' => {
    if (!val) return 'text';
    if (['uppercase', 'lowercase', 'capitalize', 'trim'].includes(val)) return 'text';
    if (val.includes('DD') || val.includes('MM') || val.includes('YYYY') || val.includes('MMM')) return 'date';
    return 'custom';
  };

  const mode = getMode(value);

  const handleModeChange = (newMode: 'text' | 'date' | 'custom') => {
    if (newMode === 'text') onChange('uppercase');
    else if (newMode === 'date') onChange('DD/MM/YYYY');
    else onChange('');
  };

  return (
    <div className="space-y-3 p-3 bg-gray-50 rounded-md border border-gray-100">
      <div>
        <Label className="text-xs font-medium mb-1.5 block text-gray-700">Transform Function</Label>
        <Select value={mode} onValueChange={(v: any) => handleModeChange(v)}>
          <SelectTrigger className="h-8 bg-white">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="text">Text Transformation</SelectItem>
            <SelectItem value="date">Date Formatting</SelectItem>
            <SelectItem value="custom">Custom Expression</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {mode === 'text' && (
        <div>
           <Label className="text-xs font-medium mb-1.5 block text-gray-700">Operation</Label>
           <Select value={value} onValueChange={onChange}>
            <SelectTrigger className="h-8 bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="uppercase">Uppercase (ABC)</SelectItem>
              <SelectItem value="lowercase">Lowercase (abc)</SelectItem>
              <SelectItem value="capitalize">Capitalize (Abc)</SelectItem>
              <SelectItem value="trim">Trim Whitespace</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {mode === 'date' && (
        <div>
          <Label className="text-xs font-medium mb-1.5 block text-gray-700">Date Pattern</Label>
          <div className="space-y-2">
            <Select value={value} onValueChange={onChange}>
              <SelectTrigger className="h-8 bg-white">
                <SelectValue placeholder="Select pattern" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="DD/MM/YYYY">DD/MM/YYYY (31/01/2024)</SelectItem>
                <SelectItem value="MM/DD/YYYY">MM/DD/YYYY (01/31/2024)</SelectItem>
                <SelectItem value="YYYY-MM-DD">YYYY-MM-DD (2024-01-31)</SelectItem>
                <SelectItem value="D MMM YYYY">D MMM YYYY (31 Jan 2024)</SelectItem>
              </SelectContent>
            </Select>
            <div className="relative">
                <Input 
                value={value} 
                onChange={(e) => onChange(e.target.value)} 
                placeholder="Custom date format..."
                className="h-8 text-xs font-mono bg-white"
                />
                <span className="absolute right-2 top-2 text-[10px] text-gray-400">Preview</span>
            </div>
          </div>
        </div>
      )}

      {mode === 'custom' && (
        <div>
          <Label className="text-xs font-medium mb-1.5 block text-gray-700">Expression</Label>
          <InputWithVariables 
            value={value} 
            onChange={onChange}
            variables={variables}
            placeholder="e.g. format(value, '0.00')"
            className="font-mono text-xs bg-white"
          />
          <p className="text-[10px] text-gray-500 mt-1">
            Enter a custom format string or transformation expression.
          </p>
        </div>
      )}
    </div>
  );
}

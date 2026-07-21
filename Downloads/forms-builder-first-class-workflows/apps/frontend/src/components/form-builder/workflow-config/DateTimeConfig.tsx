import React from 'react';
import { Label } from '@/components/ui/label';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function DateTimeConfig({ action, onChange, variables }: ActionConfigProps) {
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
    <>
      <div className="grid gap-2">
        <Label>Operation</Label>
        <Select 
          value={action.config.operation || 'format'} 
          onValueChange={(val) => updateConfig('operation', val)}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="format">Format Date</SelectItem>
            <SelectItem value="add">Add Time</SelectItem>
            <SelectItem value="subtract">Subtract Time</SelectItem>
            <SelectItem value="diff">Difference Between Dates</SelectItem>
            <SelectItem value="start_of">Start of (Day/Month/Year)</SelectItem>
            <SelectItem value="end_of">End of (Day/Month/Year)</SelectItem>
            <SelectItem value="parse">Parse String to Date</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-2">
        <Label>Input Date</Label>
        <InputWithVariables
          value={action.config.inputDate || ''}
          onChange={(val) => updateConfig('inputDate', val)}
          variables={variables}
          placeholder="e.g. {{now}} or 2024-01-01"
        />
      </div>

      {(action.config.operation === 'add' || action.config.operation === 'subtract') && (
        <div className="flex gap-2">
          <div className="grid gap-2 flex-1">
            <Label>Amount</Label>
            <InputWithVariables
              value={action.config.amount || ''}
              onChange={(val) => updateConfig('amount', val)}
              variables={variables}
              placeholder="5"
            />
          </div>
          <div className="grid gap-2 flex-1">
            <Label>Unit</Label>
            <Select 
              value={action.config.unit || 'days'} 
              onValueChange={(val) => updateConfig('unit', val)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="minutes">Minutes</SelectItem>
                <SelectItem value="hours">Hours</SelectItem>
                <SelectItem value="days">Days</SelectItem>
                <SelectItem value="weeks">Weeks</SelectItem>
                <SelectItem value="months">Months</SelectItem>
                <SelectItem value="years">Years</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {action.config.operation === 'format' && (
        <div className="grid gap-2">
          <Label>Format Pattern</Label>
          <InputWithVariables
            value={action.config.formatPattern || ''}
            onChange={(val) => updateConfig('formatPattern', val)}
            variables={variables}
            placeholder="YYYY-MM-DD HH:mm:ss"
          />
        </div>
      )}

      {action.config.operation === 'diff' && (
        <div className="grid gap-2">
          <Label>Second Date</Label>
          <InputWithVariables
            value={action.config.secondDate || ''}
            onChange={(val) => updateConfig('secondDate', val)}
            variables={variables}
            placeholder="{{otherDate}}"
          />
        </div>
      )}

      <div className="grid gap-2">
        <Label>Output Variable Name</Label>
        <InputWithVariables
          value={action.config.variableName || ''}
          onChange={(val) => updateConfig('variableName', val)}
          variables={variables}
          placeholder="resultDate"
        />
      </div>
    </>
  );
}

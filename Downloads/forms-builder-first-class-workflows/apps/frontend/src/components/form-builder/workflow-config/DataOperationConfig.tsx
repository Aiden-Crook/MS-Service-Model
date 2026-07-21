import React from 'react';
import { Label } from '@/components/ui/label';
import { InputWithVariables } from '../InputWithVariables';
import { ActionConfigProps } from './types';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function DataOperationConfig({ action, onChange, variables }: ActionConfigProps) {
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
        <Label>Input Data (Array)</Label>
        <InputWithVariables
          value={action.config.inputData || ''}
          onChange={(val) => updateConfig('inputData', val)}
          variables={variables}
          placeholder="{{items}}"
        />
      </div>

      {action.type === 'filter' && (
        <div className="grid gap-2">
          <Label>Filter Condition</Label>
          <InputWithVariables
            value={action.config.condition || ''}
            onChange={(val) => updateConfig('condition', val)}
            variables={variables}
            placeholder="item.price > 100"
          />
        </div>
      )}

      {action.type === 'limit' && (
        <div className="grid gap-2">
          <Label>Limit Count</Label>
          <InputWithVariables
            value={action.config.limit || ''}
            onChange={(val) => updateConfig('limit', val)}
            variables={variables}
            placeholder="10"
          />
        </div>
      )}

      {action.type === 'sort' && (
        <>
          <div className="grid gap-2">
            <Label>Sort By Field</Label>
            <InputWithVariables
              value={action.config.sortBy || ''}
              onChange={(val) => updateConfig('sortBy', val)}
              variables={variables}
              placeholder="id"
            />
          </div>
          <div className="grid gap-2">
            <Label>Order</Label>
            <Select 
              value={action.config.order || 'asc'} 
              onValueChange={(val) => updateConfig('order', val)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="asc">Ascending</SelectItem>
                <SelectItem value="desc">Descending</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </>
      )}

      {action.type === 'remove_duplicates' && (
        <div className="grid gap-2">
          <Label>Unique By Field</Label>
          <InputWithVariables
            value={action.config.uniqueBy || ''}
            onChange={(val) => updateConfig('uniqueBy', val)}
            variables={variables}
            placeholder="email"
          />
        </div>
      )}

      {action.type === 'aggregate' && (
        <>
          <div className="grid gap-2">
            <Label>Operation</Label>
            <Select 
              value={action.config.operation || 'sum'} 
              onValueChange={(val) => updateConfig('operation', val)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sum">Sum</SelectItem>
                <SelectItem value="average">Average</SelectItem>
                <SelectItem value="min">Min</SelectItem>
                <SelectItem value="max">Max</SelectItem>
                <SelectItem value="count">Count</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label>Field to Aggregate</Label>
            <InputWithVariables
              value={action.config.aggregateField || ''}
              onChange={(val) => updateConfig('aggregateField', val)}
              variables={variables}
              placeholder="amount"
            />
          </div>
        </>
      )}

      <div className="grid gap-2">
        <Label>Output Variable Name</Label>
        <InputWithVariables
          value={action.config.variableName || ''}
          onChange={(val) => updateConfig('variableName', val)}
          variables={variables}
          placeholder="processedData"
        />
      </div>
    </>
  );
}

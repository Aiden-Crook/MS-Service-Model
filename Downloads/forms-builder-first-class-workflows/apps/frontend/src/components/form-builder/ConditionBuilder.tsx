'use client';

import React, { useState } from 'react';
import { GitBranch, Plus, X, Variable } from 'lucide-react';
import { FormCondition, ConditionRule, FormField } from '@/types/form-builder';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { 
  Select, 
  SelectContent, 
  SelectGroup, 
  SelectItem, 
  SelectLabel, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { useI18n } from '@/lib/i18n-context';
import { InputWithVariables } from './InputWithVariables';

export function ConditionBuilder({
  conditions = [],
  onChange,
  fields,
  variables = [],
  title,
  emptyLabel,
  className
}: {
  conditions?: FormCondition[];
  onChange: (conditions: FormCondition[]) => void;
  fields: FormField[];
  variables?: any[];
  title?: string;
  emptyLabel?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const displayTitle = title || t('conditions');
  const displayEmptyLabel = emptyLabel || t('add_logic_conditions');

  const addGroup = () => {
    const newGroup: FormCondition = {
      id: `condition-${Date.now()}`,
      type: 'show',
      operator: 'and',
      rules: [{
        field: fields[0]?.id || '',
        operator: 'equals',
        value: ''
      }]
    };
    onChange([...conditions, newGroup]);
  };

  const updateGroup = (index: number, updates: Partial<FormCondition>) => {
    const newConditions = [...conditions];
    newConditions[index] = { ...newConditions[index], ...updates };
    onChange(newConditions);
  };

  const removeGroup = (index: number) => {
    const newConditions = [...conditions];
    newConditions.splice(index, 1);
    onChange(newConditions);
  };

  const addRule = (groupIndex: number) => {
    const newRule: ConditionRule = {
      field: fields[0]?.id || '',
      operator: 'equals',
      value: '',
      valueType: 'value'
    };
    const group = conditions[groupIndex];
    updateGroup(groupIndex, { rules: [...(group.rules || []), newRule] });
  };

  const updateRule = (groupIndex: number, ruleIndex: number, updates: Partial<ConditionRule>) => {
    const group = conditions[groupIndex];
    const newRules = [...(group.rules || [])];
    newRules[ruleIndex] = { ...newRules[ruleIndex], ...updates };
    updateGroup(groupIndex, { rules: newRules });
  };

  const removeRule = (groupIndex: number, ruleIndex: number) => {
    const group = conditions[groupIndex];
    const newRules = [...(group.rules || [])];
    newRules.splice(ruleIndex, 1);
    updateGroup(groupIndex, { rules: newRules });
  };

  if (conditions.length === 0) {
    return (
      <Button
        variant="ghost"
        onClick={addGroup}
        className="flex items-center text-sm text-blue-600 hover:text-blue-700 mt-2 font-medium hover:bg-blue-50 p-0 h-auto"
      >
        <GitBranch className="h-4 w-4 mr-2" />
        {displayEmptyLabel}
      </Button>
    );
  }

  return (
    <div className="space-y-3 mt-4 border-t border-gray-100 pt-4">
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
          <GitBranch className="h-3.5 w-3.5" />
          {displayTitle}
        </div>
      </div>
      
      {conditions.map((group, groupIndex) => (
        <div key={group.id} className="bg-gray-50 p-3 rounded-lg border border-gray-200">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2">
              <span className="text-sm font-medium text-gray-700">{t('condition_group')} {groupIndex + 1}</span>
              <Select
                value={group.operator}
                onValueChange={(val) => updateGroup(groupIndex, { operator: val as 'and' | 'or' })}
              >
                <SelectTrigger className="w-[180px] h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value="and">{t('match_all_rules')}</SelectItem>
                  <SelectItem value="or">{t('match_any_rule')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button 
              variant="ghost"
              size="icon"
              onClick={() => removeGroup(groupIndex)} 
              className="h-8 w-8 text-gray-400 hover:text-red-500 hover:bg-red-50"
              title={t('remove_condition_group')}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="space-y-2 pl-2 border-l-2 border-gray-200">
            {(group.rules || []).map((rule, ruleIndex) => (
              <div key={ruleIndex} className="bg-white p-3 rounded border border-gray-200 mb-2 shadow-sm">
                <div className="flex flex-col gap-2 mb-2">
                  <div className="flex gap-2 w-full">
                    <Select
                      value={rule.field}
                      onValueChange={(val) => updateRule(groupIndex, ruleIndex, { field: val })}
                    >
                      <SelectTrigger className="flex-1 h-9 text-sm [&>span]:block [&>span]:truncate [&>span]:hover:overflow-x-auto">
                        <SelectValue placeholder={t('select_field')} />
                      </SelectTrigger>
                      <SelectContent position="popper" className="w-[250px] max-h-80 overflow-y-auto">
                        <SelectGroup>
                          <SelectLabel>{t('form_fields')}</SelectLabel>
                          {fields.map(f => (
                            <SelectItem key={f.id} value={f.id} title={f.label || f.name} className="truncate block">
                              <span className="font-mono text-xs text-gray-500 mr-2">[{f.name}]</span>
                              {f.label || f.name}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                        {variables && variables.length > 0 && (
                          <SelectGroup>
                            <SelectLabel>{t('workflow_variables')}</SelectLabel>
                            {variables.map((v: any) => (
                              <SelectItem key={v.id || v.name || `var-${Math.random()}`} value={`variables.${v.name}`}>
                                {v.name}
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        )}
                      </SelectContent>
                    </Select>

                    <Button 
                      variant="ghost"
                      size="icon"
                      onClick={() => removeRule(groupIndex, ruleIndex)} 
                      className="h-9 w-9 text-gray-400 hover:text-red-500 hover:bg-red-50 flex-shrink-0"
                      title={t('remove_rule')}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>

                  <Select
                    value={rule.operator}
                    onValueChange={(val) => updateRule(groupIndex, ruleIndex, { operator: val as any })}
                  >
                    <SelectTrigger className="w-full h-9 text-sm">
                      <SelectValue placeholder={t('operator')} />
                    </SelectTrigger>
                    <SelectContent position="popper" className="max-h-80 overflow-y-auto">
                      <SelectItem value="equals">{t('equals')}</SelectItem>
                      <SelectItem value="not_equals">{t('not_equals')}</SelectItem>
                      <SelectItem value="contains">{t('contains')}</SelectItem>
                      <SelectItem value="not_contains">{t('not_contains')}</SelectItem>
                      <SelectItem value="starts_with">{t('starts_with')}</SelectItem>
                      <SelectItem value="ends_with">{t('ends_with')}</SelectItem>
                      <SelectItem value="greater_than">{t('greater_than')}</SelectItem>
                      <SelectItem value="less_than">{t('less_than')}</SelectItem>
                      <SelectItem value="greater_equal">{t('greater_equal')}</SelectItem>
                      <SelectItem value="less_equal">{t('less_equal')}</SelectItem>
                      <SelectItem value="is_empty">{t('is_empty')}</SelectItem>
                      <SelectItem value="is_not_empty">{t('is_not_empty')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                {!['is_empty', 'is_not_empty'].includes(rule.operator) && (
                  <div className="flex flex-col gap-2 mt-2">
                    <Select
                      value={rule.valueType || 'value'}
                      onValueChange={(val) => updateRule(groupIndex, ruleIndex, { valueType: val as any, value: '' })}
                    >
                      <SelectTrigger className="w-full h-9 text-sm bg-gray-50">
                        <SelectValue placeholder={t('value_type') || "Type"} />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectItem value="value">{t('value') || 'Value'}</SelectItem>
                        <SelectItem value="field">{t('field') || 'Field'}</SelectItem>
                        <SelectItem value="variable">{t('variable') || 'Variable'}</SelectItem>
                        <SelectItem value="expression">{t('expression') || 'Expression'}</SelectItem>
                      </SelectContent>
                    </Select>

                    {(() => {
                      // Handle different value types
                      if (rule.valueType === 'field') {
                        return (
                          <Select
                            value={rule.value}
                            onValueChange={(val) => updateRule(groupIndex, ruleIndex, { value: val })}
                          >
                            <SelectTrigger className="w-full h-9 text-sm [&>span]:block [&>span]:truncate [&>span]:hover:overflow-x-auto">
                              <SelectValue placeholder={t('select_field')} />
                            </SelectTrigger>
                            <SelectContent position="popper" className="w-[250px] max-h-80 overflow-y-auto">
                              {fields.map(f => (
                                <SelectItem key={f.id} value={f.id} title={f.label || f.name} className="truncate block">
                                  <span className="font-mono text-xs text-gray-500 mr-2">[{f.name}]</span>
                                  {f.label || f.name}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        );
                      }

                      if (rule.valueType === 'variable') {
                        return (
                          <Select
                            value={rule.value}
                            onValueChange={(val) => updateRule(groupIndex, ruleIndex, { value: val })}
                          >
                            <SelectTrigger className="w-full h-9 text-sm">
                              <SelectValue placeholder={t('select_variable')} />
                            </SelectTrigger>
                            <SelectContent position="popper" className="max-h-80 overflow-y-auto">
                              {variables && variables.map((v: any) => (
                                <SelectItem key={v.id || v.name} value={v.name}>{v.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        );
                      }

                      const selectedField = fields.find(f => f.id === rule.field);
                      const isChoiceField = selectedField && ['select', 'radio', 'multiselect', 'checkbox'].includes(selectedField.type);
                      
                      if (rule.valueType === 'value' && isChoiceField && selectedField?.properties?.options && selectedField.properties.options.length > 0) {
                        return (
                          <Select
                            value={rule.value}
                            onValueChange={(val) => updateRule(groupIndex, ruleIndex, { value: val })}
                          >
                            <SelectTrigger className="w-full h-9 text-sm">
                              <SelectValue placeholder={t('select_option')} />
                            </SelectTrigger>
                            <SelectContent position="popper" className="max-h-80 overflow-y-auto">
                              {selectedField.properties.options.map((opt: any) => (
                                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        );
                      }
                      
                      return (
                        <div className="w-full min-w-0">
                          <InputWithVariables
                            value={rule.value}
                            onChange={(val) => updateRule(groupIndex, ruleIndex, { value: val })}
                            variables={variables || []}
                            placeholder={rule.valueType === 'expression' ? "e.g. CONCAT(field1, field2)" : t('value')}
                            className="w-full"
                          />
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
            ))}
            <Button
              variant="ghost"
              onClick={() => addRule(groupIndex)}
              className="flex items-center text-xs text-blue-600 hover:text-blue-700 mt-2 font-medium hover:bg-blue-50 p-2 h-auto"
            >
              <Plus className="h-3 w-3 mr-1" />
              Add Rule
            </Button>
          </div>
        </div>
      ))}
      <Button
        variant="ghost"
        onClick={addGroup}
        className="flex items-center text-sm text-blue-600 hover:text-blue-700 mt-2 font-medium hover:bg-blue-50 p-2 h-auto"
      >
        <Plus className="h-4 w-4 mr-1" />
        Add Another Condition Group
      </Button>
    </div>
  );
}

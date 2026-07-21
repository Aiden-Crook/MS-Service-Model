import React from 'react';
import { useI18n } from '@/lib/i18n-context';
import { useFragments } from '@/lib/fragment-context';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Plus, Trash2 } from 'lucide-react';
import { FieldConfigComponentProps } from '@/lib/field-registry-system';

export function FragmentConfiguration({ field, onUpdate }: FieldConfigComponentProps) {
  const { t } = useI18n();
  const { availableFragments } = useFragments();

  const selectedFragmentId = field.properties?.fragment?.fragmentId;
  const selectedFragment = availableFragments.find(f => f.id === selectedFragmentId);

  const updateFragment = (updates: any) => {
    onUpdate({
      properties: {
        ...field.properties,
        fragment: {
          ...(field.properties?.fragment || {}),
          ...updates
        }
      }
    });
  };

  const addVariableMapping = () => {
    const currentMapping = field.properties?.fragment?.variableMapping || [];
    updateFragment({
      variableMapping: [...currentMapping, { name: '', value: '' }]
    });
  };

  const updateVariableMapping = (index: number, key: 'name' | 'value', value: string) => {
    const currentMapping = [...(field.properties?.fragment?.variableMapping || [])];
    if (currentMapping[index]) {
      currentMapping[index] = { ...currentMapping[index], [key]: value };
      updateFragment({ variableMapping: currentMapping });
    }
  };

  const removeVariableMapping = (index: number) => {
    const currentMapping = (field.properties?.fragment?.variableMapping || []).filter((_: any, i: number) => i !== index);
    updateFragment({ variableMapping: currentMapping });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>{t('select_fragment') || 'Select Fragment'}</Label>
        <select
          className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          value={selectedFragmentId || ''}
          onChange={(e) => {
            const fragmentId = e.target.value;
            const fragment = availableFragments.find(f => f.id === fragmentId);
            updateFragment({
              fragmentId,
              fragmentName: fragment?.name || ''
            });
          }}
        >
          <option value="">{t('choose_fragment') || 'Choose a fragment...'}</option>
          {availableFragments.map(fragment => (
            <option key={fragment.id} value={fragment.id}>
              {fragment.name}
            </option>
          ))}
        </select>
        <p className="text-xs text-gray-500">
          {t('select_fragment_embed') || 'Select a fragment to embed in this form.'}
        </p>
      </div>

      {selectedFragmentId && (
        <div className="space-y-3 pt-2 border-t">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-medium">{t('variable_mapping') || 'Variable Mapping'}</Label>
            <Button 
              type="button" 
              variant="outline" 
              size="sm" 
              onClick={addVariableMapping}
              className="h-7 px-2"
            >
              <Plus className="h-3 w-3 mr-1" />
              {t('add') || 'Add'}
            </Button>
          </div>
          
          <div className="space-y-2">
            {(field.properties?.fragment?.variableMapping || []).map((mapping: any, index: number) => (
              <div key={index} className="flex items-center gap-2">
                <Input
                  value={mapping.name}
                  onChange={(e) => updateVariableMapping(index, 'name', e.target.value)}
                  placeholder={t('fragment_variable') || 'Fragment Variable'}
                  className="flex-1 h-8 text-sm"
                />
                <span className="text-gray-400">=</span>
                <Input
                  value={mapping.value}
                  onChange={(e) => updateVariableMapping(index, 'value', e.target.value)}
                  placeholder={t('form_value') || 'Value / Field ID'}
                  className="flex-1 h-8 text-sm"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeVariableMapping(index)}
                  className="h-8 w-8 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            
            {(field.properties?.fragment?.variableMapping || []).length === 0 && (
              <p className="text-xs text-gray-400 italic">
                {t('no_variables_mapped') || 'No variables mapped.'}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

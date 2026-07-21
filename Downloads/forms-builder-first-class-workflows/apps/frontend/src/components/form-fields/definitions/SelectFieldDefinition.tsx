import React from 'react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { SelectField } from '@/components/form-fields/inputs/SelectField';
import { ChoiceFieldOptions } from '@/components/form-builder/properties/ChoiceFieldOptions';
import { List } from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { DataSourceBinding } from '@/components/form-builder/properties/DataSourceBinding';

export const SelectFieldDefinition: FieldDefinition = {
  type: 'select',
  label: 'Select',
  category: 'choice',
  icon: List,
  component: SelectField,
  defaultProperties: {
    placeholder: 'Select an option',
    width: '100%',
    options: [
      { label: 'Option 1', value: 'option-1' },
      { label: 'Option 2', value: 'option-2' },
      { label: 'Option 3', value: 'option-3' }
    ]
  },
  configComponent: ({ field, onUpdate, variables }) => {
    const { t } = useI18n();
    
    return (
      <div className="space-y-6">
        {/* Placeholder */}
        <div className="space-y-2">
          <Label>{t('placeholder') || 'Placeholder'}</Label>
          <Input 
            value={field.placeholder || ''} 
            onChange={(e) => onUpdate({ placeholder: e.target.value })}
            placeholder={t('placeholder_text') || 'Select...'}
          />
        </div>

        {/* Multi-select Toggle */}
        <div className="flex items-center justify-between p-3 border rounded-lg bg-gray-50">
          <div className="space-y-0.5">
            <Label className="text-base">{t('multi_select') || 'Multi-Select'}</Label>
            <p className="text-xs text-muted-foreground">
              {t('multi_select_desc') || 'Allow selecting multiple options'}
            </p>
          </div>
          <Switch
            checked={field.type === 'multiselect'}
            onCheckedChange={(checked) => {
              onUpdate({ type: checked ? 'multiselect' : 'select' });
            }}
          />
        </div>

        {/* Options Management */}
        <div className="space-y-2">
          <Label>{t('options') || 'Options'}</Label>
          <Tabs 
            value={field.properties?.sourceType || 'manual'} 
            onValueChange={(val) => onUpdate({ properties: { ...field.properties, sourceType: val as any } })}
          >
            <TabsList className="w-full">
              <TabsTrigger value="manual" className="flex-1">{t('manual') || 'Manual'}</TabsTrigger>
              <TabsTrigger value="datasource" className="flex-1">{t('data_source') || 'Data Source'}</TabsTrigger>
            </TabsList>
            <TabsContent value="manual" className="pt-4">
              <ChoiceFieldOptions field={field} onUpdate={onUpdate} />
            </TabsContent>
            <TabsContent value="datasource" className="pt-4">
              <DataSourceBinding 
                config={field.properties?.dataSource} 
                onChange={(config) => onUpdate({ properties: { ...field.properties, dataSource: config } })}
                showMapping={true}
                variables={variables}
              />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    );
  },
  validationComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();

    if (field.type !== 'multiselect') {
        return null;
    }
    
    return (
        <div className="space-y-4">
            <div className="space-y-2">
                <Label>{t('max_selection') || 'Max Selection'}</Label>
                <Input 
                    type="number"
                    min={0}
                    value={field.validation?.maxSelection || ''}
                    onChange={(e) => onUpdate({ 
                        validation: { 
                            ...field.validation, 
                            maxSelection: e.target.value ? parseInt(e.target.value) : undefined 
                        } 
                    })}
                    placeholder={t('unlimited') || 'Unlimited'}
                />
                <p className="text-xs text-muted-foreground">
                  {t('max_selection_help') || 'Limit the number of options that can be selected (0 for unlimited)'}
                </p>
            </div>
        </div>
    );
  }
};

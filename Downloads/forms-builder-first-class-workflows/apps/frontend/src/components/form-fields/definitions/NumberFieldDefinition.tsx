import React from 'react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { NumberField } from '@/components/form-fields/inputs/NumberField';
import { Hash } from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';

export const NumberFieldDefinition: FieldDefinition = {
  type: 'number',
  label: 'Number',
  category: 'basic',
  icon: Hash,
  component: NumberField,
  defaultProperties: {
    placeholder: '0',
    format: 'number'
  },
  configComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    const format = field.properties?.format || 'number';

    const handleFormatChange = (newFormat: 'number' | 'currency' | 'percentage') => {
      let defaultPlaceholder = '0';
      let defaultPrefix = '';
      let defaultSuffix = '';

      if (newFormat === 'currency') {
        defaultPlaceholder = '0.00';
        defaultPrefix = '$';
      } else if (newFormat === 'percentage') {
        defaultPlaceholder = '0';
        defaultSuffix = '%';
      }

      const currentPlaceholder = field.placeholder || '';
      const isDefaultPlaceholder = !currentPlaceholder || currentPlaceholder === '0' || currentPlaceholder === '0.00';

      const updates: any = {
        properties: {
          ...field.properties,
          format: newFormat,
          prefix: defaultPrefix,
          suffix: defaultSuffix,
        },
      };

      if (isDefaultPlaceholder) {
        updates.placeholder = defaultPlaceholder;
        updates.watermark = defaultPlaceholder;
        updates.properties.placeholder = defaultPlaceholder;
      }

      onUpdate(updates);
    };

    return (
      <div className="space-y-4">
        <div className="space-y-2">
          <Label>{t('format') || 'Format'}</Label>
          <select
            value={format}
            onChange={(e) => handleFormatChange(e.target.value as any)}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="number">{t('number') || 'Number'}</option>
            <option value="currency">{t('currency') || 'Currency'}</option>
            <option value="percentage">{t('percentage') || 'Percentage'}</option>
          </select>
        </div>

        <div className="space-y-2">
           <Label>{t('placeholder') || 'Placeholder'}</Label>
           <Input 
             value={field.placeholder || ''}
             onChange={(e) => onUpdate({ 
               placeholder: e.target.value,
               watermark: e.target.value,
               properties: { ...field.properties, placeholder: e.target.value }
             })}
           />
        </div>

        <div className="space-y-2">
          <Label>{t('step_value') || 'Step'}</Label>
          <Input 
            type="number"
            step="any"
            value={field.properties?.step || ''}
            onChange={(e) => onUpdate({ 
              properties: { ...field.properties, step: e.target.value ? parseFloat(e.target.value) : undefined } 
            })}
          />
        </div>
        
        {format === 'currency' && (
            <div className="space-y-2">
                <Label>{t('currency_prefix') || 'Currency Prefix'}</Label>
                <Input 
                    value={field.properties?.prefix || '$'}
                    onChange={(e) => onUpdate({ 
                        properties: { ...field.properties, prefix: e.target.value } 
                    })}
                />
            </div>
        )}
        
        {format === 'percentage' && (
            <div className="space-y-2">
                <Label>{t('percentage_suffix') || 'Percentage Suffix'}</Label>
                <Input 
                    value={field.properties?.suffix || '%'}
                    onChange={(e) => onUpdate({ 
                        properties: { ...field.properties, suffix: e.target.value } 
                    })}
                />
            </div>
        )}
      </div>
    );
  },
  validationComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>{t('min_value') || 'Min Value'}</Label>
            <Input 
              type="number"
              value={field.validation?.minValue || ''}
              onChange={(e) => onUpdate({ 
                validation: { ...field.validation, minValue: e.target.value ? parseFloat(e.target.value) : undefined } 
              })}
            />
          </div>
          <div className="space-y-2">
            <Label>{t('max_value') || 'Max Value'}</Label>
            <Input 
              type="number"
              value={field.validation?.maxValue || ''}
              onChange={(e) => onUpdate({ 
                validation: { ...field.validation, maxValue: e.target.value ? parseFloat(e.target.value) : undefined } 
              })}
            />
          </div>
        </div>
      </div>
    );
  }
};

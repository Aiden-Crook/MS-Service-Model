import React from 'react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { ChoiceField } from '@/components/form-fields/inputs/ChoiceField';
import { ChoiceFieldOptions } from '@/components/form-builder/properties/ChoiceFieldOptions';
import { CheckSquare } from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';

export const CheckboxFieldDefinition: FieldDefinition = {
  type: 'checkbox',
  label: 'Checkbox Group',
  category: 'choice',
  icon: CheckSquare,
  component: ChoiceField,
  defaultProperties: {
    options: [
      { label: 'Option 1', value: 'option-1' },
      { label: 'Option 2', value: 'option-2' }
    ],
    layout: 'vertical',
    allowMultiple: true
  },
  configComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <ChoiceFieldOptions field={field} onUpdate={onUpdate} />
        </div>
      </div>
    );
  },
  validationComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    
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

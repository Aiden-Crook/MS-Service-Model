import React from 'react';
import { Sliders } from 'lucide-react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { SliderField } from '../inputs/SliderField';
import { useI18n } from '@/lib/i18n-context';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export const SliderFieldDefinition: FieldDefinition = {
  type: 'slider',
  label: 'Slider',
  category: 'advanced',
  icon: Sliders,
  component: SliderField,
  defaultProperties: {
    min: 0,
    max: 100,
    step: 1
  },
  configComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    return (
      <div className="space-y-4">
         <div className="space-y-2">
            <Label>{t('step_value') || 'Step'}</Label>
            <Input 
                type="number"
                value={field.properties?.step || 1}
                onChange={(e) => onUpdate({ properties: { ...field.properties, step: Number(e.target.value) } })}
            />
         </div>
      </div>
    );
  },
  validationComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    return (
      <div className="space-y-4">
         <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
                <Label>{t('min_value') || 'Min'}</Label>
                <Input 
                    type="number"
                    value={field.properties?.min || 0}
                    onChange={(e) => onUpdate({ properties: { ...field.properties, min: Number(e.target.value) } })}
                />
            </div>
            <div className="space-y-2">
                <Label>{t('max_value') || 'Max'}</Label>
                <Input 
                    type="number"
                    value={field.properties?.max || 100}
                    onChange={(e) => onUpdate({ properties: { ...field.properties, max: Number(e.target.value) } })}
                />
            </div>
         </div>
      </div>
    );
  }
};

import React from 'react';
import { Space } from 'lucide-react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { SpacerField } from '../inputs/SpacerField';
import { useI18n } from '@/lib/i18n-context';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export const SpacerFieldDefinition: FieldDefinition = {
  type: 'spacer',
  label: 'Spacer',
  category: 'layout',
  icon: Space,
  component: SpacerField,
  defaultProperties: {
    height: 32
  },
  configComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    return (
      <div className="space-y-4">
         <div className="space-y-2">
            <Label>{t('height') || 'Height (px)'}</Label>
            <Input 
                type="number"
                value={field.properties?.height || 32}
                onChange={(e) => onUpdate({ properties: { ...field.properties, height: Number(e.target.value) } })}
                min={0}
            />
         </div>
      </div>
    );
  }
};

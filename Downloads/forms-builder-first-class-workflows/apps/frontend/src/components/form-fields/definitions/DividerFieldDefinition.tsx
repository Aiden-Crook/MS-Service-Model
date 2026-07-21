import React from 'react';
import { Minus } from 'lucide-react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { DividerField } from '../inputs/DividerField';
import { useI18n } from '@/lib/i18n-context';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export const DividerFieldDefinition: FieldDefinition = {
  type: 'divider',
  label: 'Divider',
  category: 'layout',
  icon: Minus,
  hidden: true,
  component: DividerField,
  defaultProperties: {
    width: '100%'
  },
  configComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    return (
      <div className="space-y-4">
         <div className="space-y-2">
            <Label>{t('width') || 'Width'}</Label>
            <Input 
                value={field.properties?.width || '100%'}
                onChange={(e) => onUpdate({ properties: { ...field.properties, width: e.target.value } })}
                placeholder="100% or 400px"
            />
         </div>
      </div>
    );
  }
};

import React from 'react';
import { EyeOff } from 'lucide-react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { HiddenField } from '../inputs/HiddenField';
import { useI18n } from '@/lib/i18n-context';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export const HiddenFieldDefinition: FieldDefinition = {
  type: 'hidden',
  label: 'Hidden Field',
  category: 'advanced',
  icon: EyeOff,
  component: HiddenField,
  defaultProperties: {},
  configComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    return (
      <div className="space-y-4">
         <div className="space-y-2">
            <Label>{t('default_value') || 'Default Value'}</Label>
            <Input 
                value={field.defaultValue || ''}
                onChange={(e) => onUpdate({ defaultValue: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">This value will be submitted but not shown to the user.</p>
         </div>
      </div>
    );
  }
};

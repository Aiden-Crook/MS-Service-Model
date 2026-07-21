import React from 'react';
import { ToggleLeft } from 'lucide-react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { ChoiceField } from '../inputs/ChoiceField';
import { useI18n } from '@/lib/i18n-context';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

export const SwitchFieldDefinition: FieldDefinition = {
  type: 'switch',
  label: 'Switch',
  category: 'choice',
  icon: ToggleLeft,
  component: ChoiceField,
  defaultProperties: {},
  configComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    return (
      <div className="space-y-4">
         <div className="flex items-center justify-between">
            <Label>Default Checked</Label>
            <Switch 
                checked={field.defaultValue === true}
                onCheckedChange={(checked) => onUpdate({ defaultValue: checked })}
            />
         </div>
      </div>
    );
  }
};

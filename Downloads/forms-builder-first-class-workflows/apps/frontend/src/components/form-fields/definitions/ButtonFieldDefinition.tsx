import React from 'react';
import { MousePointerClick } from 'lucide-react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { ButtonField } from '../inputs/ButtonField';
import { useI18n } from '@/lib/i18n-context';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';

export const ButtonFieldDefinition: FieldDefinition = {
  type: 'button',
  label: 'Action Button',
  category: 'layout',
  icon: MousePointerClick,
  component: ButtonField,
  defaultProperties: {
    variant: 'default',
    size: 'default',
    align: 'left'
  },
  configComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    return (
      <div className="space-y-4">
         <div className="space-y-2">
            <Label>{t('button_variant') || 'Variant'}</Label>
            <Select 
                value={field.properties?.variant || 'default'}
                onValueChange={(val) => onUpdate({ properties: { ...field.properties, variant: val as any } })}
            >
                <SelectTrigger>
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="default">Default</SelectItem>
                    <SelectItem value="secondary">Secondary</SelectItem>
                    <SelectItem value="outline">Outline</SelectItem>
                    <SelectItem value="ghost">Ghost</SelectItem>
                    <SelectItem value="destructive">Destructive</SelectItem>
                </SelectContent>
            </Select>
         </div>
         <div className="space-y-2">
            <Label>{t('alignment') || 'Alignment'}</Label>
            <Select 
                value={field.properties?.align || 'left'}
                onValueChange={(val) => onUpdate({ properties: { ...field.properties, align: val as any } })}
            >
                <SelectTrigger>
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="left">Left</SelectItem>
                    <SelectItem value="center">Center</SelectItem>
                    <SelectItem value="right">Right</SelectItem>
                </SelectContent>
            </Select>
         </div>
      </div>
    );
  }
};

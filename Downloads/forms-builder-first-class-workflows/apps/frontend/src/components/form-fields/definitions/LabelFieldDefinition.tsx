import React from 'react';
import { Type } from 'lucide-react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { LabelField } from '../inputs/LabelField';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { RichTextEditor } from '@/components/ui/rich-text-editor';

export const LabelFieldDefinition: FieldDefinition = {
  type: 'label',
  label: 'Label',
  category: 'layout',
  icon: Type,
  component: LabelField,
  defaultProperties: {
    text: 'Label Text',
    hideLabel: true // Usually the "Field Label" is hidden for a Label Component
  },
  configComponent: ({ field, onUpdate }) => {
    return (
      <div className="space-y-4">
         <div className="space-y-2">
            <Label>Text Content</Label>
            <RichTextEditor 
                value={field.properties?.text || ''}
                onChange={(value) => onUpdate({ properties: { ...field.properties, text: value } })}
                minHeight="100px"
            />
         </div>
         <div className="flex items-center space-x-2">
            <Switch 
                id="show-label-toggle"
                checked={!field.properties?.hideLabel}
                onCheckedChange={(checked) => onUpdate({ properties: { ...field.properties, hideLabel: !checked } })}
            />
            <Label htmlFor="show-label-toggle">Show Label</Label>
         </div>
      </div>
    );
  }
};

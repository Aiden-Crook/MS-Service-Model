import React from 'react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { ChoiceField } from '@/components/form-fields/inputs/ChoiceField';
import { ChoiceFieldOptions } from '@/components/form-builder/properties/ChoiceFieldOptions';
import { CircleDot } from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';

export const RadioFieldDefinition: FieldDefinition = {
  type: 'radio',
  label: 'Radio Group',
  category: 'choice',
  icon: CircleDot,
  component: ChoiceField,
  defaultProperties: {
    options: [
      { label: 'Option 1', value: 'option-1' },
      { label: 'Option 2', value: 'option-2' }
    ],
    layout: 'vertical'
  },
  configComponent: ({ field, onUpdate }) => {
    // ChoiceFieldOptions handles options and layout
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <ChoiceFieldOptions field={field} onUpdate={onUpdate} />
        </div>
      </div>
    );
  }
};

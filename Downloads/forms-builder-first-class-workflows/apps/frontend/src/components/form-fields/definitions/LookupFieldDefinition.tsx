import React from 'react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { LookupField } from '@/components/form-fields/inputs/LookupField';
import { LookupConfiguration } from '@/components/form-builder/properties/LookupConfiguration';
import { Search } from 'lucide-react';

export const LookupFieldDefinition: FieldDefinition = {
  type: 'lookup',
  label: 'Lookup',
  category: 'advanced',
  icon: Search,
  component: LookupField,
  defaultProperties: {
    dataSource: {
      type: 'static',
      displayMode: 'dropdown',
      options: [
        { label: 'Option 1', value: 'option-1' },
        { label: 'Option 2', value: 'option-2' }
      ]
    }
  },
  configComponent: LookupConfiguration
};

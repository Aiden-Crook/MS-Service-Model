import React from 'react';
import { ChevronDown } from 'lucide-react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { DisclosureField } from '@/components/form-fields/inputs/DisclosureField';
import { DisclosureConfiguration } from '@/components/form-builder/properties/DisclosureConfiguration';

export const DisclosureFieldDefinition: FieldDefinition = {
  type: 'disclosure',
  label: 'Disclosure',
  category: 'layout',
  icon: ChevronDown,
  component: DisclosureField,
  configComponent: DisclosureConfiguration,
  defaultProperties: {
    defaultOpen: false,
  }
};

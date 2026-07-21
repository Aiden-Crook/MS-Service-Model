import React from 'react';
import { Type } from 'lucide-react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { RichTextField } from '../inputs/RichTextField';
import { RichTextConfiguration } from '@/components/form-builder/properties/RichTextConfiguration';

export const RichTextFieldDefinition: FieldDefinition = {
  type: 'rich_text',
  label: 'Rich Text',
  category: 'basic',
  icon: Type,
  component: RichTextField,
  configComponent: RichTextConfiguration,
  defaultProperties: {
    showToolbar: true,
    minHeight: '200px'
  }
};

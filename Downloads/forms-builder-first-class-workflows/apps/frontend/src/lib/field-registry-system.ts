import React from 'react';
import { FieldType, FormField } from '@/types/form-builder';
import { FieldComponentProps } from '@/components/form-fields/types';
import { LucideIcon } from 'lucide-react';

export interface FieldConfigComponentProps {
  field: FormField;
  onUpdate: (updates: Partial<FormField>) => void;
  variables?: any[];
}

/**
 * A consolidated definition for a Form Field.
 * This brings together the Type, Component, Default Props, and Configuration Logic.
 */
export interface FieldDefinition<TProps = any> {
  /** The unique type string (e.g., 'text', 'select') */
  type: FieldType;

  /** Display name for the field in the UI */
  label: string;

  /** Category for grouping in the sidebar */
  category: 'basic' | 'choice' | 'advanced' | 'layout' | 'special';

  /** Icon to display */
  icon: LucideIcon;

  /** The React Component to render the field */
  component: React.FC<FieldComponentProps>;

  /** Default properties when the field is first added */
  defaultProperties: TProps;

  /** 
   * Optional: Specific configuration component for the General Tab in Properties Panel.
   */
  configComponent?: React.FC<FieldConfigComponentProps>;

  /**
   * Optional: Specific configuration component for the Validation Tab.
   */
  validationComponent?: React.FC<FieldConfigComponentProps>;

  /**
   * Optional: Whether to hide this field from the drag-and-drop sidebar.
   */
  hidden?: boolean;
}

/**
 * Registry to hold all field definitions.
 */
class FieldRegistry {
  private definitions: Map<string, FieldDefinition> = new Map();

  register(definition: FieldDefinition) {
    this.definitions.set(definition.type, definition);
  }

  get(type: string): FieldDefinition | undefined {
    return this.definitions.get(type);
  }

  getAll(): FieldDefinition[] {
    return Array.from(this.definitions.values());
  }
}

import { TextFieldDefinition } from '@/components/form-fields/definitions/TextFieldDefinition';
import { SelectFieldDefinition } from '@/components/form-fields/definitions/SelectFieldDefinition';
import { RadioFieldDefinition } from '@/components/form-fields/definitions/RadioFieldDefinition';
import { CheckboxFieldDefinition } from '@/components/form-fields/definitions/CheckboxFieldDefinition';
import { NumberFieldDefinition } from '@/components/form-fields/definitions/NumberFieldDefinition';
import { DateFieldDefinition } from '@/components/form-fields/definitions/DateFieldDefinition';
import { AddressFieldDefinition } from '@/components/form-fields/definitions/AddressFieldDefinition';
import { RichTextFieldDefinition } from '@/components/form-fields/definitions/RichTextFieldDefinition';
import { SwitchFieldDefinition } from '@/components/form-fields/definitions/SwitchFieldDefinition';
import { FileFieldDefinition } from '@/components/form-fields/definitions/FileFieldDefinition';
import { SignatureFieldDefinition } from '@/components/form-fields/definitions/SignatureFieldDefinition';
import { SliderFieldDefinition } from '@/components/form-fields/definitions/SliderFieldDefinition';
import { DividerFieldDefinition } from '@/components/form-fields/definitions/DividerFieldDefinition';
import { SpacerFieldDefinition } from '@/components/form-fields/definitions/SpacerFieldDefinition';
import { DisclosureFieldDefinition } from '@/components/form-fields/definitions/DisclosureFieldDefinition';
import { RatingFieldDefinition } from '@/components/form-fields/definitions/RatingFieldDefinition';
import { ButtonFieldDefinition } from '@/components/form-fields/definitions/ButtonFieldDefinition';
import { HiddenFieldDefinition } from '@/components/form-fields/definitions/HiddenFieldDefinition';
import { SectionFieldDefinition } from '@/components/form-fields/definitions/ContainerFieldDefinition';
import { LabelFieldDefinition } from '@/components/form-fields/definitions/LabelFieldDefinition';
import { LookupFieldDefinition } from '@/components/form-fields/definitions/LookupFieldDefinition';
import { DataGridFieldDefinition } from '@/components/form-fields/definitions/DataGridFieldDefinition';
import { SummaryFieldDefinition } from '@/components/form-fields/definitions/SummaryFieldDefinition';
// Registry instance
export const fieldRegistrySystem = new FieldRegistry();


// Register Core Fields
fieldRegistrySystem.register(TextFieldDefinition);
fieldRegistrySystem.register({
  ...TextFieldDefinition,
  type: 'textarea',
  label: 'Text Area',
  hidden: true,
  defaultProperties: {
    ...TextFieldDefinition.defaultProperties,
    multiline: true,
    textRows: 4
  }
});
fieldRegistrySystem.register({
  ...TextFieldDefinition,
  type: 'email',
  label: 'Email',
  hidden: true,
  defaultProperties: {
    ...TextFieldDefinition.defaultProperties,
    inputType: 'email'
  }
});
fieldRegistrySystem.register({
  ...TextFieldDefinition,
  type: 'phone',
  label: 'Phone',
  hidden: true,
  defaultProperties: {
    ...TextFieldDefinition.defaultProperties,
    inputType: 'phone'
  }
});
fieldRegistrySystem.register({
  ...TextFieldDefinition,
  type: 'url',
  label: 'URL',
  hidden: true,
  defaultProperties: {
    ...TextFieldDefinition.defaultProperties,
    inputType: 'url'
  }
});
fieldRegistrySystem.register({
  ...TextFieldDefinition,
  type: 'password',
  label: 'Password',
  hidden: true,
  defaultProperties: {
    ...TextFieldDefinition.defaultProperties,
    inputType: 'password'
  }
});
fieldRegistrySystem.register(RichTextFieldDefinition);
fieldRegistrySystem.register(SelectFieldDefinition);
fieldRegistrySystem.register({
  ...SelectFieldDefinition,
  type: 'multiselect',
  label: 'Multi Select',
  hidden: true
});
fieldRegistrySystem.register(RadioFieldDefinition);
fieldRegistrySystem.register(CheckboxFieldDefinition);
fieldRegistrySystem.register(SwitchFieldDefinition);
fieldRegistrySystem.register(NumberFieldDefinition);
fieldRegistrySystem.register(DateFieldDefinition);
fieldRegistrySystem.register(AddressFieldDefinition);
fieldRegistrySystem.register({
  ...AddressFieldDefinition,
  type: 'location',
  label: 'Location',
  hidden: true
});
fieldRegistrySystem.register(FileFieldDefinition);
fieldRegistrySystem.register(SignatureFieldDefinition);
fieldRegistrySystem.register(SliderFieldDefinition);
fieldRegistrySystem.register({
  ...SliderFieldDefinition,
  type: 'range',
  label: 'Range',
  hidden: true
});
fieldRegistrySystem.register(DividerFieldDefinition);
fieldRegistrySystem.register(SpacerFieldDefinition);
fieldRegistrySystem.register(DisclosureFieldDefinition);
fieldRegistrySystem.register(RatingFieldDefinition);
fieldRegistrySystem.register(ButtonFieldDefinition);
fieldRegistrySystem.register(HiddenFieldDefinition);
fieldRegistrySystem.register(SectionFieldDefinition);
fieldRegistrySystem.register(LabelFieldDefinition);
fieldRegistrySystem.register(LookupFieldDefinition);
fieldRegistrySystem.register({
  ...LookupFieldDefinition,
  type: 'datasource',
  label: 'Data Source',
  hidden: true
});
fieldRegistrySystem.register(DataGridFieldDefinition);
fieldRegistrySystem.register(SummaryFieldDefinition);
fieldRegistrySystem.register({
  ...NumberFieldDefinition,
  type: 'calculation',
  label: 'Calculation',
  hidden: true,
  defaultProperties: {
    ...NumberFieldDefinition.defaultProperties,
    readOnly: true
  }
});



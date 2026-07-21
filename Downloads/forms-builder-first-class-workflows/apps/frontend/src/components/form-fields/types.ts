import { FormField, FormSchema } from '@/types/form-builder';

export interface FieldComponentProps {
  field: FormField;
  schema?: FormSchema;
  value?: any;
  onChange?: (value: any) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  submission?: Record<string, any>;
  isReadOnly?: boolean;
  isPreview?: boolean;
  onFieldChange?: (fieldId: string, value: any) => void;
  validationErrors?: string[] | Record<string, string>;
  className?: string;
  style?: React.CSSProperties;
}

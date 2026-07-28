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
  // Set to false when a parent field (e.g. LookupField) has already resolved
  // dataSource.mapping itself and is delegating rendering only, to avoid double-applying it.
  applyDataSourceMapping?: boolean;
}

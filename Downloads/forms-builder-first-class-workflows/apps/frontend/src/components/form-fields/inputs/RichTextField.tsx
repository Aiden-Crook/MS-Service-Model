import React, { useMemo } from 'react';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { substituteVariables } from '@/utils/form-utils';
import { cn } from '@/lib/utils';
import { AlertCircle } from 'lucide-react';

export const RichTextField: React.FC<FieldComponentProps> = (props) => {
  const { field, value, onChange, isReadOnly, isPreview, submission, commonProps, validationErrors } = useFieldProps(props);
  
  const placeholder = isPreview 
    ? substituteVariables(field.placeholder || '', submission || {}) 
    : (field.placeholder || '');

  const hasError = useMemo(() => {
    return Array.isArray(validationErrors) 
      ? validationErrors.length > 0 
      : validationErrors && Object.keys(validationErrors).length > 0;
  }, [validationErrors]);

  return (
    <div className="relative">
      <RichTextEditor
        value={value || field.defaultValue || ''}
        onChange={(val: string) => !isReadOnly && onChange?.(val)}
        placeholder={placeholder}
        className={cn(field.customCss, commonProps.className, hasError && "border-destructive ring-destructive")}
        disabled={isReadOnly}
        showToolbar={field.properties?.showToolbar !== false}
        minHeight={field.properties?.minHeight}
      />
      {hasError && (
        <div className="absolute top-2 right-2 z-10">
          <AlertCircle className="w-4 h-4 text-destructive" />
        </div>
      )}
    </div>
  );
};

import React from 'react';
import { Input } from '@/components/ui/input';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';

export const FileField: React.FC<FieldComponentProps> = (props) => {
  const { field, onChange, onFocus, commonProps, validationErrors } = useFieldProps(props);
  const { type } = field;

  const isImage = type === 'image';
  const accept = isImage ? 'image/*' : field.properties?.accept;
  const multiple = !isImage && field.properties?.multiple;

  const hasError = React.useMemo(() => {
    return Array.isArray(validationErrors) 
      ? validationErrors.length > 0 
      : validationErrors && Object.keys(validationErrors).length > 0;
  }, [validationErrors]);

  return (
    <div className="relative w-full">
      <Input
        {...commonProps}
        // Override value/onChange because file input value is read-only and handled differently
        value={undefined} 
        type="file"
        onChange={(e) => {
          if (onChange) {
             onChange(e.target.files);
          }
        }}
        onFocus={onFocus}
        multiple={multiple}
        accept={accept}
        className={cn(
          commonProps.className,
          "h-auto items-center py-2 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-primary/10 file:text-primary hover:file:bg-primary/20 cursor-pointer",
          hasError && "border-destructive focus-visible:ring-destructive"
        )}
      />
    </div>
  );
};

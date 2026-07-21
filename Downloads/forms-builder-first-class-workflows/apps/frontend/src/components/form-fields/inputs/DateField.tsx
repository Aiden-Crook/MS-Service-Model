import React, { useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { TimePicker } from '@/components/ui/time-picker';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export const DateField: React.FC<FieldComponentProps> = (props) => {
  const { field, value, onChange, onFocus, commonProps, validationErrors } = useFieldProps(props);
  
  const dateType = (field.properties?.dateType as any) || field.type || 'date';

  const validationStatus = useMemo(() => {
    if (!value) return null;
    const hasExternalErrors = Array.isArray(validationErrors) 
      ? validationErrors.length > 0 
      : validationErrors && Object.keys(validationErrors).length > 0;

    if (hasExternalErrors) return 'invalid';

    const minDate = field.validation?.minDate || field.properties?.minDate;
    const maxDate = field.validation?.maxDate || field.properties?.maxDate;

    if (minDate && value < minDate) return 'invalid';
    if (maxDate && value > maxDate) return 'invalid';

    return 'valid';
  }, [value, validationErrors, field.validation, field.properties]);
  
  if (dateType === 'time') {
    return (
      <div className="relative w-full" style={commonProps.style}>
        <TimePicker
          {...commonProps}
          value={value || ''}
          onChange={(e) => onChange?.(e.target.value)}
          onFocus={onFocus}
          className={cn(
            commonProps.className,
            validationStatus === 'valid' && "border-green-500 focus-visible:ring-green-500",
            validationStatus === 'invalid' && "border-red-500 focus-visible:ring-red-500"
          )}
        />
        <div className="absolute right-12 top-1/2 -translate-y-1/2 flex items-center gap-1.5 pointer-events-none">
          {validationStatus === 'valid' && (
            <CheckCircle2 className="w-4 h-4 text-green-500 animate-in zoom-in duration-200" />
          )}
          {validationStatus === 'invalid' && (
            <AlertCircle className="w-4 h-4 text-red-500 animate-in zoom-in duration-200" />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <Input
        {...commonProps}
        type={dateType === 'datetime' ? 'datetime-local' : 'date'}
        value={value || ''}
        onChange={(e) => onChange?.(e.target.value)}
        onFocus={onFocus}
        min={field.validation?.minDate || field.properties?.minDate}
        max={field.validation?.maxDate || field.properties?.maxDate}
        className={cn(
          commonProps.className,
          validationStatus === 'valid' && "border-green-500 focus-visible:ring-green-500",
          validationStatus === 'invalid' && "border-red-500 focus-visible:ring-red-500",
          (validationStatus === 'valid' || validationStatus === 'invalid') && "pr-16"
        )}
      />
      <div className="absolute right-12 top-1/2 -translate-y-1/2 flex items-center gap-1.5 pointer-events-none">
        {validationStatus === 'valid' && (
          <CheckCircle2 className="w-4 h-4 text-green-500 animate-in zoom-in duration-200" />
        )}
        {validationStatus === 'invalid' && (
          <AlertCircle className="w-4 h-4 text-red-500 animate-in zoom-in duration-200" />
        )}
      </div>
    </div>
  );
};

import React, { useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export const NumberField: React.FC<FieldComponentProps> = (props) => {
  const { field, value, onChange, onFocus, commonProps, validationErrors } = useFieldProps(props);
  const { dataType, properties } = field;

  const format = properties?.format || 'number';
  const isCurrency = format === 'currency';
  const isPercentage = format === 'percentage';

  const validationStatus = useMemo(() => {
    if (value === undefined || value === null || value === '') return null;

    const hasExternalErrors = Array.isArray(validationErrors) 
      ? validationErrors.length > 0 
      : validationErrors && Object.keys(validationErrors).length > 0;

    if (hasExternalErrors) return 'invalid';

    const numValue = Number(value);
    const min = field.validation?.minValue ?? properties?.min;
    const max = field.validation?.maxValue ?? properties?.max;

    if (isNaN(numValue)) return 'invalid';
    if (min !== undefined && numValue < min) return 'invalid';
    if (max !== undefined && numValue > max) return 'invalid';

    return 'valid';
  }, [value, validationErrors, field.validation, properties]);

  const baseInput = (
    <Input
      {...commonProps}
      type="number"
      value={value || ''}
      onChange={(e) => onChange?.(e.target.value)}
      onFocus={onFocus}
      min={field.validation?.minValue ?? properties?.min}
      max={field.validation?.maxValue ?? properties?.max}
      step={properties?.step || (isCurrency ? 0.01 : 1)}
      className={cn(
        commonProps.className,
        isCurrency && 'pl-8',
        isPercentage && 'pr-8',
        validationStatus === 'valid' && "border-green-500 focus-visible:ring-green-500",
        validationStatus === 'invalid' && "border-red-500 focus-visible:ring-red-500",
        (validationStatus === 'valid' || validationStatus === 'invalid') && !isPercentage && "pr-9"
      )}
    />
  );

  return (
    <div className="relative w-full" style={commonProps.style}>
      {isCurrency && properties?.prefix && (
        <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground z-10 pointer-events-none">
          {properties.prefix}
        </span>
      )}
      {baseInput}
      <div className={cn(
        "absolute top-1/2 -translate-y-1/2 flex items-center gap-1.5 pointer-events-none",
        isPercentage ? "right-10" : "right-3"
      )}>
        {validationStatus === 'valid' && (
          <CheckCircle2 className="w-4 h-4 text-green-500 animate-in zoom-in duration-200" />
        )}
        {validationStatus === 'invalid' && (
          <AlertCircle className="w-4 h-4 text-red-500 animate-in zoom-in duration-200" />
        )}
      </div>
      {isPercentage && properties?.suffix && (
        <span className="absolute right-3 top-1/2 transform -translate-y-1/2 text-muted-foreground text-sm z-10 pointer-events-none">
          {properties.suffix}
        </span>
      )}
    </div>
  );
};

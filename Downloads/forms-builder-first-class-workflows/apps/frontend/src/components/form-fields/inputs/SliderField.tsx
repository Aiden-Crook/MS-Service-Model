import React, { useMemo } from 'react';
import { Slider } from '@/components/ui/slider';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';
import { AlertCircle } from 'lucide-react';

export const SliderField: React.FC<FieldComponentProps> = (props) => {
  const { field, value, onChange, commonProps, validationErrors } = useFieldProps(props);
  
  const min = field.properties?.min || 0;
  const max = field.properties?.max || 100;
  const step = field.properties?.step || 1;
  
  // Ensure value is array for Slider component
  const sliderValue = [Number(value) || Number(field.defaultValue) || min];

  const hasError = useMemo(() => {
    return Array.isArray(validationErrors) && validationErrors.length > 0;
  }, [validationErrors]);

  return (
    <div style={commonProps.style}>
      <div className="flex items-center gap-4">
        <Slider
          defaultValue={sliderValue}
          value={sliderValue}
          max={max}
          min={min}
          step={step}
          className={cn(commonProps.className, "flex-1")}
          disabled={commonProps.disabled}
          onValueChange={(vals) => onChange?.(vals[0])}
        />
        {hasError && <AlertCircle className="w-4 h-4 text-destructive shrink-0" />}
      </div>
      {/* Optional: Show current value */}
      <div className={cn("mt-1 text-xs text-muted-foreground text-right", hasError && "text-destructive")}>
        {sliderValue[0]}
      </div>
    </div>
  );
};

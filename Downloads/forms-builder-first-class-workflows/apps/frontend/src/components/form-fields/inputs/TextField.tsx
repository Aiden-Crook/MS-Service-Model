import React, { useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { cn } from '@/lib/utils';
import { CheckCircle2, AlertCircle } from 'lucide-react';

export const TextField: React.FC<FieldComponentProps> = (props) => {
  const { field, value, onChange, onFocus, commonProps, validationErrors } = useFieldProps(props);
  const { type, dataType } = field;

  // Determine Input Type
  const inputTypeFromProps = field.properties?.inputType as any;
  let inputType = 'text';
  if (inputTypeFromProps === 'email' || type === 'email' || dataType === 'email') inputType = 'email';
  if (inputTypeFromProps === 'password' || type === 'password' || dataType === 'password') inputType = 'password';
  if (inputTypeFromProps === 'phone' || type === 'phone' || dataType === 'phone') inputType = 'tel';
  if (inputTypeFromProps === 'url' || type === 'url' || dataType === 'url') inputType = 'url';

  // Validation logic for visual feedback
  const validationStatus = useMemo(() => {
    if (!value || typeof value !== 'string') return null;

    const hasExternalErrors = Array.isArray(validationErrors) 
      ? validationErrors.length > 0 
      : validationErrors && Object.keys(validationErrors).length > 0;

    if (hasExternalErrors) return 'invalid';

    // 2. Local validation based on input type
    if (inputType === 'email') {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(value)) return 'invalid';
    } else if (inputType === 'tel') {
      const phoneRegex = /^\+?[\d\s-()]{7,}$/;
      if (!phoneRegex.test(value)) return 'invalid';
    } else if (inputType === 'url') {
      try {
        new URL(value);
      } catch (e) {
        return 'invalid';
      }
    }

    // 3. Check pattern regex if provided
    const pattern = field.validation?.pattern || field.properties?.pattern;
    if (pattern) {
      try {
        const regex = new RegExp(pattern);
        if (!regex.test(value)) return 'invalid';
      } catch (e) {
        // Ignore invalid regex
      }
    }

    return 'valid';
  }, [value, inputType, validationErrors, field.validation?.pattern, field.properties?.pattern]);

  // Handle Textarea (when multiline is enabled or type is textarea for backward compatibility)
  if (field.properties?.multiline || (field.type as string) === 'textarea' || (field.textRows && field.textRows > 1)) {
    return (
      <div className="relative w-full">
        <Textarea
          {...commonProps}
          value={value || ''}
          onChange={(e) => onChange?.(e.target.value)}
          onFocus={onFocus}
          rows={field.textRows || field.properties?.textRows || 3}
          maxLength={field.validation?.maxLength || field.properties?.maxLength}
          minLength={field.validation?.minLength || field.properties?.minLength}
          className={cn(
            commonProps.className,
            validationStatus === 'valid' && "border-green-500 focus-visible:ring-green-500",
            validationStatus === 'invalid' && "border-red-500 focus-visible:ring-red-500"
          )}
        />
        {validationStatus === 'valid' && (
          <CheckCircle2 className="absolute top-2 right-2 w-4 h-4 text-green-500" />
        )}
        {validationStatus === 'invalid' && (
          <AlertCircle className="absolute top-2 right-2 w-4 h-4 text-red-500" />
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full">
      <Input
        {...commonProps}
        type={inputType}
        value={value || ''}
        onChange={(e) => onChange?.(e.target.value)}
        onFocus={onFocus}
        pattern={field.validation?.pattern || field.properties?.pattern}
        maxLength={field.validation?.maxLength || field.properties?.maxLength}
        minLength={field.validation?.minLength || field.properties?.minLength}
        autoComplete={inputType === 'password' ? 'new-password' : field.properties?.htmlAutocomplete}
        className={cn(
          commonProps.className,
          validationStatus === 'valid' && "border-green-500 focus-visible:ring-green-500",
          validationStatus === 'invalid' && "border-red-500 focus-visible:ring-red-500",
          (validationStatus === 'valid' || validationStatus === 'invalid') && "pr-9"
        )}
      />
      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 pointer-events-none">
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

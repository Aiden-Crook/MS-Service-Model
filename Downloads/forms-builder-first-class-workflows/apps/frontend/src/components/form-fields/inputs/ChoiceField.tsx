import React, { useMemo } from 'react';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { substituteVariables } from '@/utils/form-utils';
import { cn } from '@/lib/utils';
import { AlertCircle } from 'lucide-react';
import DOMPurify from 'dompurify';

const sanitizeConfig = {
  ADD_TAGS: ['canvas', 'iframe', 'embed', 'object', 'script'],
  ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling']
};

export const ChoiceField: React.FC<FieldComponentProps> = (props) => {
  const { field, value, onChange, onFocus, commonProps, submission, validationErrors } = useFieldProps(props);
  const options = field.properties?.options || [];
  
  const hasError = useMemo(() => {
    return Array.isArray(validationErrors) 
      ? validationErrors.length > 0 
      : validationErrors && Object.keys(validationErrors).length > 0;
  }, [validationErrors]);

  if (field.type === 'switch') {
    return (
      <div className="flex items-center space-x-2" style={commonProps.style}>
        <Switch
          id={commonProps.id}
          checked={!!value}
          onCheckedChange={(checked) => onChange?.(checked)}
          disabled={commonProps.disabled}
          className={cn(commonProps.className, hasError && "border-destructive focus-visible:ring-destructive")}
        />
        <Label htmlFor={commonProps.id} className={cn(hasError && "text-destructive")}>
            <span dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(field.label || '', sanitizeConfig) }} />
          </Label>
        {hasError && <AlertCircle className="w-4 h-4 text-destructive" />}
      </div>
    );
  }

  if (field.type === 'radio') {
    return (
      <div style={commonProps.style} className="space-y-2">
        <RadioGroup
          value={value}
          onValueChange={(val) => onChange?.(val)}
          disabled={commonProps.disabled}
          className={cn(
            field.properties?.layout === 'horizontal' ? 'flex flex-row flex-wrap gap-4' : 'space-y-2',
            hasError && "p-2 border border-destructive rounded-md bg-destructive/5"
          )}
        >
          {options.map((option: any) => (
            <div key={option.value} className="flex items-center space-x-2">
              <RadioGroupItem 
                value={option.value} 
                id={`${field.id}-${option.value}`} 
                className={cn(hasError && "border-destructive text-destructive")}
              />
              <Label htmlFor={`${field.id}-${option.value}`} className={cn("font-normal", hasError && "text-destructive")}>
                <span dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(substituteVariables(option.label, submission), sanitizeConfig) }} />
              </Label>
            </div>
          ))}
        </RadioGroup>
        {hasError && (
          <div className="flex items-center gap-1.5 text-destructive text-[10px] mt-1">
            <AlertCircle className="w-3 h-3" />
            <span>{Array.isArray(validationErrors) ? validationErrors[0] : 'Invalid selection'}</span>
          </div>
        )}
      </div>
    );
  }

  // Checkbox (Single or Multiple)
  const checkboxValue = Array.isArray(value) ? value : (value ? [value] : []);

  return (
    <div className="space-y-2">
      <div 
        className={cn(
          field.properties?.layout === 'horizontal' ? 'flex flex-row flex-wrap gap-4' : 'space-y-2',
          hasError && "p-2 border border-destructive rounded-md bg-destructive/5",
          commonProps.className
        )} 
        style={commonProps.style}
      >
        {options.map((option: any) => (
          <label key={option.value} className={cn(
            "flex items-center space-x-2 hover:bg-muted/50 cursor-pointer transition-colors py-1 px-1 rounded",
            hasError && "hover:bg-destructive/10"
          )}>
            <input
              type="checkbox"
              name={field.name}
              value={option.value}
              checked={checkboxValue.includes(option.value)}
              onChange={(e) => {
                  if (!onChange) return;
                  
                  const currentValues = checkboxValue;
                  const allowMultiple = field.properties?.allowMultiple !== false;
                  
                  if (e.target.checked) {
                    if (!allowMultiple) {
                      onChange([option.value]);
                    } else {
                      const maxSelection = field.validation?.maxSelection || field.properties?.maxSelection;
                      if (maxSelection) {
                        if (maxSelection === 1) {
                           onChange([option.value]);
                        } else if (currentValues.length < maxSelection) {
                           onChange([...currentValues, option.value]);
                        }
                      } else {
                        onChange([...currentValues, option.value]);
                      }
                    }
                  } else {
                    onChange(currentValues.filter((v: string) => v !== option.value));
                  }
              }}
              onFocus={onFocus}
              disabled={commonProps.disabled}
              required={commonProps.required && checkboxValue.length === 0}
              className={cn(
                "text-primary focus:ring-primary h-4 w-4 border-input rounded-sm",
                hasError && "border-destructive text-destructive"
              )}
            />
            <span 
              className={cn("text-sm flex-1", hasError && "text-destructive")}
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(substituteVariables(option.label, submission), sanitizeConfig) }}
            />
          </label>
        ))}
      </div>
      {hasError && (
        <div className="flex items-center gap-1.5 text-destructive text-[10px] mt-1">
          <AlertCircle className="w-3 h-3" />
          <span>{Array.isArray(validationErrors) ? validationErrors[0] : 'Invalid selection'}</span>
        </div>
      )}
    </div>
  );
};

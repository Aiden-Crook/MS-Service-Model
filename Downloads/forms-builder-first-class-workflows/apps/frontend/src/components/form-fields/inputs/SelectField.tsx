import React, { useMemo } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MultiSelect } from '@/components/ui/multi-select';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { useDataSource } from '@/hooks/useDataSource';
import { substituteVariables } from '@/utils/form-utils';
import { cn } from '@/lib/utils';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import DOMPurify from 'dompurify';

const sanitizeConfig = {
  ADD_TAGS: ['canvas', 'iframe', 'embed', 'object', 'script'],
  ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling']
};

export const SelectField: React.FC<FieldComponentProps> = (props) => {
  const { field, value, onChange, commonProps, placeholder, submission, validationErrors } = useFieldProps(props);
  const { options: rawOptions, loading } = useDataSource(
    field.properties?.dataSource,
    field.properties?.options || [],
    submission // Pass form data for variable substitution
  );

  const options = React.useMemo(() => rawOptions.map((opt: any) => ({
    ...opt,
    label: substituteVariables(opt.label, submission)
  })), [rawOptions, submission]);

  const validationStatus = useMemo(() => {
    if (value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)) return null;
    if (Array.isArray(validationErrors) && validationErrors.length > 0) return 'invalid';
    return 'valid';
  }, [value, validationErrors]);

  if (field.type === 'multiselect') {
    return (
      <div className="relative w-full" style={commonProps.style}>
        <MultiSelect
          options={options}
          selected={Array.isArray(value) ? value : []}
          onChange={(selected) => {
            const max = field.validation?.maxSelection || field.properties?.maxSelection;
            if (max && selected.length > max) return;
            onChange?.(selected);
          }}
          placeholder={loading ? "Loading..." : (placeholder || "Select items...")}
          className={cn(
            commonProps.className,
            validationStatus === 'valid' && "border-green-500 ring-green-500",
            validationStatus === 'invalid' && "border-red-500 ring-red-500"
          )}
          disabled={commonProps.disabled || loading}
        />
        <div className="absolute right-10 top-1/2 -translate-y-1/2 flex items-center gap-1.5 pointer-events-none">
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
    <div className="relative w-full" style={commonProps.style}>
      <Select
        value={value || ''}
        onValueChange={(val) => onChange?.(val)}
        disabled={commonProps.disabled || loading}
      >
        <SelectTrigger 
          className={cn(
            commonProps.className,
            validationStatus === 'valid' && "border-green-500 focus:ring-green-500",
            validationStatus === 'invalid' && "border-red-500 focus:ring-red-500",
            (validationStatus === 'valid' || validationStatus === 'invalid') && "pr-9"
          )} 
          id={commonProps.id}
        >
          <SelectValue placeholder={loading ? "Loading..." : (placeholder || "Select...")} />
        </SelectTrigger>
        <SelectContent>
          {options.map((opt: any) => (
            <SelectItem key={opt.value} value={opt.value}>
              <span dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(opt.label, sanitizeConfig) }} />
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="absolute right-8 top-1/2 -translate-y-1/2 flex items-center gap-1.5 pointer-events-none">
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

import React, { useMemo } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { MultiSelect } from '@/components/ui/multi-select';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { useDataSource } from '@/hooks/useDataSource';
import { substituteVariables } from '@/utils/form-utils';
import { cn } from '@/lib/utils';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { sanitizeFormHtml } from '@/lib/sanitize-html';

export const SelectField: React.FC<FieldComponentProps> = (props) => {
  const { field, value, onChange, commonProps, placeholder, submission, validationErrors } = useFieldProps(props);
  const { options: rawOptions, data, loading } = useDataSource(
    field.properties?.dataSource,
    field.properties?.options || [],
    submission // Pass form data for variable substitution
  );

  const options = React.useMemo(() => rawOptions.map((opt: any) => ({
    ...opt,
    label: substituteVariables(opt.label, submission)
  })), [rawOptions, submission]);

  // When rendered directly as a select/multiselect (not delegated to by LookupField, which
  // already resolves its own dataSource.mapping before calling onChange), apply any configured
  // additional-field mapping / whole-object storage so selecting a data-source-bound option
  // actually propagates mapped columns into the submission.
  const applyMapping = props.applyDataSourceMapping !== false;
  const dataSource = field.properties?.dataSource;
  const valueKey = dataSource?.mapping?.value || dataSource?.valueKey || 'id';

  // dataSource.mapping can make handleSelection store either the raw whole record, or a
  // { value, answers } shape (see below) — unwrap either back to a primitive for display,
  // mirroring the same normalization LookupField applies before it renders this component.
  const normalizedValue = React.useMemo(() => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if ('value' in value && 'answers' in value) {
        const innerValue = value.value;
        return (innerValue && typeof innerValue === 'object' && !Array.isArray(innerValue))
          ? innerValue[valueKey]
          : innerValue;
      }
      return value[valueKey];
    }
    if (Array.isArray(value)) {
      return value.map((v: any) => {
        if (v && typeof v === 'object' && 'value' in v && 'answers' in v) {
          const innerV = v.value;
          return (innerV && typeof innerV === 'object' && !Array.isArray(innerV)) ? innerV[valueKey] : innerV;
        }
        return (v && typeof v === 'object') ? v[valueKey] : v;
      });
    }
    return value;
  }, [value, valueKey]);

  const handleSelection = (selectedValue: any) => {
    if (!applyMapping || !dataSource?.mapping) {
      onChange?.(selectedValue);
      return;
    }

    const storeWholeObject = dataSource.mapping?.storeWholeObject;
    const additionalMappings = dataSource.mapping?.additionalMappings;

    let newValue = selectedValue;

    if (storeWholeObject) {
      if (Array.isArray(selectedValue)) {
        newValue = selectedValue.map((val: any) => {
          const record = data.find((item: any) => String(item[valueKey]) === String(val));
          return record || val;
        });
      } else {
        const selectedRecord = data.find((item: any) => String(item[valueKey]) === String(selectedValue));
        newValue = selectedRecord || selectedValue;
      }
    }

    const selectedRecord = !Array.isArray(selectedValue)
      ? data.find((item: any) => String(item[valueKey]) === String(selectedValue))
      : undefined;

    if (additionalMappings && additionalMappings.length > 0 && selectedRecord) {
      const answers = additionalMappings
        .filter((m: any) => m.source)
        .map((m: any) => selectedRecord[m.source]);

      onChange?.(answers.length > 0 ? { value: newValue, answers } : newValue);

      additionalMappings.forEach((mapping: any) => {
        if (mapping.source && mapping.target && props.onFieldChange) {
          const mappedValue = selectedRecord[mapping.source];
          if (mappedValue !== undefined) {
            props.onFieldChange(mapping.target, mappedValue);
          }
        }
      });
    } else {
      onChange?.(newValue);
    }
  };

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
          selected={Array.isArray(normalizedValue) ? normalizedValue : []}
          onChange={(selected) => {
            const max = field.validation?.maxSelection || field.properties?.maxSelection;
            if (max && selected.length > max) return;
            handleSelection(selected);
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
        value={normalizedValue || ''}
        onValueChange={handleSelection}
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
              <span dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(opt.label) }} />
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

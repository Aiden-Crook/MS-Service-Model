import React, { useMemo, useState } from 'react';
import { FieldComponentProps } from '../types';
import { useFieldProps } from '../useFieldProps';
import { useDataSource } from '@/hooks/useDataSource';
import { SelectField } from './SelectField';
import { ChoiceField } from './ChoiceField';
import { DataGrid } from '../../form-builder/fields/DataGrid';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Check, ChevronsUpDown, Loader2, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { substituteVariables } from '@/utils/form-utils';
import { sanitizeFormHtml } from '@/lib/sanitize-html';

export const LookupField: React.FC<FieldComponentProps> = (props) => {
  const { field, value, onChange, commonProps, submission, placeholder } = useFieldProps(props);
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const displayMode = field.properties?.dataSource?.displayMode || 'dropdown';
  const dataSource = field.properties?.dataSource;
  const valueKey = dataSource?.mapping?.value || dataSource?.valueKey || 'id';

  // Normalize value for child components (SelectField/ChoiceField expect primitive IDs)
  const normalizedValue = useMemo(() => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      // Handle the { value, answers } structure
      if ('value' in value && 'answers' in value) {
        const innerValue = value.value;
        return (innerValue && typeof innerValue === 'object' && !Array.isArray(innerValue)) 
          ? innerValue[valueKey] 
          : innerValue;
      }
      return value[valueKey];
    }
    if (Array.isArray(value)) {
      return value.map(v => {
        if (v && typeof v === 'object' && 'value' in v && 'answers' in v) {
          const innerV = v.value;
          return (innerV && typeof innerV === 'object' && !Array.isArray(innerV)) ? innerV[valueKey] : innerV;
        }
        return (v && typeof v === 'object') ? v[valueKey] : v;
      });
    }
    return value;
  }, [value, valueKey]);
  
  const { options, data, loading } = useDataSource(
    field.properties?.dataSource,
    field.properties?.options || [],
    submission
  );

  const translatedOptions = useMemo(() => options.map((opt: any) => ({
    ...opt,
    label: substituteVariables(opt.label, submission)
  })), [options, submission]);

  const handleSelection = (selectedValue: any) => {
    const dataSource = field.properties?.dataSource;
    const valueKey = dataSource?.mapping?.value || dataSource?.valueKey || 'id';
    const storeWholeObject = dataSource?.mapping?.storeWholeObject;

    let newValue = selectedValue;

    if (storeWholeObject) {
      if (Array.isArray(selectedValue)) {
        newValue = selectedValue.map(val => {
          const record = data.find(item => String(item[valueKey]) === String(val));
          return record || val;
        });
      } else {
        // Find the raw record and pass it as the value
        const selectedRecord = data.find(item => String(item[valueKey]) === String(selectedValue));
        newValue = selectedRecord || selectedValue;
      }
    }
    
    const additionalMappings = dataSource?.mapping?.additionalMappings;
    const selectedRecord = data.find(item => String(item[valueKey]) === String(selectedValue));

    // Handle lookup answers (additional mappings without targets)
    if (additionalMappings && additionalMappings.length > 0 && selectedRecord) {
      const answers = additionalMappings
        .filter((m: any) => m.source)
        .map((m: any) => selectedRecord[m.source]);
      
      if (answers.length > 0) {
        onChange?.({
          value: newValue,
          answers: answers
        });
      } else {
        onChange?.(newValue);
      }
    } else {
      onChange?.(newValue);
    }

    // Legacy support for linked fields (if any still have targets)
    if (additionalMappings && additionalMappings.length > 0 && props.onFieldChange && selectedRecord) {
      if (!Array.isArray(selectedValue)) {
        additionalMappings.forEach((mapping: any) => {
          if (mapping.source && mapping.target) {
            const mappedValue = selectedRecord[mapping.source];
            if (mappedValue !== undefined) {
              props.onFieldChange!(mapping.target, mappedValue);
            }
          }
        });
      }
    }
  };

  // Handle Autocomplete / Type-ahead
  if (displayMode === 'autocomplete') {
    const selectedOption = translatedOptions.find(opt => String(opt.value) === String(normalizedValue));

    return (
      <div className="relative w-full" style={commonProps.style}>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              role="combobox"
              aria-expanded={open}
              className={cn("w-full justify-between font-normal", !normalizedValue && "text-muted-foreground", commonProps.className)}
              disabled={commonProps.disabled || loading}
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span>Loading...</span>
                </div>
              ) : (
                selectedOption ? <span dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(selectedOption.label) }} /> : (placeholder || "Select...")
              )}
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-full p-0" align="start">
            <Command shouldFilter={true}>
              <CommandInput 
                placeholder="Type to search..." 
                value={searchTerm}
                onValueChange={setSearchTerm}
              />
              <CommandList>
                <CommandEmpty>No results found.</CommandEmpty>
                <CommandGroup>
                  {translatedOptions.map((option) => (
                    <CommandItem
                      key={option.value}
                      value={option.label}
                      onSelect={() => {
                        handleSelection(option.value);
                        setOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          "mr-2 h-4 w-4",
                          String(normalizedValue) === String(option.value) ? "opacity-100" : "opacity-0"
                        )}
                      />
                      <span dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(option.label) }} />
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>
    );
  }

  // Handle Data Grid mode
  if (displayMode === 'datagrid') {
    // For DataGrid in lookup mode, we might want it to be selectable
    // But for now, let's reuse the existing DataGrid component
    // We might need a "SelectionGrid" version later
    return (
      <div className="w-full" style={commonProps.style}>
        <DataGrid 
          field={{
            ...field,
            properties: {
              ...field.properties,
              columns: field.properties?.dataSource?.columns || field.properties?.columns || []
            }
          }}
          value={data} // Show the fetched raw data instead of mapped options
          onChange={() => {}} // Read-only view of the data source
          disabled={true}
          readOnly={true}
        />
        <p className="text-[10px] text-muted-foreground mt-1 italic">
          Data Source View (Display Mode: Data Grid)
        </p>
      </div>
    );
  }

  // Handle other modes by delegating to existing components
  if (displayMode === 'radio' || displayMode === 'checkbox') {
    return (
      <ChoiceField 
        {...props} 
        value={normalizedValue}
        field={{
          ...field,
          type: displayMode,
          properties: {
            ...field.properties,
            options: translatedOptions
          }
        }}
        onChange={handleSelection}
      />
    );
  }

  // Default: Dropdown (SelectField)
  // applyDataSourceMapping is false here because handleSelection above has already resolved
  // this field's dataSource.mapping (storeWholeObject / additionalMappings) — SelectField
  // should just pass the value through, not recompute the mapping itself.
  return (
    <SelectField
      {...props}
      value={normalizedValue}
      field={{
        ...field,
        type: field.properties?.dataSource?.allowMultiple ? 'multiselect' : 'select',
        properties: {
          ...field.properties,
          options: translatedOptions
        }
      }}
      onChange={handleSelection}
      applyDataSourceMapping={false}
    />
  );
};

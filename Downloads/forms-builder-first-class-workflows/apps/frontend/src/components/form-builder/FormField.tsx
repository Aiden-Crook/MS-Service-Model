'use client';

import { FormField as FormFieldType } from '@/types/form-builder';
import { cn } from '@/lib/utils';
import { fieldRegistrySystem } from '@/lib/field-registry-system';
import { Type } from 'lucide-react';
import { sanitizeFormHtml } from '@/lib/sanitize-html';
import { usePluginsOptional } from '@/lib/plugin-context';
import { PluginFieldRenderer } from './PluginFieldRenderer';

interface FormFieldProps {
  field: FormFieldType;
  isSelected: boolean;
  isPreview: boolean;
  validationErrors?: string[];
  showValidation?: boolean;
  submission?: Record<string, any>;
  onSelect?: (type: 'page' | 'section' | 'field', id: string) => void;
  fieldId?: string;
}

export function FormField({ field: propField, isSelected, isPreview, validationErrors = [], showValidation = true, submission, onSelect, fieldId }: FormFieldProps) {
  // Ensure properties exists to prevent runtime errors
  const field = {
    ...propField,
    properties: propField.properties || {},
    validation: propField.validation || {}
  };

  const pluginContext = usePluginsOptional();
  const plugins = pluginContext?.plugins || [];

  const definition = fieldRegistrySystem.get(field.type);
  const FieldComponent = definition?.component;
  const labelPosition = field.properties?.labelPosition || 'top';

  const renderLabel = () => {
    if (field.properties?.hideLabel) return null;

    // For certain types like divider, spacer, logic, we might not want a standard label
    if (['divider', 'spacer', 'switch', 'disclosure'].includes(field.type)) return null;

    return (
      <label
        className={cn(
          "text-sm font-medium leading-none cursor-pointer",
          // Mirrors PublicFormField's left-label layout so the canvas preview matches
          // what visitors will actually see, instead of always stacking labels above.
          labelPosition === 'left'
            ? "w-full md:w-1/3 mb-2 md:mb-0 md:pt-2 md:mr-4 block md:inline-block"
            : "mb-2 block",
          field.required && "after:content-['*'] after:ml-0.5 after:text-red-500"
        )}
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.('field', fieldId || field.id);
        }}
        dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(field.label || '') }}
      />
    );
  };

  const renderDescription = () => {
    if (!field.helpText && !field.description) return null;
    // Don't show description for layout fields in the same way
    if (['divider', 'spacer', 'disclosure'].includes(field.type)) return null;
    
    return (
      <p 
        className="text-xs text-muted-foreground mb-2"
        dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(field.helpText || field.description || '') }}
      />
    );
  };

  const renderFieldInput = () => {
    // "Hide input" is a generic property (Basic Settings, any field type) - a native
    // field has no built-in "value only, no control" mode of its own, so the wrapper
    // renders one uniformly here instead. Plugins keep deciding for themselves (e.g. the
    // QR Code plugin still wants to show an image, not plain text), so this only takes
    // over for fields with a real registry component.
    if (FieldComponent && field.properties?.hideInput) {
      const displayValue = field.defaultValue;
      return (
        <div
          className="cursor-pointer text-sm text-foreground py-2 min-h-[2.5rem] flex items-center"
          onClick={(e) => {
            e.stopPropagation();
            onSelect?.('field', fieldId || field.id);
          }}
        >
          {displayValue !== undefined && displayValue !== null && displayValue !== '' ? (
            String(displayValue)
          ) : (
            <span className="text-muted-foreground italic">No default value set</span>
          )}
        </div>
      );
    }

    if (!FieldComponent) {
        // A form-field plugin has no static registry entry - check the installed
        // plugins for this tenant before giving up, same as the public form renderer.
        const plugin = plugins.find(p => p.key === field.type);
        if (plugin) {
          return (
            <div
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                onSelect?.('field', fieldId || field.id);
              }}
            >
              <PluginFieldRenderer
                field={field}
                plugin={plugin}
                value={field.defaultValue}
                onChange={() => {}}
                readOnly={true}
              />
            </div>
          );
        }
        return <div className="p-2 border border-red-200 bg-red-50 text-red-500">Unknown Field Type: {field.type}</div>;
    }

    return (
      <div
        className="cursor-pointer"
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.('field', fieldId || field.id);
        }}
      >
        <FieldComponent
          field={field}
          value={field.defaultValue} // In builder, we might show default value
          onChange={() => {}} // Read-only in builder
          isReadOnly={true}
          isPreview={isPreview}
          submission={submission}
          className={isSelected ? 'ring-1 ring-primary' : ''}
        />
      </div>
    );
  };

  const renderChildren = () => {
    if (!field.children || !Array.isArray(field.children) || field.children.length === 0) return null;

    return (
      <div className="ml-4 pl-4 border-l border-dashed border-gray-300 mt-2 space-y-4">
        {field.children.map((childField: any) => (
          <FormField
            key={childField.id}
            field={childField}
            isSelected={false} // Nested selection not fully supported in flat dnd yet
            isPreview={isPreview}
            submission={submission}
            validationErrors={validationErrors}
            showValidation={showValidation}
            onSelect={onSelect}
            fieldId={childField.id}
          />
        ))}
      </div>
    );
  };

  const containerStyles = field.properties?.width 
    ? { width: field.properties.width, maxWidth: '100%' } 
    : { width: '100%' };

  // Layout fields that handle their own presentation completely
  if (['divider', 'spacer', 'disclosure'].includes(field.type)) {
     return (
       <div className="w-full" style={containerStyles}>
         {renderFieldInput()}
       </div>
     );
  }

  if (labelPosition === 'left') {
    return (
      <div className="w-full" style={containerStyles}>
        <div className="flex flex-col md:flex-row md:items-start">
          {renderLabel()}
          <div className="flex-1 min-w-0 w-full">
            {renderDescription()}
            {renderFieldInput()}
          </div>
        </div>
        {renderChildren()}
      </div>
    );
  }

  return (
    <div className="w-full" style={containerStyles}>
       {renderLabel()}
       {renderDescription()}
       {renderFieldInput()}
       {renderChildren()}
    </div>
  );
}

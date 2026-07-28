'use client';

import React from 'react';
import { FormField as FormFieldType } from '@/types/form-builder';
import { substituteVariables } from '@/utils/form-utils';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { fieldRegistrySystem } from '@/lib/field-registry-system';
import { FormSchema } from '@/types/form-builder';
import { getTranslatedField } from '@/utils/form-translation';
import { usePluginsOptional } from '@/lib/plugin-context';
import { PluginFieldRenderer } from './PluginFieldRenderer';
import { Plugin } from '@/lib/plugin-service';

import { sanitizeFormHtml } from '@/lib/sanitize-html';

interface PublicFormFieldProps {
  field: FormFieldType;
  value: any;
  onChange: (value: any) => void;
  submission: Record<string, any>;
  validationErrors?: string[];
  readOnly?: boolean;
  language?: string;
  schema?: FormSchema;
  onFieldChange?: (fieldId: string, value: any) => void;
  // A public, unauthenticated visitor has no tenant-authenticated session, so the
  // auth-gated plugin context below is always empty for them - the parent page fetches
  // this form's own tenant's enabled plugins via the public endpoint and passes them here.
  publicPlugins?: Plugin[];
}

export function PublicFormField({ field: propField, value, onChange, submission, validationErrors = [], readOnly = false, language, schema, onFieldChange, publicPlugins }: PublicFormFieldProps) {
  const pluginContext = usePluginsOptional();
  const plugins = publicPlugins && publicPlugins.length > 0 ? publicPlugins : (pluginContext?.plugins || []);

  // Apply translation if language and schema are provided
  const translatedField = (language && schema) 
    ? getTranslatedField(propField, schema, language) 
    : propField;

  // Memoize field to prevent unnecessary re-renders of children
  const field = React.useMemo(() => ({
    ...translatedField,
    properties: translatedField.properties || {},
    validation: translatedField.validation || {}
  }), [translatedField]);

  const isReadOnly = readOnly || !!(field.logic?.readonlyWhenCalculated && (
    (field.logic?.computed && field.logic.computed.trim().length > 0) || 
    (field.logic?.calculatedValue && field.logic.calculatedValue.trim().length > 0)
  ));

  const handleFieldChange = (newValue: any) => {
    if (field.scripts?.onChange) {
      try {
        const fn = new Function('value', 'field', 'submission', 'onChange', field.scripts.onChange);
        fn(newValue, field, submission, onChange);
      } catch (e) {
        console.error('Error executing onChange script:', e);
        onChange(newValue);
      }
    } else {
      onChange(newValue);
    }
  };

  const handleFieldFocus = () => {
    if (field.scripts?.onFocus) {
      try {
        const fn = new Function('field', 'submission', field.scripts.onFocus);
        fn(field, submission);
      } catch (e) {
        console.error('Error executing onFocus script:', e);
      }
    }
  };

  const definition = fieldRegistrySystem.get(field.type);
  const FieldComponent = definition?.component;
  const labelPosition = field.properties?.labelPosition || 'top';
  // Ensure max-width is 100% to prevent overflow on mobile
  const containerStyles = field.properties?.width 
    ? { width: field.properties.width, maxWidth: '100%' } 
    : { width: '100%' };

  const renderLabel = () => {
    // Layout fields like disclosure handle their own labels
    if (field.properties?.hideLabel || field.type === 'disclosure') return null;
    
    const labelText = substituteVariables(String(field.label || ''), submission);

    return (
      <label 
        className={cn(
          "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
          // Mobile: Stack label (w-full, mb-2). Desktop: Side label (w-1/3, mr-4) if position is left
          labelPosition === 'left' 
            ? "w-full md:w-1/3 mb-2 md:mb-0 md:pt-2 md:mr-4 block md:inline-block" 
            : "mb-2 block",
          field.required && "after:content-['*'] after:ml-0.5 after:text-red-500"
        )}
        dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(labelText) }}
      />
    );
  };

  const renderDescription = () => {
    if ((!field.helpText && !field.description) || field.type === 'disclosure') return null;
    const descText = substituteVariables(String(field.helpText || field.description || ''), submission);
    return (
      <p 
        className="text-sm text-muted-foreground mb-2"
        dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(descText) }}
      />
    );
  };

  const renderInput = () => {
    // "Hide input" is a generic property (Basic Settings, any field type) - a native
    // field has no built-in "value only, no control" mode of its own, so the wrapper
    // renders one uniformly here instead. Plugins keep deciding for themselves (e.g. the
    // QR Code plugin still wants to show an image, not plain text), so this only takes
    // over for fields with a real registry component.
    if (FieldComponent && field.properties?.hideInput) {
      const resolvedValue = value !== undefined && value !== null && value !== '' ? value : field.defaultValue;
      const displayValue = substituteVariables(String(resolvedValue ?? ''), submission);
      return (
        <div className="text-sm text-foreground py-2 min-h-[2.5rem] flex items-center" style={containerStyles}>
          {displayValue ? (
            <span dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(displayValue) }} />
          ) : (
            <span className="text-muted-foreground italic">No default value set</span>
          )}
        </div>
      );
    }

    if (!FieldComponent) {
       // Check if it's a plugin
       const plugin = plugins.find(p => p.key === field.type);
       if (plugin) {
         return (
           <PluginFieldRenderer 
             field={field} 
             plugin={plugin} 
             value={value} 
             onChange={handleFieldChange}
             readOnly={isReadOnly}
           />
         );
       }

       // Basic fallback for unknown types
       const placeholder = substituteVariables(field.placeholder || '', submission);
       const baseClasses = `w-full px-3 py-2 border border-input rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-colors duration-200 bg-background text-foreground placeholder:text-muted-foreground text-base md:text-sm disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed ${field.customCss || ''}`;
       
       return (
          <div className="bg-muted border border-input rounded-lg p-4 text-center text-muted-foreground" style={containerStyles}>
            <p className="text-sm">Field type "{field.type}" not supported</p>
          </div>
       );
    }

    return (
      <FieldComponent
        field={field}
        schema={schema}
        value={value}
        onChange={handleFieldChange}
        onFocus={handleFieldFocus}
        onFieldChange={onFieldChange}
        isReadOnly={isReadOnly}
        submission={submission}
        validationErrors={validationErrors}
      />
    );
  };

  // Special handling for non-input fields (Layout fields)
  if (['spacer', 'divider', 'disclosure'].includes(field.type)) {
    return (
      <div id={`form-field-${field.id}`} className={field.customCss} style={containerStyles}>
        {renderInput()}
      </div>
    );
  }

  return (
    // Stable id so the Summary field can scroll/focus a visitor straight to this field.
    <div id={`form-field-${field.id}`} className={field.customCss} style={containerStyles}>
      {labelPosition === 'left' ? (
        <div className="flex flex-col md:flex-row md:items-start">
          {renderLabel()}
          <div className="flex-1 min-w-0 w-full">
            {renderDescription()}
            {renderInput()}
          </div>
        </div>
      ) : (
        <>
          {renderLabel()}
          {renderDescription()}
          {renderInput()}
        </>
      )}
      {validationErrors.length > 0 && (
        <div className="mt-1 space-y-1">
          {validationErrors.map((error, index) => (
            <p 
              key={index} 
              className="text-xs text-destructive"
              dangerouslySetInnerHTML={{ __html: sanitizeFormHtml(substituteVariables(error, submission)) }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

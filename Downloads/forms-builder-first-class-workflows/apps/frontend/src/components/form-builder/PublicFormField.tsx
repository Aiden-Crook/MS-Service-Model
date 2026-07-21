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

import DOMPurify from 'dompurify';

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
}

const sanitizeConfig = {
  ADD_TAGS: ['canvas', 'iframe', 'embed', 'object', 'script'],
  ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling']
};

export function PublicFormField({ field: propField, value, onChange, submission, validationErrors = [], readOnly = false, language, schema, onFieldChange }: PublicFormFieldProps) {
  const pluginContext = usePluginsOptional();
  const plugins = pluginContext?.plugins || [];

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
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(labelText, sanitizeConfig) }}
      />
    );
  };

  const renderDescription = () => {
    if ((!field.helpText && !field.description) || field.type === 'disclosure') return null;
    const descText = substituteVariables(String(field.helpText || field.description || ''), submission);
    return (
      <p 
        className="text-sm text-muted-foreground mb-2"
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(descText, sanitizeConfig) }}
      />
    );
  };

  const renderInput = () => {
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
      <div className={field.customCss} style={containerStyles}>
        {renderInput()}
      </div>
    );
  }

  return (
    <div className={field.customCss} style={containerStyles}>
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
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(substituteVariables(error, submission), sanitizeConfig) }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

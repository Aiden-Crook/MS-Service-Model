'use client';

import React from 'react';
import { useFormContext, Controller } from 'react-hook-form';
import { FormField as FormFieldType, FormSchema } from '@/types/form-builder';
import { substituteVariables } from '@/utils/form-utils';
import { cn } from '@/lib/utils';
import { fieldRegistrySystem } from '@/lib/field-registry-system';
import { getTranslatedField } from '@/utils/form-translation';
import { useDebug } from '@/components/form-builder/DebugContext';
import DOMPurify from 'dompurify';

interface PublicFormFieldRHFProps {
  field: FormFieldType;
  readOnly?: boolean;
  language?: string;
  schema?: FormSchema;
  submission?: Record<string, any>; // For variable substitution
}

const sanitizeConfig = {
  ADD_TAGS: ['canvas', 'iframe', 'embed', 'object', 'script'],
  ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling']
};

export const PublicFormFieldRHF = React.memo(function PublicFormFieldRHF({
  field: propField,
  readOnly = false,
  language,
  schema,
  submission = {},
}: PublicFormFieldRHFProps) {
  const { control, setValue, formState: { errors } } = useFormContext();
  const { isEnabled } = useDebug();

  const handleFieldChange = (fieldId: string, value: any) => {
    // If the field being changed is the current field, use the standard onChange
    // This ensures consistency between manual calls and react-hook-form Controller
    if (fieldId === field.id) {
      setValue(fieldId, value, { shouldValidate: true, shouldDirty: true });
    } else {
      // For additional mappings or other side effects
      setValue(fieldId, value, { shouldValidate: true, shouldDirty: true });
    }
  };

  // Apply translation if language and schema are provided
  const translatedField = (language && schema)
    ? getTranslatedField(propField, schema, language)
    : propField;

  const field = {
    ...translatedField,
    properties: translatedField.properties || {},
    validation: translatedField.validation || {}
  };

  const isReadOnly = readOnly || !!(field.logic?.readonlyWhenCalculated && (
    (field.logic?.computed && field.logic.computed.trim().length > 0) ||
    (field.logic?.calculatedValue && field.logic.calculatedValue.trim().length > 0)
  ));

  const definition = fieldRegistrySystem.get(field.type);
  const FieldComponent = definition?.component;
  const labelPosition = field.properties?.labelPosition || 'top';
  // Ensure max-width is 100% to prevent overflow on mobile
  const containerStyles = field.properties?.width 
    ? { width: field.properties.width, maxWidth: '100%' } 
    : { width: '100%' };

  const renderLabel = () => {
    if (field.properties?.hideLabel || field.type === 'disclosure') return null;

    return (
      <label
        htmlFor={field.id}
        className={cn(
          "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70",
          // Mobile: Stack label (w-full, mb-2). Desktop: Side label (w-1/3, mr-4) if position is left
          labelPosition === 'left' 
            ? "w-full md:w-1/3 mb-2 md:mb-0 md:pt-2 md:mr-4 block md:inline-block" 
            : "mb-2 block",
          field.required && "after:content-['*'] after:ml-0.5 after:text-red-500"
        )}
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(substituteVariables(field.label || '', submission), sanitizeConfig) }}
      />
    );
  };

  const renderDescription = () => {
    if ((!field.helpText && !field.description) || field.type === 'disclosure') return null;
    return (
      <p 
        className="text-sm text-muted-foreground mb-2"
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(substituteVariables(field.helpText || field.description || '', submission), sanitizeConfig) }}
      />
    );
  };

  const renderInput = () => {
    if (!FieldComponent) {
       return (
          <div className="bg-muted border border-input rounded-lg p-4 text-center text-muted-foreground" style={containerStyles}>
            <p className="text-sm">Field type "{field.type}" not supported</p>
          </div>
       );
    }

    // Special handling for non-input fields
    if (['spacer', 'divider', 'disclosure'].includes(field.type)) {
        return (
             <FieldComponent
                field={field}
                schema={schema}
                value={null}
                onChange={() => {}}
                isReadOnly={true}
                submission={submission}
                validationErrors={[]}
              />
        );
    }

    // Special handling for nested errors (fullname, address)
    const fieldError = errors[field.id];
    let validationErrors: string[] | Record<string, string> = [];
    
    if (fieldError) {
      if (fieldError.message) {
        validationErrors = [fieldError.message as string];
      } else if (typeof fieldError === 'object') {
        // Handle nested errors for fullname, address, etc.
        const nestedErrors: Record<string, string> = {};
        Object.entries(fieldError).forEach(([key, err]: [string, any]) => {
          if (err?.message) {
            nestedErrors[key] = err.message;
          }
        });
        validationErrors = nestedErrors;
      }
    }

    return (
      <Controller
        name={field.id}
        control={control}
        render={({ field: { onChange, value, onBlur, ref } }) => (
          <FieldComponent
            field={field}
            schema={schema}
            value={value}
            onChange={onChange}
            onFieldChange={handleFieldChange}
            onBlur={onBlur}
            isReadOnly={isReadOnly}
            submission={submission}
            validationErrors={validationErrors}
          />
        )}
      />
    );
  };

  // Special handling for nested errors (fullname, address)
  const fieldError = errors[field.id];
  let displayErrorMessage: string | null = null;
  
  if (fieldError) {
    if (fieldError.message) {
      displayErrorMessage = fieldError.message as string;
    } else if (typeof fieldError === 'object') {
      // Show first nested error message
      const firstError: any = Object.values(fieldError).find((err: any) => err?.message);
      if (firstError) {
        displayErrorMessage = firstError.message;
      }
    }
  }

  const showGeneralError = displayErrorMessage && !['address', 'location'].includes(field.type);

  return (
    <div className={cn(field.customCss, "form-field-container", isEnabled && "relative ring-1 ring-blue-300/50 p-1 rounded hover:ring-blue-400 transition-all")} style={containerStyles}>
      {isEnabled && (
        <div className="absolute top-0 right-0 z-10 bg-blue-50/90 text-blue-700 text-[9px] px-1.5 py-0.5 rounded-bl shadow-sm pointer-events-none font-mono border-l border-b border-blue-100">
          {field.id} <span className="text-blue-300">|</span> {field.type}
        </div>
      )}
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
      {showGeneralError && (
        <p 
          className="text-[0.8rem] font-medium text-destructive mt-2"
          dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(displayErrorMessage || '', sanitizeConfig) }}
        />
      )}
    </div>
  );
});

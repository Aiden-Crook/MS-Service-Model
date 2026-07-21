'use client';

import { FormField as FormFieldType } from '@/types/form-builder';
import { cn } from '@/lib/utils';
import { fieldRegistrySystem } from '@/lib/field-registry-system';
import { Type } from 'lucide-react';
import DOMPurify from 'dompurify';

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

const sanitizeConfig = {
  ADD_TAGS: ['canvas', 'iframe', 'embed', 'object', 'script'],
  ADD_ATTR: ['allow', 'allowfullscreen', 'frameborder', 'scrolling']
};

export function FormField({ field: propField, isSelected, isPreview, validationErrors = [], showValidation = true, submission, onSelect, fieldId }: FormFieldProps) {
  // Ensure properties exists to prevent runtime errors
  const field = {
    ...propField,
    properties: propField.properties || {},
    validation: propField.validation || {}
  };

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
          "text-sm font-medium leading-none mb-2 block cursor-pointer",
          field.required && "after:content-['*'] after:ml-0.5 after:text-red-500"
        )}
        onClick={(e) => {
          e.stopPropagation();
          onSelect?.('field', fieldId || field.id);
        }}
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(field.label || '', sanitizeConfig) }}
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
        dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(field.helpText || field.description || '', sanitizeConfig) }}
      />
    );
  };

  const renderFieldInput = () => {
    if (!FieldComponent) {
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

  return (
    <div className="w-full" style={containerStyles}>
       {renderLabel()}
       {renderDescription()}
       {renderFieldInput()}
       {renderChildren()}
    </div>
  );
}

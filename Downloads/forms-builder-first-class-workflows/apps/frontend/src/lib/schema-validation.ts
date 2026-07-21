import { FormSchema, FormPage, FormSection, FormColumn, FormField } from '@/types/form-builder';

export interface SchemaValidationError {
  type: 'error' | 'warning';
  message: string;
  elementId?: string;
  location?: string; // e.g., "Page 1 > Section 'Main'"
}

export const validateSchemaStructure = (schema: FormSchema): SchemaValidationError[] => {
  const errors: SchemaValidationError[] = [];
  const fieldNames = new Set<string>();
  const fieldIds = new Set<string>();

  if (!schema.pages || schema.pages.length === 0) {
    errors.push({
      type: 'error',
      message: 'Form must have at least one page.'
    });
    return errors;
  }

  schema.pages.forEach((page, pageIndex) => {
    if (!page.sections || page.sections.length === 0) {
      errors.push({
        type: 'warning',
        message: `Page "${page.name || `Page ${pageIndex + 1}`}" has no sections.`,
        elementId: page.id,
        location: `Page: ${page.name}`
      });
    }

    page.sections.forEach((section, sectionIndex) => {
      const sectionLocation = `Page: ${page.name} > Section: ${section.name}`;

      if (!section.columns || section.columns.length === 0) {
        // Check if it's a legacy section with direct fields (should be migrated, but handle gracefully)
        if (!(section as any).fields || (section as any).fields.length === 0) {
           // Empty section
        }
      }

      section.columns?.forEach((column, columnIndex) => {
        const columnLocation = `${sectionLocation} > Column ${columnIndex + 1}`;

        column.fields?.forEach((field, fieldIndex) => {
          const fieldLocation = `${columnLocation} > Field: ${field.label || field.name}`;

          // 1. Check for Duplicate Names
          if (field.name) {
            if (fieldNames.has(field.name)) {
              errors.push({
                type: 'error',
                message: `Duplicate field name detected: "${field.name}". Field names must be unique.`,
                elementId: field.id,
                location: fieldLocation
              });
            } else {
              fieldNames.add(field.name);
            }
          } else {
             errors.push({
                type: 'error',
                message: `Field is missing a name property.`,
                elementId: field.id,
                location: fieldLocation
              });
          }

          // 2. Check for Duplicate IDs
          if (field.id) {
             if (fieldIds.has(field.id)) {
                 // This is a critical system error, usually AI hallucinations reuse IDs
                 errors.push({
                    type: 'error',
                    message: `Duplicate field ID detected: "${field.id}".`,
                    elementId: field.id,
                    location: fieldLocation
                  });
             } else {
                 fieldIds.add(field.id);
             }
          }

          // 3. Check for Missing Labels
          if (!field.label && field.type !== 'spacer' && field.type !== 'divider') {
            errors.push({
              type: 'warning',
              message: `Field "${field.name}" is missing a label.`,
              elementId: field.id,
              location: fieldLocation
            });
          }

          // 4. Check for Missing Options in Choice Fields
          if (['select', 'radio', 'checkbox', 'multiselect'].includes(field.type)) {
            if (!field.properties?.options || field.properties.options.length === 0) {
              errors.push({
                type: 'error',
                message: `Field "${field.label || field.name}" (${field.type}) requires at least one option.`,
                elementId: field.id,
                location: fieldLocation
              });
            }
          }
        });
      });
    });
  });

  return errors;
};

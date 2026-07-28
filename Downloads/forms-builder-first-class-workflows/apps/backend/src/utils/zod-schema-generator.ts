import { z } from 'zod';

// A data-source-bound field (select/multiselect/radio/lookup/datasource) can be configured to
// store the whole matched record (storeWholeObject) and/or capture extra selected columns as
// { value, answers } (additionalMappings) instead of a plain primitive. Shared so every field
// type that can carry a dataSource.mapping validates the shape it will actually submit.
function buildMappingAwareBaseSchema(mapping: any): z.ZodTypeAny {
  const storeWholeObject = mapping?.storeWholeObject;
  const additionalMappings = mapping?.additionalMappings;
  const hasAnswers = additionalMappings && Array.isArray(additionalMappings) && additionalMappings.length > 0;

  let baseSchema: z.ZodTypeAny = storeWholeObject ? z.any() : z.string();

  if (hasAnswers) {
    baseSchema = z.object({
      value: baseSchema,
      answers: z.array(z.any())
    });
  }

  return baseSchema;
}

/**
 * Generates a Zod schema from a form schema for validation.
 * This should match the frontend implementation exactly to ensure consistency.
 *
 * @param schema The form schema containing pages, sections, columns, and fields
 * @returns A Zod object schema for the form submission data
 */
export function generateZodSchema(schema: any) {
  const shape: Record<string, z.ZodTypeAny> = {};

  const processField = (field: any) => {
    let fieldSchema: z.ZodTypeAny;

    // Handle Additional Mappings (lookup field answers)
    if (field.type === 'lookup' || field.type === 'datasource') {
      const additionalMappings = field.properties?.dataSource?.mapping?.additionalMappings;
      if (additionalMappings && Array.isArray(additionalMappings)) {
        additionalMappings.forEach((mapping: any) => {
          if (mapping.target && !shape[mapping.target]) {
            // Add a schema entry for the target if it doesn't exist yet
            shape[mapping.target] = z.any().optional();
          }
        });
      }
    }

    const dataSourceMapping = field.properties?.dataSource?.mapping;
    const hasDataSourceMapping = !!(dataSourceMapping?.storeWholeObject ||
      (dataSourceMapping?.additionalMappings && dataSourceMapping.additionalMappings.length > 0));

    switch (field.type) {
      case 'text':
      case 'textarea':
      case 'rich_text':
      case 'email':
      case 'phone':
      case 'password':
      case 'url':
      case 'hidden':
      case 'signature':
        fieldSchema = z.string();
        if (field.type === 'email') fieldSchema = (fieldSchema as z.ZodString).email(field.validation?.message);
        if (field.type === 'url') fieldSchema = (fieldSchema as z.ZodString).url(field.validation?.message);
        if (field.validation?.minLength) fieldSchema = (fieldSchema as z.ZodString).min(field.validation.minLength, field.validation?.message);
        if (field.validation?.maxLength) fieldSchema = (fieldSchema as z.ZodString).max(field.validation.maxLength, field.validation?.message);
        if (field.validation?.pattern) fieldSchema = (fieldSchema as z.ZodString).regex(new RegExp(field.validation.pattern), field.validation?.message);
        break;

      case 'select':
      case 'radio':
        if (hasDataSourceMapping) {
          fieldSchema = buildMappingAwareBaseSchema(dataSourceMapping);
        } else {
          fieldSchema = z.string();
          if (field.validation?.minLength) fieldSchema = (fieldSchema as z.ZodString).min(field.validation.minLength, field.validation?.message);
          if (field.validation?.maxLength) fieldSchema = (fieldSchema as z.ZodString).max(field.validation.maxLength, field.validation?.message);
          if (field.validation?.pattern) fieldSchema = (fieldSchema as z.ZodString).regex(new RegExp(field.validation.pattern), field.validation?.message);
        }
        break;

      case 'number':
      case 'rating':
      case 'slider':
      case 'range':
      case 'calculation':
        fieldSchema = z.coerce.number();
        if (field.validation?.min !== undefined) fieldSchema = (fieldSchema as z.ZodNumber).min(field.validation.min, field.validation?.message);
        if (field.validation?.max !== undefined) fieldSchema = (fieldSchema as z.ZodNumber).max(field.validation.max, field.validation?.message);
        break;

      // 'checkbox' is a checkbox GROUP (array of selected option values). 'switch' is the
      // single boolean toggle. These are distinct field types and must not share a schema
      // shape: an array value validated as z.boolean() always fails.
      case 'checkbox':
        fieldSchema = z.array(z.string());
        break;

      case 'switch':
        fieldSchema = z.boolean();
        break;

      case 'lookup':
      case 'datasource': {
        const allowMultiple = field.properties?.dataSource?.allowMultiple;
        const baseSchema = buildMappingAwareBaseSchema(dataSourceMapping);
        fieldSchema = allowMultiple ? z.array(baseSchema) : baseSchema;
        break;
      }

      case 'date':
        fieldSchema = z.coerce.date();
        if (field.validation?.minDate) {
          const minDate = new Date(field.validation.minDate);
          fieldSchema = (fieldSchema as z.ZodDate).min(minDate, field.validation?.message || `Date must be after ${field.validation.minDate}`);
        }
        if (field.validation?.maxDate) {
          const maxDate = new Date(field.validation.maxDate);
          fieldSchema = (fieldSchema as z.ZodDate).max(maxDate, field.validation?.message || `Date must be before ${field.validation.maxDate}`);
        }
        break;

      case 'multiselect':
        if (hasDataSourceMapping) {
          fieldSchema = z.array(buildMappingAwareBaseSchema(dataSourceMapping));
        } else {
          fieldSchema = z.array(z.string());
          if (field.validation?.min) fieldSchema = (fieldSchema as z.ZodArray<any>).min(field.validation.min, field.validation?.message);
          if (field.validation?.max) fieldSchema = (fieldSchema as z.ZodArray<any>).max(field.validation.max, field.validation?.message);
        }
        break;

      case 'file':
        fieldSchema = z.any(); // File handling is usually custom
        break;

      case 'address':
      case 'location':
        fieldSchema = z.object({
          street: z.string().min(1, 'Street is required'),
          city: z.string().min(1, 'City is required'),
          state: z.string().min(1, 'State is required'),
          zip: z.string().min(1, 'Zip/Postal code is required'),
          country: z.string().min(1, 'Country is required'),
        });
        break;

      case 'section':
      case 'group':
         if (field.children && Array.isArray(field.children)) {
             field.children.forEach(processField);
         }
         fieldSchema = z.any(); 
         break;

      default:
        fieldSchema = z.any();
    }

    // Handle Required
    // Fields with an active dataSource mapping submit a dynamically-shaped value (z.any() /
    // { value, answers }) rather than a plain string/array, so the string/array-specific
    // required refinements below can't apply to them — same treatment 'lookup'/'datasource'
    // already got. Data is still captured; it's just not enforced-required at this layer.
    if (field.required && !hasDataSourceMapping) {
       const requiredMessage = field.validation?.message || 'This field is required';

       if (['text', 'textarea', 'rich_text', 'email', 'phone', 'password', 'url', 'hidden', 'signature', 'select', 'radio'].includes(field.type)) {
           fieldSchema = (fieldSchema as z.ZodString).min(1, { message: requiredMessage });
       } else if (field.type === 'multiselect' || field.type === 'checkbox') {
           fieldSchema = (fieldSchema as z.ZodArray<any>).min(1, { message: requiredMessage });
       } else if (field.type === 'switch') {
           fieldSchema = z.boolean().refine(val => val === true, { message: requiredMessage });
       }
    } else if (!field.required) {
      if (field.type === 'address' || field.type === 'location') {
          fieldSchema = (fieldSchema as z.ZodObject<any>).partial().optional();
      } else {
          fieldSchema = fieldSchema.optional().or(z.literal(''));
      }
    }

    // Only add to shape if it's a data-holding field
    // Keyed by field.name: that's the key real submission data is actually built with —
    // field.id is an internal builder identifier, never a key in submitted data.
    if (!['section', 'group', 'label', 'divider', 'spacer', 'button', 'disclosure'].includes(field.type)) {
        shape[field.name] = fieldSchema;
    }
  };

  if (schema.pages && Array.isArray(schema.pages)) {
    schema.pages.forEach((page: any) => {
      if (page.sections && Array.isArray(page.sections)) {
        page.sections.forEach((section: any) => {
          if (section.columns && Array.isArray(section.columns)) {
            section.columns.forEach((column: any) => {
              if (column.fields && Array.isArray(column.fields)) {
                column.fields.forEach((field: any) => {
                   processField(field);
                });
              }
            });
          }
        });
      }
    });
  }

  return z.object(shape);
}

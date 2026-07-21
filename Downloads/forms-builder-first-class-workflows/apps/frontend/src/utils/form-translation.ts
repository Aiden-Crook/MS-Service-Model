import { FormSchema, FormField } from '@/types/form-builder';

/**
 * Hook/Utility to get the translated label, placeholder, and help text for a field.
 * If no translation is found for the current language, it falls back to the field's default values.
 */
export function getTranslatedField(
  field: FormField, 
  schema: FormSchema, 
  language?: string
): FormField {
  if (!language || !schema.translations || !schema.translations[language]) {
    return field;
  }

  const translation = schema.translations[language][field.id];
  if (!translation) {
    return field;
  }

  return {
    ...field,
    label: translation.label || field.label,
    placeholder: translation.placeholder || field.placeholder,
    helpText: translation.helpText || field.helpText,
    // Note: We could also handle options translation here if we structured it that way
    // properties: {
    //   ...field.properties,
    //   options: translation.options ? ... : field.properties.options
    // }
  };
}

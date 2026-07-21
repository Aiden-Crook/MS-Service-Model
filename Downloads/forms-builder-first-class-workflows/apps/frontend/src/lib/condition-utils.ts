import { FormSchema } from '@/types/form-builder';

export const findFieldNameById = (schema: FormSchema, id: string): string | undefined => {
  if (!schema || !schema.pages || !Array.isArray(schema.pages)) return undefined;
  
  try {
    for (let pageIndex = 0; pageIndex < schema.pages.length; pageIndex++) {
      const page = schema.pages[pageIndex];
      if (!page || !page.sections || !Array.isArray(page.sections)) continue;
      
      for (let sectionIndex = 0; sectionIndex < page.sections.length; sectionIndex++) {
        const section = page.sections[sectionIndex];
        if (!section || !section.columns || !Array.isArray(section.columns)) continue;
        
        for (let columnIndex = 0; columnIndex < section.columns.length; columnIndex++) {
          const column = section.columns[columnIndex];
          if (!column || !column.fields || !Array.isArray(column.fields)) continue;
          
          const field = column.fields.find(f => f && f.id === id);
          if (field && field.name) return field.name;
        }
      }
    }
  } catch (error) {
    console.error('Error finding field name by ID:', error);
  }
  return undefined;
};

export const checkConditions = (conditions: any[], data: Record<string, any>, schema?: FormSchema): boolean => {
  if (!conditions || !Array.isArray(conditions) || conditions.length === 0) return true;
  if (!data || typeof data !== 'object') return true;

  try {
    // Check each group
    return conditions.every(group => {
      if (!group || typeof group !== 'object') return true;
      
      const { operator, rules } = group;
      
      if (!rules || !Array.isArray(rules) || rules.length === 0) return true;

      // Check rules within the group
      const checkRule = (rule: any) => {
        if (!rule || typeof rule !== 'object' || !rule.field || !rule.operator) {
          return true; // Invalid rule, skip it
        }
        
        try {
          // Resolve field name from ID if possible, otherwise assume it's already a name
          const fieldName = schema ? (findFieldNameById(schema, rule.field) || rule.field) : rule.field;
          const fieldValue = data[fieldName];
          const conditionValue = rule.value;

          // Normalize values for comparison
          const normalize = (val: any) => {
             if (val === null || val === undefined) return '';
             try {
               return String(val);
             } catch {
               return '';
             }
          };

          const valStr = normalize(fieldValue);
          const condStr = normalize(conditionValue);
          const valLower = valStr.toLowerCase();
          const condLower = condStr.toLowerCase();

          switch (rule.operator) {
            case 'equals':
            case 'equal':
              return valStr === condStr;
            case 'not_equals':
            case 'not_equal':
              return valStr !== condStr;
            case 'contains':
              return valLower.includes(condLower);
            case 'not_contains':
              return !valLower.includes(condLower);
            case 'starts_with':
              return valLower.startsWith(condLower);
            case 'ends_with':
              return valLower.endsWith(condLower);
            case 'greater_than':
              return Number(fieldValue) > Number(conditionValue);
            case 'less_than':
              return Number(fieldValue) < Number(conditionValue);
            case 'greater_equal':
              return Number(fieldValue) >= Number(conditionValue);
            case 'less_equal':
              return Number(fieldValue) <= Number(conditionValue);
            case 'is_empty':
              return !fieldValue || fieldValue === '' || (Array.isArray(fieldValue) && fieldValue.length === 0);
            case 'is_not_empty':
              return !!fieldValue && fieldValue !== '' && (!Array.isArray(fieldValue) || fieldValue.length > 0);
            default:
              return false;
          }
        } catch (error) {
          console.error('Error checking rule:', error, rule);
          return true; // On error, show the field
        }
      };

      if (operator === 'or') {
        return rules.some(checkRule);
      } else {
        return rules.every(checkRule);
      }
    });
  } catch (error) {
    console.error('Error checking conditions:', error);
    return true; // On error, show the field
  }
};

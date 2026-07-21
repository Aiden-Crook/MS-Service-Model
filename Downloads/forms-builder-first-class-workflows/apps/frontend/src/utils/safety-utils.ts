/**
 * Enterprise-grade safety utilities to prevent crashes
 */

/**
 * Safely parse JSON with fallback
 */
export function safeJsonParse<T = any>(json: string, fallback: T): T {
  if (!json || typeof json !== 'string') return fallback;
  
  try {
    return JSON.parse(json);
  } catch (error) {
    console.error('JSON parse error:', error);
    return fallback;
  }
}

/**
 * Safely access nested object properties
 */
export function safeGet<T = any>(obj: any, path: string, fallback?: T): T | undefined {
  if (!obj || typeof obj !== 'object') return fallback;
  
  try {
    const keys = path.split('.');
    let current = obj;
    
    for (const key of keys) {
      if (current === null || current === undefined) return fallback;
      current = current[key];
    }
    
    return current === undefined ? fallback : current;
  } catch (error) {
    console.error('Safe get error:', error);
    return fallback;
  }
}

/**
 * Safely execute array operations
 */
export function safeArrayOperation<T, R>(
  array: T[] | null | undefined,
  operation: (arr: T[]) => R,
  fallback: R
): R {
  if (!Array.isArray(array)) return fallback;
  
  try {
    return operation(array);
  } catch (error) {
    console.error('Array operation error:', error);
    return fallback;
  }
}

/**
 * Safely execute a function with error handling
 */
export function safeExecute<T>(
  fn: () => T,
  fallback: T,
  errorMessage?: string
): T {
  try {
    return fn();
  } catch (error) {
    if (errorMessage) {
      console.error(errorMessage, error);
    } else {
      console.error('Safe execute error:', error);
    }
    return fallback;
  }
}

/**
 * Validate form schema structure
 */
export function validateFormSchema(schema: any): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  if (!schema || typeof schema !== 'object') {
    errors.push('Schema must be an object');
    return { valid: false, errors };
  }
  
  if (!schema.pages || !Array.isArray(schema.pages)) {
    errors.push('Schema must have a pages array');
    return { valid: false, errors };
  }
  
  if (schema.pages.length === 0) {
    errors.push('Schema must have at least one page');
  }
  
  // Validate each page
  schema.pages.forEach((page: any, pageIndex: number) => {
    if (!page || typeof page !== 'object') {
      errors.push(`Page ${pageIndex} is invalid`);
      return;
    }
    
    if (!page.sections || !Array.isArray(page.sections)) {
      errors.push(`Page ${pageIndex} must have a sections array`);
      return;
    }
    
    // Validate each section
    page.sections.forEach((section: any, sectionIndex: number) => {
      if (!section || typeof section !== 'object') {
        errors.push(`Page ${pageIndex}, Section ${sectionIndex} is invalid`);
        return;
      }
      
      if (!section.columns || !Array.isArray(section.columns)) {
        errors.push(`Page ${pageIndex}, Section ${sectionIndex} must have a columns array`);
        return;
      }
      
      // Validate each column
      section.columns.forEach((column: any, columnIndex: number) => {
        if (!column || typeof column !== 'object') {
          errors.push(`Page ${pageIndex}, Section ${sectionIndex}, Column ${columnIndex} is invalid`);
          return;
        }
        
        if (!column.fields || !Array.isArray(column.fields)) {
          errors.push(`Page ${pageIndex}, Section ${sectionIndex}, Column ${columnIndex} must have a fields array`);
        }
      });
    });
  });
  
  return {
    valid: errors.length === 0,
    errors
  };
}

/**
 * Deep clone with error handling
 */
export function safeDeepClone<T>(obj: T): T | null {
  if (obj === null || obj === undefined) return null;
  
  try {
    return JSON.parse(JSON.stringify(obj));
  } catch (error) {
    console.error('Deep clone error:', error);
    return null;
  }
}

/**
 * Sanitize field name to prevent variable conflicts
 */
export function sanitizeFieldName(name: string): string {
  if (!name || typeof name !== 'string') return 'field';
  
  // Reserved JavaScript keywords and common loop variables
  const reserved = ['i', 'j', 'k', 'x', 'y', 'z', 'var', 'let', 'const', 'function', 'return', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue', 'try', 'catch', 'throw', 'new', 'this', 'typeof', 'instanceof', 'delete', 'void', 'yield', 'await', 'async', 'class', 'extends', 'super', 'import', 'export', 'default'];
  
  const sanitized = name.trim().toLowerCase();
  
  if (reserved.includes(sanitized)) {
    return `field_${sanitized}`;
  }
  
  return name;
}

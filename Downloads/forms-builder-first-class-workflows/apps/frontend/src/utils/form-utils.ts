
import { FormColumn, FormWorkflow } from '@/types/form-builder';

/**
 * Form utility functions for variable substitution and expression evaluation
 */

// A page is "gated" purely by whether some enabled workflow's trigger targets it (trigger:
// page_complete, config.pageId) — there is no separate stored config on the page itself.
export const findPageGateWorkflows = (workflows: FormWorkflow[] | undefined, pageId: string): FormWorkflow[] => {
  if (!workflows) return [];
  return workflows.filter(w =>
    w.enabled !== false &&
    w.trigger?.type === 'page_complete' &&
    w.trigger?.config?.pageId === pageId
  );
};

// Helper to group columns by row ID
export const groupColumnsByRow = (columns: FormColumn[]) => {
  // Safety check for backwards compatibility
  if (!columns || !Array.isArray(columns)) {
    return [];
  }

  const groups: Record<string, FormColumn[]> = {};
  
  // Default fallback if no rowId
  columns.forEach((col, index) => {
    const rId = col.rowId || 'row-default';
    if (!groups[rId]) groups[rId] = [];
    // Ensure order exists, fallback to index for backwards compatibility
    const columnWithOrder = {
      ...col,
      order: col.order !== undefined ? col.order : index
    };
    groups[rId].push(columnWithOrder);
  });

  // Determine row order based on minimum column order (or creation time if orders are messy)
  const sortedRowIds = Object.keys(groups).sort((a, b) => {
    const ordersA = groups[a].map(c => c.order !== undefined ? c.order : 0);
    const ordersB = groups[b].map(c => c.order !== undefined ? c.order : 0);
    const minA = ordersA.length > 0 ? Math.min(...ordersA) : 0;
    const minB = ordersB.length > 0 ? Math.min(...ordersB) : 0;
    // If orders are same (e.g. 0), use creation time or id string as tiebreaker
    if (minA === minB) return a.localeCompare(b);
    return minA - minB;
  });

  return sortedRowIds.map(rowId => ({
    id: rowId,
    columns: groups[rowId].sort((a, b) => {
      const orderA = a.order !== undefined ? a.order : 0;
      const orderB = b.order !== undefined ? b.order : 0;
      return orderA - orderB;
    })
  }));
};

// Helper to get column style based on width
export const getColumnStyle = (width: string | undefined) => {
  if (!width || width === '1fr' || width === 'auto') {
    return { flex: '1 1 0%', minWidth: '150px' };
  }
  if (width.endsWith('%')) {
    return { flex: `0 0 ${width}`, maxWidth: width };
  }
  if (width.endsWith('px')) {
    return { flex: `0 0 ${width}` };
  }
  return { flex: '1 1 0%' };
};

// Helper to get value from nested object using dot notation
const getNestedValue = (obj: any, path: string) => {
  if (!path || !obj) return undefined;
  
  const parts = path.split('.');
  let current = obj;
  
  for (const part of parts) {
    if (current === null || current === undefined || typeof current !== 'object') {
      return undefined;
    }
    current = current[part];
  }
  
  return current;
};

// Helper to format complex values (fullname, address) for display
export const formatValue = (value: any): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number') return String(value);
  if (typeof value === 'boolean') return String(value);
  
  if (typeof value === 'object') {
    // Address handling
    if (value.street || value.city) {
      return [
        value.street,
        value.address2,
        value.city,
        value.state,
        value.zip,
        value.country
      ].filter(Boolean).join(', ');
    }

    // Common label properties for objects
    if (value.name) return formatValue(value.name);
    if (value.label) return formatValue(value.label);
    if (value.title) return formatValue(value.title);
    if (value.displayName) return formatValue(value.displayName);
    if (value.text) return formatValue(value.text);

    // Array handling
    if (Array.isArray(value)) {
      if (value.length === 0) return '[]';
      return value.map(v => formatValue(v)).join(', ');
    }

    try {
      // If it's a plain object with no obvious label, stringify it
      const stringified = JSON.stringify(value);
      if (stringified === '{}' && Object.keys(value).length === 0) {
        return '{}';
      }
      return stringified;
    } catch {
      return '[Object]';
    }
  }
  
  return String(value);
};

// Helper to substitute {{variable}} patterns in text
export function substituteVariables(text: string, data: Record<string, any> = {}): string {
  if (!text) return '';
  
  return text.replace(/\{\{\s*([^}]+)\s*\}\}/g, (match, variableName) => {
    const key = variableName.trim();
    let value = getNestedValue(data, key);
    
    // Fallback to slugified key (SmartIQ style matching)
    if (value === undefined && !key.includes('.')) {
        const slug = key.toLowerCase().replace(/[^a-z0-9]+/g, '_');
        value = data[slug];
    }
    
    if (value === undefined || value === null) {
      return '';
    }
    
    return formatValue(value);
  });
}

// Helper to extract variable names from text
export function extractVariables(text: string): string[] {
  if (!text) return [];
  const matches = text.matchAll(/\{\{\s*([^}]+)\s*\}\}/g);
  return Array.from(matches, m => m[1].trim());
}

// Helper to evaluate calculation expressions
export function evaluateExpression(expression: string, data: Record<string, any> = {}): string | number | null {
  if (!expression) return null;

  try {
    // 1. Replace {{variable}} pattern
    let processedExpr = expression.replace(/\{\{\s*([^}]+)\s*\}\}/g, (match, variableName) => {
      const key = variableName.trim();
      let value = getNestedValue(data, key);
      
      // Fallback to slugified key
      if (value === undefined && !key.includes('.')) {
        const slug = key.toLowerCase().replace(/[^a-z0-9]+/g, '_');
        value = data[slug];
      }

      if (value === undefined || value === null) return '0';
      if (typeof value === 'number') return String(value);
      if (typeof value === 'string') {
        // Try to parse as number if it looks like one
        const num = parseFloat(value);
        return isNaN(num) ? '0' : String(num);
      }
      return '0';
    });

    // 2. Fallback: Replace known field names if used without braces (e.g. "field1 + field2")
    // We sort keys by length (descending) to avoid partial replacements of substrings
    // IMPORTANT: Skip single-letter variable names (i, j, k, etc.) to avoid conflicts
    const keys = Object.keys(data)
      .filter(key => key.length > 1) // Skip single-letter names
      .sort((a, b) => b.length - a.length);
    
    keys.forEach(key => {
      // Regex to match whole word, not inside quotes (simplified check)
      if (processedExpr.includes(key)) {
        const regex = new RegExp(`\\b${key}\\b`, 'g');
        processedExpr = processedExpr.replace(regex, () => {
          const value = data[key];
          if (value === undefined || value === null || value === '') return '0';
          if (typeof value === 'number') return value.toString();
          if (!isNaN(Number(value))) return value.toString();
          return `"${value}"`;
        });
      }
    });

    // Evaluate using a safer method with explicit data context
    // This prevents variable name conflicts with common loop variables
    // eslint-disable-next-line no-new-func
    const func = new Function('__data__', `
      with (__data__) {
        return ${processedExpr};
      }
    `);
    const result = func(data);

    if (typeof result === 'number') {
      // Round to 2 decimal places if it's a float to avoid 0.1 + 0.2 = 0.300000004 issues
      if (!Number.isInteger(result)) {
        return Math.round(result * 100) / 100;
      }
      return result;
    }
    return result;
  } catch (error) {
    // console.warn('Calculation error:', error);
    return null;
  }
}

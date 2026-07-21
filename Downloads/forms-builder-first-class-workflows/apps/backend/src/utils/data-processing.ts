
export const applyDataProcessing = (data: any[], config: any): any[] => {
  if (!Array.isArray(data)) return data;

  let result = [...data];

  // Apply Filters
  if (config.filters && Array.isArray(config.filters)) {
    result = result.filter(item => {
      return config.filters.every((filter: any) => {
        const itemValue = item[filter.field];
        const filterValue = filter.value;

        switch (filter.operator) {
          case 'equals': return itemValue == filterValue;
          case 'not_equals': return itemValue != filterValue;
          case 'contains': return String(itemValue).toLowerCase().includes(String(filterValue).toLowerCase());
          case 'starts_with': return String(itemValue).toLowerCase().startsWith(String(filterValue).toLowerCase());
          case 'ends_with': return String(itemValue).toLowerCase().endsWith(String(filterValue).toLowerCase());
          case 'greater_than': return itemValue > filterValue;
          case 'less_than': return itemValue < filterValue;
          case 'is_empty': return !itemValue || itemValue === '';
          case 'is_not_empty': return !!itemValue && itemValue !== '';
          default: return true;
        }
      });
    });
  }

  // Apply Distinct
  if (config.distinct) {
    // If distinct is a string, use it as the field key. Otherwise try mapping.value.
    const distinctField = typeof config.distinct === 'string' ? config.distinct : (config.mapping?.value || null);
    const seen = new Set();
    
    result = result.filter(item => {
      // If no field specified, distinct on the whole object string
      const val = distinctField ? item[distinctField] : JSON.stringify(item);
      
      if (val === undefined || val === null) return true; // Keep items without the field? Or filter them? Usually keep.
      
      if (seen.has(val)) return false;
      seen.add(val);
      return true;
    });
  }

  // Apply Limit
  if (config.limit) {
    const limit = parseInt(String(config.limit), 10);
    if (!isNaN(limit) && limit > 0) {
      result = result.slice(0, limit);
    }
  }

  return result;
};

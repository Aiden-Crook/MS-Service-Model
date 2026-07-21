export function normalizeRows(data: unknown): Record<string, any>[] {
  if (Array.isArray(data)) {
    return data;
  }

  if (data && typeof data === 'object') {
    const arrayProp = Object.values(data as Record<string, unknown>).find(Array.isArray);
    if (arrayProp) return arrayProp as Record<string, any>[];
    return [data as Record<string, any>];
  }

  return [];
}

export function interpolate(template: string, context: Record<string, unknown>): string {
  return template.replace(/\{\{([^}]+)\}\}/g, (_, path: string) => {
    const keys = path.trim().split(".");
    let value: unknown = context;
    for (const key of keys) {
      if (value === null || value === undefined || typeof value !== "object") return "";
      value = (value as Record<string, unknown>)[key];
    }
    return value !== null && value !== undefined ? String(value) : "";
  });
}

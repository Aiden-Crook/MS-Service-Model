import type { FieldDef } from "./schema";

export function isFieldVisible(field: FieldDef, userRoles: string[]): boolean {
  if (!field.visibleTo || field.visibleTo.length === 0) return true;
  return field.visibleTo.some((role) => userRoles.includes(role));
}

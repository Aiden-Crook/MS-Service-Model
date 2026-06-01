import type { FieldType, FormDefinition, FieldDef } from "../engine/schema";

export type DraftField = Omit<FieldDef, "id"> & {
  id: string;
  type: FieldType;
  label: string;
  required?: boolean;
  placeholder?: string;
  options?: { value: string; label: string }[];
  lookupKey?: string;
  visibleTo?: string[];
};

export interface DraftPage {
  id: string;
  title: string;
  fields: DraftField[];
}

export interface DraftForm {
  id: string;
  title: string;
  pages: DraftPage[];
}

export function emptyForm(id = "new-form"): DraftForm {
  return {
    id,
    title: "Untitled Form",
    pages: [{ id: "page-1", title: "Page 1", fields: [] }],
  };
}

export function draftToFormDefinition(draft: DraftForm): FormDefinition {
  return {
    schemaVersion: "1",
    id: draft.id,
    title: draft.title,
    pages: draft.pages.map((p) => ({
      id: p.id,
      title: p.title,
      fields: p.fields,
    })),
  } as FormDefinition;
}

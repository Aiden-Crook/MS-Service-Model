import type { FieldType, FormDefinition, FieldDef } from "../engine/schema";

export type DraftField = Omit<FieldDef, "id"> & {
  id: string;
  type: FieldType;
  label: string;
  required?: boolean;
  placeholder?: string;
  options?: { id?: string; value: string; label: string }[];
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
  workflowTemplateId?: string;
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
    ...(draft.workflowTemplateId !== undefined && { workflowTemplateId: draft.workflowTemplateId }),
    pages: draft.pages.map((p) => ({
      id: p.id,
      title: p.title,
      fields: p.fields.map((f): FieldDef => ({
        id: f.id,
        type: f.type,
        label: f.label,
        ...(f.placeholder !== undefined && { placeholder: f.placeholder }),
        ...(f.options !== undefined && { options: f.options }),
        ...(f.lookupKey !== undefined && { source: { lookupKey: f.lookupKey } }),
        ...(f.visibleTo !== undefined && { visibleTo: f.visibleTo }),
        ...(f.required !== undefined && { validation: { required: f.required } }),
      })),
    })),
  };
}

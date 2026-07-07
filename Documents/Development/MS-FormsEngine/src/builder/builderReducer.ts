import type { DraftForm, DraftPage, DraftField } from "./types";
import type { FieldType } from "../engine/schema";

export type BuilderAction =
  | { type: "SET_FORM_TITLE"; title: string }
  | { type: "SET_FORM_ID"; id: string }
  | { type: "ADD_FIELD"; pageId: string; fieldType: FieldType }
  | { type: "REMOVE_FIELD"; pageId: string; fieldId: string }
  | { type: "REORDER_FIELDS"; pageId: string; orderedIds: string[] }
  | { type: "UPDATE_FIELD"; pageId: string; fieldId: string; patch: Partial<DraftField> }
  | { type: "ADD_PAGE" }
  | { type: "REMOVE_PAGE"; pageId: string }
  | { type: "SELECT_FIELD"; fieldId: string | null }
  | { type: "LOAD_FORM"; form: DraftForm }
  | { type: "SET_WORKFLOW_TEMPLATE_ID"; templateId: string };

export interface BuilderState {
  form: DraftForm;
  selectedFieldId: string | null;
  dirty: boolean;
}

let _idCounter = 0;
function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${++_idCounter}`;
}

function defaultLabel(type: FieldType): string {
  const labels: Record<string, string> = {
    text: "Text Field",
    textarea: "Text Area",
    email: "Email",
    number: "Number",
    date: "Date",
    datetime: "Date & Time",
    dropdown: "Dropdown",
    radio: "Radio",
    checkbox: "Checkbox",
    multiselect: "Multi-select",
    lookup: "Lookup",
    file: "File Upload",
    section: "Section Break",
  };
  return labels[type] ?? type;
}

export function builderReducer(state: BuilderState, action: BuilderAction): BuilderState {
  switch (action.type) {
    case "LOAD_FORM":
      return { form: action.form, selectedFieldId: null, dirty: false };

    case "SET_FORM_TITLE":
      return { ...state, form: { ...state.form, title: action.title }, dirty: true };

    case "SET_FORM_ID":
      return { ...state, form: { ...state.form, id: action.id }, dirty: true };

    case "ADD_FIELD": {
      const field: DraftField = {
        id: newId("field"),
        type: action.fieldType,
        label: defaultLabel(action.fieldType),
      };
      const pages = state.form.pages.map((p) =>
        p.id === action.pageId ? { ...p, fields: [...p.fields, field] } : p
      );
      return { ...state, form: { ...state.form, pages }, selectedFieldId: field.id, dirty: true };
    }

    case "REMOVE_FIELD": {
      const pages = state.form.pages.map((p) =>
        p.id === action.pageId
          ? { ...p, fields: p.fields.filter((f) => f.id !== action.fieldId) }
          : p
      );
      return { ...state, form: { ...state.form, pages }, selectedFieldId: null, dirty: true };
    }

    case "REORDER_FIELDS": {
      const pages = state.form.pages.map((p) => {
        if (p.id !== action.pageId) return p;
        // Guard: orderedIds must account for all current fields to prevent silent field loss
        if (action.orderedIds.length !== p.fields.length) return p;
        const fieldMap = Object.fromEntries(p.fields.map((f) => [f.id, f]));
        const reordered = action.orderedIds.map((id) => fieldMap[id]).filter((f): f is DraftField => f !== undefined);
        if (reordered.length !== p.fields.length) return p;
        return { ...p, fields: reordered };
      });
      return { ...state, form: { ...state.form, pages }, dirty: true };
    }

    case "UPDATE_FIELD": {
      const pages = state.form.pages.map((p) =>
        p.id === action.pageId
          ? {
              ...p,
              fields: p.fields.map((f) =>
                f.id === action.fieldId ? { ...f, ...action.patch } : f
              ),
            }
          : p
      );
      return { ...state, form: { ...state.form, pages }, dirty: true };
    }

    case "ADD_PAGE": {
      const page: DraftPage = {
        id: newId("page"),
        title: `Page ${state.form.pages.length + 1}`,
        fields: [],
      };
      return {
        ...state,
        form: { ...state.form, pages: [...state.form.pages, page] },
        dirty: true,
      };
    }

    case "REMOVE_PAGE": {
      if (state.form.pages.length <= 1) return state;
      const pages = state.form.pages.filter((p) => p.id !== action.pageId);
      return { ...state, form: { ...state.form, pages }, dirty: true };
    }

    case "SELECT_FIELD":
      return { ...state, selectedFieldId: action.fieldId };

    case "SET_WORKFLOW_TEMPLATE_ID":
      return { ...state, form: { ...state.form, workflowTemplateId: action.templateId }, dirty: true };

    default:
      return state;
  }
}

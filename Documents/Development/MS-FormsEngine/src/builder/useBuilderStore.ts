import * as React from "react";
import { builderReducer, BuilderState } from "./builderReducer";
import { emptyForm, DraftField, DraftForm } from "./types";
import type { FieldType } from "../engine/schema";

const initialState: BuilderState = {
  form: emptyForm(),
  selectedFieldId: null,
  dirty: false,
};

export function useBuilderStore() {
  const [state, dispatch] = React.useReducer(builderReducer, initialState);

  const addField = React.useCallback(
    (pageId: string, fieldType: FieldType) =>
      dispatch({ type: "ADD_FIELD", pageId, fieldType }),
    []
  );
  const removeField = React.useCallback(
    (pageId: string, fieldId: string) =>
      dispatch({ type: "REMOVE_FIELD", pageId, fieldId }),
    []
  );
  const reorderFields = React.useCallback(
    (pageId: string, orderedIds: string[]) =>
      dispatch({ type: "REORDER_FIELDS", pageId, orderedIds }),
    []
  );
  const updateField = React.useCallback(
    (pageId: string, fieldId: string, patch: Partial<DraftField>) =>
      dispatch({ type: "UPDATE_FIELD", pageId, fieldId, patch }),
    []
  );
  const addPage = React.useCallback(() => dispatch({ type: "ADD_PAGE" }), []);
  const removePage = React.useCallback(
    (pageId: string) => dispatch({ type: "REMOVE_PAGE", pageId }),
    []
  );
  const selectField = React.useCallback(
    (fieldId: string | null) => dispatch({ type: "SELECT_FIELD", fieldId }),
    []
  );
  const setFormTitle = React.useCallback(
    (title: string) => dispatch({ type: "SET_FORM_TITLE", title }),
    []
  );
  const setFormId = React.useCallback(
    (id: string) => dispatch({ type: "SET_FORM_ID", id }),
    []
  );
  const loadForm = React.useCallback(
    (form: DraftForm) => dispatch({ type: "LOAD_FORM", form }),
    []
  );
  const setWorkflowTemplateId = React.useCallback(
    (templateId: string) => dispatch({ type: "SET_WORKFLOW_TEMPLATE_ID", templateId }),
    []
  );

  return {
    state,
    addField,
    removeField,
    reorderFields,
    updateField,
    addPage,
    removePage,
    selectField,
    setFormTitle,
    setFormId,
    loadForm,
    setWorkflowTemplateId,
  };
}

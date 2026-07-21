'use client';

import React, { createContext, useContext, useReducer, ReactNode, useCallback, useRef, useEffect } from 'react';
import { FormSchema, SelectedElement, DraggedElement, FormField, FormWorkflow, FormPage, FormSection, FormColumn, FieldProperties, FieldValidation, FieldType, DataType } from '@/types/form-builder';
import { formValidationService } from '@/lib/validation';
import { variableValidationService } from '@/services/variable-validation.service';
import { formsApi, UpdateFormRequest } from '@/lib/forms-service';
import { useToast } from '@/components/ui/use-toast';
import { generateId } from '@/lib/utils';

// A page's Approval config is backed by a hidden, auto-managed FormWorkflow (trigger: page_complete)
// containing a single page_approval_gate action. This keeps that workflow in sync whenever the
// page's approval settings change, without exposing it in the general Workflow Builder.
function syncPageApprovalWorkflow(workflows: FormWorkflow[], page: FormPage): { workflows: FormWorkflow[]; workflowId?: string } {
  const isGateWorkflow = (w: FormWorkflow) =>
    !!w.internal && w.trigger?.type === 'page_complete' && w.trigger?.config?.pageId === page.id;

  const existing = workflows.find(isGateWorkflow);

  if (!page.approval?.enabled) {
    return { workflows: workflows.filter(w => !isGateWorkflow(w)), workflowId: undefined };
  }

  const approval = page.approval;
  const gateWorkflow: FormWorkflow = {
    id: existing?.id || generateId(),
    name: `Page Approval: ${page.title || page.name}`,
    trigger: { type: 'page_complete', config: { pageId: page.id } },
    actions: [{
      id: existing?.actions[0]?.id || generateId(),
      type: 'page_approval_gate',
      config: {
        pageId: page.id,
        approverEmail: approval.approverEmail || '',
        stepName: approval.stepName || page.title,
        notify: approval.enableNotification !== false,
        waitMode: approval.waitMode || 'live'
      }
    }],
    enabled: true,
    internal: true
  };

  const nextWorkflows = existing
    ? workflows.map(w => (w.id === existing.id ? gateWorkflow : w))
    : [...workflows, gateWorkflow];

  return { workflows: nextWorkflows, workflowId: gateWorkflow.id };
}

export interface FormBuilderState {
  formId?: string;
  slug?: string;
  schema: FormSchema;
  isDirty: boolean;
  selectedElement: SelectedElement | null;
  draggedElement: DraggedElement | null;
  isPreviewMode: boolean;
  currentPage: number;
  validationErrors: Record<string, string[]>;
  showValidationErrors: boolean;
  past: FormSchema[];
  future: FormSchema[];
  // AI Preview Mode
  previewSchema?: FormSchema;
  originalSchema?: FormSchema;
  isAIPreviewMode?: boolean;
}

// Actions
export type FormBuilderAction =
  | { type: 'LOAD_SCHEMA'; payload: FormSchema }
  | { type: 'SET_FORM_ID'; payload: string }
  | { type: 'SET_SLUG'; payload: string }
  | { type: 'SET_DIRTY'; payload: boolean }
  | { type: 'UPDATE_SCHEMA'; payload: Partial<FormSchema> }
  | { type: 'SELECT_ELEMENT'; payload: SelectedElement | null }
  | { type: 'SET_DRAGGED_ELEMENT'; payload: DraggedElement | null }
  | { type: 'TOGGLE_PREVIEW_MODE' }
  // AI Preview Actions
  | { type: 'START_AI_PREVIEW'; payload: FormSchema }
  | { type: 'APPLY_AI_PREVIEW' }
  | { type: 'CANCEL_AI_PREVIEW' }
  | { type: 'SET_CURRENT_PAGE'; payload: number }
  | { type: 'ADD_PAGE'; payload: FormPage }
  | { type: 'UPDATE_PAGE'; payload: { id: string; updates: Partial<FormPage> } }
  | { type: 'DELETE_PAGE'; payload: string }
  | { type: 'ADD_SECTION'; payload: { pageId: string; section: FormSection } }
  | { type: 'UPDATE_SECTION'; payload: { pageId: string; sectionId: string; section: Partial<FormSection> } }
  | { type: 'DELETE_SECTION'; payload: { pageId: string; sectionId: string } }
  | { type: 'ADD_COLUMN'; payload: { pageId: string; sectionId: string; column: FormColumn; index?: number } }
  | { type: 'UPDATE_COLUMN'; payload: { pageId: string; sectionId: string; columnId: string; column: Partial<FormColumn> } }
  | { type: 'DELETE_COLUMN'; payload: { pageId: string; sectionId: string; columnId: string } }
  | { type: 'ADD_FIELD'; payload: { pageId: string; sectionId: string; columnId: string; field: FormField; index?: number } }
  | { type: 'UPDATE_FIELD'; payload: { pageId: string; sectionId: string; columnId: string; fieldId: string; updates: Partial<FormField> } }
  | { type: 'DELETE_FIELD'; payload: { pageId: string; sectionId: string; columnId: string; fieldId: string } }
  | { type: 'MOVE_FIELD'; payload: { sourcePageId: string; sourceSectionId: string; sourceColumnId: string; targetPageId: string; targetSectionId: string; targetColumnId: string; fieldId: string; index?: number } }
  | { type: 'REORDER_ELEMENTS'; payload: { type: 'page' | 'section' | 'column' | 'field'; sourceId: string; targetId: string } }
  | { type: 'SET_VALIDATION_ERRORS'; payload: Record<string, string[]> }
  | { type: 'CLEAR_VALIDATION_ERRORS' }
  | { type: 'TOGGLE_VALIDATION_DISPLAY' }
  | { type: 'ADD_WORKFLOW'; payload: FormWorkflow }
  | { type: 'UPDATE_WORKFLOW'; payload: { id: string; updates: Partial<FormWorkflow> } }
  | { type: 'DELETE_WORKFLOW'; payload: string }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'REMOTE_UPDATE'; payload: FormSchema };

// Migration helper to convert old sections to new column-based structure
const migrateSectionToColumns = (section: any): FormSection => {
  if (!section) return section;

  // If section already has columns, return as-is
  if (section.columns && Array.isArray(section.columns)) {
    return section;
  }

  // If section has direct fields (old structure), migrate to columns
  if (section.fields && Array.isArray(section.fields)) {
    const defaultColumn = {
      id: `column-${Date.now()}`,
      title: '',
      width: '1fr',
      rowId: 'row-default',
      fields: section.fields,
      order: 0,
      createdAt: section.createdAt || new Date().toISOString(),
      updatedAt: section.updatedAt || new Date().toISOString()
    };

    return {
      ...section,
      columns: [defaultColumn],
      fields: undefined, // Remove old fields property
      layout: 'single'
    };
  }

  // If section has no fields and no columns, create empty column
  return {
    ...section,
    columns: [{
      id: `column-${Date.now()}`,
      title: '',
      width: '1fr',
      rowId: 'row-default',
      fields: [],
      order: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }],
    layout: 'single'
  };
};

// Migration helper for entire schema
const migrateSchemaToColumns = (schema: FormSchema): FormSchema => {
  // Defensive check - ensure schema has required properties
  if (!schema || !schema.pages || !Array.isArray(schema.pages)) {
    console.warn('Schema is missing pages property, returning as-is:', schema);
    return schema || {
      id: 'default-form',
      name: 'Default Form',
      description: 'A default form',
      pages: [],
      variables: [],
      workflows: [],
      settings: {
        theme: 'light',
        layout: 'standard',
        allowAnonymous: true,
        publicAccess: true,
        submitButtonText: 'Submit',
        submitButton: { text: 'Submit', style: 'primary', position: 'center' },
        saveProgress: false,
        multiPage: false,
        showProgress: false,
        header: { enabled: false, content: '', alignment: 'center' },
        footer: { enabled: false, content: '', alignment: 'center' }
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }

  return {
    ...schema,
    pages: schema.pages.map(page => {
      if (!page || !page.sections || !Array.isArray(page.sections)) {
        console.warn('Page is missing sections property:', page);
        return { ...page, sections: [] };
      }
      return {
        ...page,
        sections: page.sections.map(migrateSectionToColumns)
      };
    })
  };
};

// Initial state
const initialState: FormBuilderState = {
  formId: undefined,
  isDirty: false,
  schema: {
    id: '',
    name: '',
    version: '1.0.0',
    pages: [
      {
        id: 'page1',
        name: 'Page 1',
        title: 'First Page',
        description: 'The first page of your form',
        order: 0,
        sections: []
      }
    ],
    variables: [],
    workflows: [],
    settings: {
      theme: 'light',
      layout: 'standard',
      allowAnonymous: false,
      publicAccess: true,
      submitButtonText: 'Submit',
      successMessage: 'Form submitted successfully',
      submitButton: {
        text: 'Submit',
        style: 'primary',
        position: 'center'
      },
      saveProgress: false,
      multiPage: false,
      showProgress: false,
      accessControl: {
        level: 'public'
      },
      header: {
        enabled: false,
        content: '',
        alignment: 'center'
      },
      footer: {
        enabled: false,
        content: '',
        alignment: 'center'
      }
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  selectedElement: null,
  draggedElement: null,
  isPreviewMode: false,
  currentPage: 0,
  validationErrors: {},
  showValidationErrors: true,
  past: [],
  future: []
};

// Helper to check if action should be recorded in history
const isHistoryAction = (actionType: string): boolean => {
  const ignoredActions = [
    'LOAD_SCHEMA',
    'SET_FORM_ID',
    'SET_DIRTY',
    'SELECT_ELEMENT',
    'SET_DRAGGED_ELEMENT',
    'TOGGLE_PREVIEW_MODE',
    'SET_CURRENT_PAGE',
    'SET_VALIDATION_ERRORS',
    'CLEAR_VALIDATION_ERRORS',
    'TOGGLE_VALIDATION_DISPLAY',
    'UNDO',
    'REDO'
  ];
  return !ignoredActions.includes(actionType);
};

// Helper to check if an element is within a container tree
const isElementInColumn = (column: FormColumn, elementId: string): boolean => {
  if (column.id === elementId) return true;
  return Array.isArray(column.fields) && column.fields.some((field: FormField) => field.id === elementId);
};

const isElementInSection = (section: FormSection, elementId: string): boolean => {
  if (section.id === elementId) return true;
  return Array.isArray(section.columns) && section.columns.some((column: FormColumn) => isElementInColumn(column, elementId));
};

const isElementInPage = (page: FormPage, elementId: string): boolean => {
  if (page.id === elementId) return true;
  return Array.isArray(page.sections) && page.sections.some((section: FormSection) => isElementInSection(section, elementId));
};

// Reducer
export function formBuilderReducer(state: FormBuilderState, action: FormBuilderAction): FormBuilderState {
  // Handle Undo/Redo explicitly first
  if (action.type === 'UNDO') {
    if (state.past.length === 0) return state;

    const previous = state.past[state.past.length - 1];
    const newPast = state.past.slice(0, -1);

    return {
      ...state,
      schema: previous,
      isDirty: true,
      past: newPast,
      future: [state.schema, ...state.future]
    };
  }

  if (action.type === 'REDO') {
    if (state.future.length === 0) return state;

    const next = state.future[0];
    const newFuture = state.future.slice(1);

    return {
      ...state,
      schema: next,
      isDirty: true,
      past: [...state.past, state.schema],
      future: newFuture
    };
  }

  // Calculate next state for other actions
  const nextState = coreReducer(state, action);

  // If it's a history-recording action and the schema has changed, update history
  if (isHistoryAction(action.type) && nextState.schema !== state.schema) {
    // Limit history size to 50
    const newPast = [...state.past, state.schema].slice(-50);

    return {
      ...nextState,
      isDirty: true,
      past: newPast,
      future: [] // Clear future on new change
    };
  }

  // Also mark as dirty if schema changed (even if not history action)
  // Except for LOAD_SCHEMA which handles its own dirty state
  if (nextState.schema !== state.schema && action.type !== 'LOAD_SCHEMA') {
    return { ...nextState, isDirty: true };
  }

  return nextState;
}

function coreReducer(state: FormBuilderState, action: FormBuilderAction): FormBuilderState {
  switch (action.type) {
    case 'SET_DIRTY':
      return {
        ...state,
        isDirty: action.payload
      };

    case 'LOAD_SCHEMA': {
      let migratedSchema;
      try {
        migratedSchema = migrateSchemaToColumns(action.payload);
      } catch (error) {
        console.error('Failed to migrate schema:', error);
        migratedSchema = action.payload; // Fallback
      }

      return {
        ...state,
        isDirty: false,
        selectedElement: null, // Reset selection on load
        schema: {
          ...initialState.schema,
          ...migratedSchema,
          // Ensure settings is never null/undefined by merging with initial settings
          settings: {
            ...initialState.schema.settings,
            ...(migratedSchema.settings || {})
          },
          // Ensure ID is preserved from payload if it exists, otherwise keep default
          id: migratedSchema.id || initialState.schema.id
        }
      };
    }

    case 'REMOTE_UPDATE':
      // Deep comparison to prevent unnecessary updates and loops
      if (JSON.stringify(state.schema) === JSON.stringify(action.payload)) {
        return state;
      }
      return {
        ...state,
        schema: action.payload,
        // Don't reset selection or dirty state necessarily, 
        // but we might want to re-validate selection exists
      };

    case 'SET_FORM_ID':
      return {
        ...state,
        formId: action.payload
      };

    case 'SET_SLUG':
      return {
        ...state,
        slug: action.payload
      };

    case 'UPDATE_SCHEMA':
      return {
        ...state,
        schema: { ...state.schema, ...action.payload, updatedAt: new Date().toISOString() }
      };

    case 'SELECT_ELEMENT':
      const newSelectedElement = action.payload && action.payload.id && action.payload.type ? action.payload : null;
      return {
        ...state,
        selectedElement: newSelectedElement
      };

    case 'SET_DRAGGED_ELEMENT':
      return {
        ...state,
        draggedElement: action.payload
      };

    case 'TOGGLE_PREVIEW_MODE':
      return {
        ...state,
        isPreviewMode: !state.isPreviewMode
      };

    case 'START_AI_PREVIEW':
      return {
        ...state,
        originalSchema: state.schema,
        schema: action.payload,
        previewSchema: action.payload,
        isAIPreviewMode: true,
        isDirty: true
      };

    case 'APPLY_AI_PREVIEW':
      return {
        ...state,
        originalSchema: undefined,
        previewSchema: undefined,
        isAIPreviewMode: false,
        isDirty: true
      };

    case 'CANCEL_AI_PREVIEW':
      return {
        ...state,
        schema: state.originalSchema || state.schema,
        originalSchema: undefined,
        previewSchema: undefined,
        isAIPreviewMode: false
      };

    case 'SET_CURRENT_PAGE':
      return {
        ...state,
        currentPage: action.payload
      };

    case 'ADD_PAGE': {
      const newPages = [...state.schema.pages, action.payload];
      const isMultiPage = newPages.length > 1;
      const newSettings = {
        ...state.schema.settings,
        ...(isMultiPage ? { multiPage: true, layout: 'stepper' as const } : {})
      };

      return {
        ...state,
        schema: {
          ...state.schema,
          pages: newPages,
          settings: newSettings,
          updatedAt: new Date().toISOString()
        }
      };
    }

    case 'UPDATE_PAGE': {
      let workflows = state.schema.workflows;

      const pages = state.schema.pages.map(page => {
        if (page.id !== action.payload.id) return page;

        const merged: FormPage = { ...page, ...action.payload.updates, updatedAt: new Date().toISOString() };

        if (action.payload.updates.approval !== undefined) {
          const sync = syncPageApprovalWorkflow(workflows, merged);
          workflows = sync.workflows;
          merged.approval = merged.approval ? { ...merged.approval, workflowId: sync.workflowId } : merged.approval;
        }

        return merged;
      });

      return {
        ...state,
        schema: {
          ...state.schema,
          pages,
          workflows,
          updatedAt: new Date().toISOString()
        }
      };
    }

    case 'DELETE_PAGE': {
      const pageToDelete = state.schema.pages.find(p => p.id === action.payload);
      const shouldClearSelection = state.selectedElement && pageToDelete && isElementInPage(pageToDelete, state.selectedElement.id);

      return {
        ...state,
        schema: {
          ...state.schema,
          pages: state.schema.pages.filter(page => page.id !== action.payload),
          // Clean up the hidden page-approval gate workflow, if any, so it doesn't linger
          // pointing at a page that no longer exists.
          workflows: state.schema.workflows.filter(w =>
            !(w.internal && w.trigger?.type === 'page_complete' && w.trigger?.config?.pageId === action.payload)
          ),
          updatedAt: new Date().toISOString()
        },
        selectedElement: shouldClearSelection ? null : state.selectedElement
      };
    }

    case 'ADD_SECTION':
      return {
        ...state,
        schema: {
          ...state.schema,
          pages: state.schema.pages.map(page =>
            page.id === action.payload.pageId
              ? { ...page, sections: [...page.sections, action.payload.section] }
              : page
          ),
          updatedAt: new Date().toISOString()
        }
      };

    case 'ADD_COLUMN':
      return {
        ...state,
        schema: {
          ...state.schema,
          pages: state.schema.pages.map(page =>
            page.id === action.payload.pageId
              ? {
                ...page,
                sections: page.sections.map(section =>
                  section.id === action.payload.sectionId
                    ? {
                      ...section,
                      columns: action.payload.index !== undefined
                        ? [
                          ...(section.columns || []).slice(0, action.payload.index),
                          action.payload.column,
                          ...(section.columns || []).slice(action.payload.index)
                        ].map((col, idx) => ({ ...col, order: idx }))
                        : [...(section.columns || []), action.payload.column].map((col, idx) => ({ ...col, order: idx }))
                    }
                    : section
                )
              }
              : page
          ),
          updatedAt: new Date().toISOString()
        }
      };

    case 'UPDATE_COLUMN':
      return {
        ...state,
        schema: {
          ...state.schema,
          pages: state.schema.pages.map(page =>
            page.id === action.payload.pageId
              ? {
                ...page,
                sections: page.sections.map(section =>
                  section.id === action.payload.sectionId
                    ? {
                      ...section,
                      columns: section.columns.map(column =>
                        column.id === action.payload.columnId
                          ? { ...column, ...action.payload.column, updatedAt: new Date().toISOString() }
                          : column
                      )
                    }
                    : section
                )
              }
              : page
          ),
          updatedAt: new Date().toISOString()
        }
      };

    case 'DELETE_COLUMN': {
      let shouldClearSelection = false;
      if (state.selectedElement) {
        const page = state.schema.pages.find(p => p.id === action.payload.pageId);
        const section = page?.sections.find(s => s.id === action.payload.sectionId);
        const column = section?.columns.find(c => c.id === action.payload.columnId);
        if (column && isElementInColumn(column, state.selectedElement.id)) {
          shouldClearSelection = true;
        }
      }

      return {
        ...state,
        schema: {
          ...state.schema,
          pages: state.schema.pages.map(page =>
            page.id === action.payload.pageId
              ? {
                ...page,
                sections: page.sections.map(section =>
                  section.id === action.payload.sectionId
                    ? {
                      ...section,
                      columns: (() => {
                        const newColumns = section.columns.filter(column => column.id !== action.payload.columnId);
                        if (newColumns.length > 0) {
                          return newColumns;
                        }
                        // If all columns are deleted, create a default empty column to prevent crash
                        return [{
                          id: generateId(),
                          title: 'Column 1',
                          width: '100%',
                          rowId: generateId(),
                          fields: [],
                          order: 0,
                          createdAt: new Date().toISOString(),
                          updatedAt: new Date().toISOString()
                        }];
                      })()
                    }
                    : section
                )
              }
              : page
          ),
          updatedAt: new Date().toISOString()
        },
        selectedElement: shouldClearSelection ? null : state.selectedElement
      };
    }

    case 'UPDATE_SECTION':
      return {
        ...state,
        schema: {
          ...state.schema,
          pages: state.schema.pages.map(page =>
            page.id === action.payload.pageId
              ? {
                ...page,
                sections: page.sections.map(section =>
                  section.id === action.payload.sectionId
                    ? { ...section, ...action.payload.section, updatedAt: new Date().toISOString() }
                    : section
                )
              }
              : page
          ),
          updatedAt: new Date().toISOString()
        }
      };

    case 'DELETE_SECTION': {
      let shouldClearSelection = false;
      if (state.selectedElement) {
        const page = state.schema.pages.find(p => p.id === action.payload.pageId);
        const section = page?.sections.find(s => s.id === action.payload.sectionId);
        if (section && isElementInSection(section, state.selectedElement.id)) {
          shouldClearSelection = true;
        }
      }

      return {
        ...state,
        schema: {
          ...state.schema,
          pages: state.schema.pages.map(page =>
            page.id === action.payload.pageId
              ? {
                ...page,
                sections: page.sections.filter(section => section.id !== action.payload.sectionId)
              }
              : page
          ),
          updatedAt: new Date().toISOString()
        },
        selectedElement: shouldClearSelection ? null : state.selectedElement
      };
    }

    case 'ADD_FIELD':
      return {
        ...state,
        schema: {
          ...state.schema,
          pages: state.schema.pages.map(page =>
            page.id === action.payload.pageId
              ? {
                ...page,
                sections: page.sections.map(section =>
                  section.id === action.payload.sectionId
                    ? {
                      ...section,
                      columns: section.columns.map(column =>
                        column.id === action.payload.columnId
                          ? {
                            ...column,
                            fields: action.payload.index !== undefined
                              ? [
                                ...column.fields.slice(0, action.payload.index),
                                action.payload.field,
                                ...column.fields.slice(action.payload.index)
                              ].map((field, idx) => ({ ...field, order: idx }))
                              : [...column.fields, action.payload.field].map((field, idx) => ({ ...field, order: idx }))
                          }
                          : column
                      )
                    }
                    : section
                )
              }
              : page
          ),
          updatedAt: new Date().toISOString()
        }
      };

    case 'UPDATE_FIELD':
      return {
        ...state,
        schema: {
          ...state.schema,
          pages: state.schema.pages.map(page =>
            page.id === action.payload.pageId
              ? {
                ...page,
                sections: page.sections.map(section =>
                  section.id === action.payload.sectionId
                    ? {
                      ...section,
                      columns: section.columns.map(column =>
                        column.id === action.payload.columnId
                          ? {
                            ...column,
                            fields: column.fields.map(field =>
                              field.id === action.payload.fieldId
                                ? { ...field, ...action.payload.updates, updatedAt: new Date().toISOString() }
                                : field
                            )
                          }
                          : column
                      )
                    }
                    : section
                )
              }
              : page
          ),
          updatedAt: new Date().toISOString()
        }
      };

    case 'DELETE_FIELD':
      return {
        ...state,
        schema: {
          ...state.schema,
          pages: state.schema.pages.map(page =>
            page.id === action.payload.pageId
              ? {
                ...page,
                sections: page.sections.map(section =>
                  section.id === action.payload.sectionId
                    ? {
                      ...section,
                      columns: section.columns.map(column =>
                        column.id === action.payload.columnId
                          ? {
                            ...column,
                            fields: column.fields.filter(field => field.id !== action.payload.fieldId)
                          }
                          : column
                      )
                    }
                    : section
                )
              }
              : page
          ),
          updatedAt: new Date().toISOString()
        },
        selectedElement: state.selectedElement?.id === action.payload.fieldId ? null : state.selectedElement
      };

    case 'MOVE_FIELD':
      // Find the field in the source
      let fieldToMove: FormField | null = null;
      const newStateWithRemovedField = {
        ...state,
        schema: {
          ...state.schema,
          pages: state.schema.pages.map(page => {
            if (page.id === action.payload.sourcePageId) {
              return {
                ...page,
                sections: page.sections.map(section => {
                  if (section.id === action.payload.sourceSectionId) {
                    return {
                      ...section,
                      columns: section.columns.map(column => {
                        if (column.id === action.payload.sourceColumnId) {
                          const field = column.fields.find(f => f.id === action.payload.fieldId);
                          if (field) {
                            fieldToMove = field;
                            return {
                              ...column,
                              fields: column.fields.filter(f => f.id !== action.payload.fieldId)
                            };
                          }
                        }
                        return column;
                      })
                    };
                  }
                  return section;
                })
              };
            }
            return page;
          })
        }
      };

      if (!fieldToMove) return state;

      // Add the field to the target
      return {
        ...newStateWithRemovedField,
        schema: {
          ...newStateWithRemovedField.schema,
          pages: newStateWithRemovedField.schema.pages.map(page => {
            if (page.id === action.payload.targetPageId) {
              return {
                ...page,
                sections: page.sections.map(section => {
                  if (section.id === action.payload.targetSectionId) {
                    return {
                      ...section,
                      columns: section.columns.map(column => {
                        if (column.id === action.payload.targetColumnId) {
                          const newFields = [...column.fields];
                          const targetIndex = action.payload.index !== undefined ? action.payload.index : newFields.length;
                          if (fieldToMove) {
                            newFields.splice(targetIndex, 0, fieldToMove);
                          }
                          return {
                            ...column,
                            fields: newFields.map((f, i) => ({ ...f, order: i }))
                          };
                        }
                        return column;
                      })
                    };
                  }
                  return section;
                })
              };
            }
            return page;
          }),
          updatedAt: new Date().toISOString()
        }
      };

    case 'SET_VALIDATION_ERRORS':
      return {
        ...state,
        validationErrors: action.payload
      };

    case 'CLEAR_VALIDATION_ERRORS':
      return {
        ...state,
        validationErrors: {}
      };

    case 'TOGGLE_VALIDATION_DISPLAY':
      return {
        ...state,
        showValidationErrors: !state.showValidationErrors
      };

    case 'ADD_WORKFLOW':
      return {
        ...state,
        schema: {
          ...state.schema,
          workflows: [...(state.schema.workflows || []), action.payload],
          updatedAt: new Date().toISOString()
        }
      };

    case 'UPDATE_WORKFLOW':
      return {
        ...state,
        schema: {
          ...state.schema,
          workflows: (state.schema.workflows || []).map(w =>
            w.id === action.payload.id
              ? { ...w, ...action.payload.updates }
              : w
          ),
          updatedAt: new Date().toISOString()
        }
      };

    case 'DELETE_WORKFLOW':
      return {
        ...state,
        schema: {
          ...state.schema,
          workflows: (state.schema.workflows || []).filter(w => w.id !== action.payload),
          updatedAt: new Date().toISOString()
        }
      };

    default:
      return state;
  }
}

// Context
interface FormBuilderContextType {
  state: FormBuilderState;
  dispatch: React.Dispatch<FormBuilderAction>;
  // Helper functions
  loadSchema: (schema: FormSchema) => void;
  saveSchema: (comment?: string) => Promise<string | void>;
  publishSchema: (comment?: string) => Promise<void>;
  addPage: () => void;
  addSection: (pageId: string) => void;
  addColumn: (pageId: string, sectionId: string, index?: number, width?: string, columnId?: string, rowId?: string) => void;
  updateColumn: (pageId: string, sectionId: string, columnId: string, updates: Partial<FormColumn>) => void;
  addField: (pageId: string, sectionId: string, columnId: string, type: string, index?: number) => void;
  duplicateElement: (type: 'page' | 'section' | 'column' | 'field', id: string) => void;
  deleteElement: (type: 'page' | 'section' | 'column' | 'field', id: string, parentId?: string) => void;
  moveField: (sourcePageId: string, sourceSectionId: string, sourceColumnId: string, targetPageId: string, targetSectionId: string, targetColumnId: string, fieldId: string, index?: number) => void;
  // Validation functions
  validateForm: () => boolean;
  validateField: (fieldId: string, value: any) => string[];
  setValidationErrors: (errors: Record<string, string[]>) => void;
  clearValidationErrors: () => void;
  toggleValidationDisplay: () => void;
  // Workflow functions
  addWorkflow: (workflow: FormWorkflow) => void;
  updateWorkflow: (id: string, updates: Partial<FormWorkflow>) => void;
  deleteWorkflow: (id: string) => void;
  // History functions
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

const FormBuilderContext = createContext<FormBuilderContextType | undefined>(undefined);

// Provider
export function FormBuilderProvider({
  children,
  initialSchema,
  formId,
  slug
}: {
  children: ReactNode;
  initialSchema?: FormSchema;
  formId?: string; // Database form ID for saving
  slug?: string;
}) {
  const { toast } = useToast();
  const [state, dispatch] = useReducer(formBuilderReducer, {
    ...initialState,
    formId,
    slug,
    schema: initialSchema ? migrateSchemaToColumns(initialSchema) : initialState.schema
  });

  // History helpers
  const undo = useCallback(() => dispatch({ type: 'UNDO' }), []);
  const redo = useCallback(() => dispatch({ type: 'REDO' }), []);
  const canUndo = state.past.length > 0;
  const canRedo = state.future.length > 0;

  const loadSchema = useCallback((schema: FormSchema) => {
    dispatch({ type: 'LOAD_SCHEMA', payload: schema });
  }, []);

  const saveSchema = useCallback(async (comment?: string): Promise<string | void> => {
    try {
      // Validate the form schema structure (not field values, since this is design-time)
      const allFields = state.schema.pages.flatMap(page =>
        page.sections.flatMap(section =>
          section.columns.flatMap(column => column.fields)
        )
      );

      // Basic schema validation - check for required field properties
      const schemaErrors = [];
      const variableNames = new Map<string, string>(); // name -> location
      let firstErrorPageIndex = -1;

      if (!state.schema.pages || state.schema.pages.length === 0) {
        schemaErrors.push('Form must contain at least one page');
      }

      // Check global variables
      state.schema.variables?.forEach(v => {
        if (v.name) {
          const normalized = v.name.toLowerCase();
          if (variableNames.has(normalized)) {
            schemaErrors.push(`Duplicate global variable name: "${v.name}"`);
          }
          variableNames.set(normalized, 'Global Variable');
        }
      });

      state.schema.pages.forEach((page, pageIndex) => {
        const pageFields = page.sections.flatMap(section =>
          section.columns.flatMap(column => column.fields)
        );

        for (let fieldIndex = 0; fieldIndex < pageFields.length; fieldIndex++) {
          const field = pageFields[fieldIndex];
          let fieldHasError = false;

          if (!field.name || !field.label || !field.type) {
            schemaErrors.push(`[Page ${pageIndex + 1}] Field "${field.name || 'unnamed'}" is missing required properties`);
            fieldHasError = true;
          }

          if (field.name) {
            const normalized = field.name.toLowerCase();

            // Check format using the service
            const normalizedFormat = variableValidationService.normalizeName(field.name);
            if (field.name !== normalizedFormat) {
              // Relaxed validation for backward compatibility
              console.warn(`Field "${field.label || field.name}" has non-standard variable name: "${field.name}". Expected: "${normalizedFormat}"`);
            }

            if (variableNames.has(normalized)) {
              schemaErrors.push(`[Page ${pageIndex + 1}] Duplicate variable name "${field.name}" in field "${field.label || field.name}" (conflicts with ${variableNames.get(normalized)})`);
              fieldHasError = true;
            } else {
              variableNames.set(normalized, `Field: ${field.label || field.name} (Page ${pageIndex + 1})`);
            }
          }

          if (fieldHasError && firstErrorPageIndex === -1) {
            firstErrorPageIndex = pageIndex;
          }
        }
      });

      if (schemaErrors.length > 0) {
        if (firstErrorPageIndex !== -1 && firstErrorPageIndex !== state.currentPage) {
          dispatch({ type: 'SET_CURRENT_PAGE', payload: firstErrorPageIndex });
        }
        toast({
          title: "Form Validation Failed",
          description: (
            <div className="mt-2 max-h-[200px] overflow-y-auto">
              <ul className="list-disc pl-4 space-y-1">
                {schemaErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          ),
          variant: "destructive"
        });
        return;
      }

      // Save to backend API
      if (state.formId && state.formId !== 'new') {
        // Update existing form
        const updateData: UpdateFormRequest = {
          title: state.schema.name,
          description: state.schema.description,
          schema: state.schema,
          enableApprovals: state.schema.settings.enableApprovals,
          comment: comment
        };
        const updatedForm = await formsApi.updateForm(state.formId, updateData);
        if (updatedForm.slug) {
          dispatch({ type: 'SET_SLUG', payload: updatedForm.slug });
        }
        dispatch({ type: 'SET_DIRTY', payload: false });
      } else {
        // Create new form
        const newForm = await formsApi.createForm({
          title: state.schema.name || 'Untitled Form',
          description: state.schema.description,
          schema: state.schema,
          enableApprovals: state.schema.settings.enableApprovals
        });
        // Update the local schema with the new ID
        dispatch({ type: 'LOAD_SCHEMA', payload: newForm.schema });
        dispatch({ type: 'SET_FORM_ID', payload: newForm.id });
        if (newForm.slug) {
          dispatch({ type: 'SET_SLUG', payload: newForm.slug });
        }
        // LOAD_SCHEMA sets isDirty to false
        return newForm.id;
      }

      // console.log('Form saved successfully');
    } catch (error: any) {
      console.error('Failed to save form:', error);
      throw error;
    }
  }, [state.schema, state.formId]);

  const publishSchema = useCallback(async (comment?: string): Promise<void> => {
    try {
      // 1. Save first (Draft)
      await saveSchema(comment);

      // 2. Then publish
      if (state.formId && state.formId !== 'new') {
        await formsApi.publishForm(state.formId, comment);
        toast({
          title: "Success",
          description: "Form published successfully!",
        });
      } else {
        // Should not happen if saveSchema works correctly for new forms
        console.warn('Cannot publish a new form before saving it first.');
      }
    } catch (error: any) {
      console.error('Failed to publish form:', error);
      const message = error.response?.data?.error || error.message || 'Failed to publish form. Please try again.';
      toast({
        title: "Error",
        description: message,
        variant: "destructive"
      });
    }
  }, [saveSchema, state.formId]);

  const addPage = () => {
    const now = new Date().toISOString();
    const newPage = {
      id: `page-${Date.now()}`,
      name: `Page ${state.schema.pages.length + 1}`,
      title: `Page ${state.schema.pages.length + 1}`,
      order: state.schema.pages.length,
      sections: [],
      navigation: {
        prevLabel: 'Previous',
        nextLabel: 'Next'
      },
      createdAt: now,
      updatedAt: now
    };
    dispatch({ type: 'ADD_PAGE', payload: newPage });
  };

  const addSection = (pageId: string) => {
    const page = state.schema.pages.find(p => p.id === pageId);
    if (!page) return;

    const now = new Date().toISOString();
    const newSection: FormSection = {
      id: `section-${Date.now()}`,
      name: `Section ${page.sections.length + 1}`,
      title: `Section ${page.sections.length + 1}`,
      order: page.sections.length,
      layout: 'single',
      columns: [{
        id: `column-${Date.now()}`,
        title: '',
        width: '1fr',
        rowId: 'row-default',
        fields: [],
        order: 0,
        createdAt: now,
        updatedAt: now
      }],
      showTitle: true,
      createdAt: now,
      updatedAt: now
    };

    dispatch({ type: 'ADD_SECTION', payload: { pageId, section: newSection } });
  };

  const addColumn = (pageId: string, sectionId: string, index?: number, width: string = '1fr', columnId?: string, rowId?: string) => {
    const page = state.schema.pages.find(p => p.id === pageId);
    const section = page?.sections.find(s => s.id === sectionId);
    if (!page || !section) return;

    // Relaxed column limit for flex layout
    if (section.columns.length >= 20) {
      toast({
        title: "Limit Reached",
        description: "Maximum 20 columns allowed per section",
        variant: "destructive"
      });
      return;
    }

    const now = new Date().toISOString();
    const targetRowId = rowId || `row-${Date.now()}`;

    // If adding to an existing row, update sibling columns to share width (1fr)
    if (rowId) {
      const siblingColumns = section.columns.filter(c => c.rowId === rowId);
      if (siblingColumns.length > 0) {
        siblingColumns.forEach(col => {
          // Update all siblings to 1fr if they aren't already
          if (col.width !== '1fr') {
            dispatch({
              type: 'UPDATE_COLUMN',
              payload: {
                pageId,
                sectionId,
                columnId: col.id,
                column: { ...col, width: '1fr' }
              }
            });
          }
        });
      }
    }

    const newColumn = {
      id: columnId || `column-${Date.now()}`,
      title: '',
      width: width,
      rowId: rowId || `row-${Date.now()}`,
      fields: [],
      order: index !== undefined ? index : section.columns.length,
      createdAt: now,
      updatedAt: now
    };

    dispatch({ type: 'ADD_COLUMN', payload: { pageId, sectionId, column: newColumn, index } });
  };

  const updateColumn = (pageId: string, sectionId: string, columnId: string, updates: Partial<FormColumn>) => {
    const page = state.schema.pages.find(p => p.id === pageId);
    const section = page?.sections.find(s => s.id === sectionId);
    const column = section?.columns.find(c => c.id === columnId);
    if (!page || !section || !column) return;

    dispatch({
      type: 'UPDATE_COLUMN',
      payload: {
        pageId,
        sectionId,
        columnId,
        column: { ...column, ...updates, updatedAt: new Date().toISOString() }
      }
    });
  };

  const addField = useCallback((pageId: string, sectionId: string, columnId: string, type: string, index?: number) => {
    const page = state.schema.pages.find(p => p.id === pageId);
    const section = page?.sections.find(s => s.id === sectionId);
    const column = section?.columns.find(c => c.id === columnId);
    if (!page || !section || !column) return;

    const maxOrder = column.fields.length > 0
      ? Math.max(...column.fields.map(f => f.order || 0))
      : -1;

    // Set default properties based on field type
    let defaultProperties: FieldProperties = {};
    let defaultValidation: FieldValidation = { rules: [] };
    let defaultDataType: DataType | undefined;

    switch (type) {
      // Basic Input Fields
      case 'text':
        defaultProperties = { placeholder: '' };
        defaultDataType = 'text'; // Text field with data type
        break;
      case 'textarea':
        defaultProperties = { placeholder: '', textRows: 3 };
        break;
      case 'email':
        defaultProperties = { placeholder: 'example@email.com' };
        defaultDataType = 'email';
        break;
      case 'phone':
        defaultProperties = { placeholder: '+1 (555) 000-0000' };
        defaultDataType = 'phone';
        break;
      case 'url':
        defaultProperties = { placeholder: 'https://example.com' };
        defaultDataType = 'url';
        break;
      case 'password':
        defaultProperties = { placeholder: '********' };
        defaultDataType = 'password';
        break;
      case 'rich_text':
        defaultProperties = {
          toolbar: ['bold', 'italic', 'underline', 'list', 'link'],
          height: 120
        };
        break;

      // Choice Fields
      case 'select':
      case 'multiselect':
      case 'radio':
      case 'checkbox':
      case 'multiple_choice':
        defaultProperties = {
          options: [
            { label: 'Option 1', value: 'option1' },
            { label: 'Option 2', value: 'option2' },
            { label: 'Option 3', value: 'option3' }
          ]
        };
        break;

      // Numeric & Specialized Inputs
      case 'numeric':
        defaultProperties = { min: 0, max: 100, step: 1 };
        break;
      case 'date':
        defaultProperties = {};
        break;
      case 'geolocation':
        defaultProperties = {
          geolocation: {
            autoDetect: true,
            accuracy: 100,
            timeout: 10000,
            enableHighAccuracy: false
          }
        };
        break;
      case 'ink':
        defaultProperties = {
          ink: {
            width: 400,
            height: 200,
            penColor: '#000000',
            penWidth: 2,
            required: false
          }
        };
        break;

      // File & Media
      case 'file':
        defaultProperties = { accept: '', multiple: false };
        break;
      case 'file_selection':
        defaultProperties = {
          accept: 'image/*,.pdf,.doc,.docx',
          multiple: true,
          maxSize: 10485760 // 10MB
        };
        break;

      // Advanced/Logic Fields
      case 'auto_logic':
        defaultProperties = {
          autoLogic: {
            rules: [],
            insertContent: '',
            excludeContent: false
          }
        };
        break;
      case 'validator':
        defaultProperties = {
          validator: {
            expression: '',
            errorMessage: 'Validation failed'
          }
        };
        break;
      case 'variable':
        defaultProperties = {
          variable: {
            expression: '',
            scope: 'form',
            persist: false
          }
        };
        break;
      case 'data_source':
        defaultProperties = {
          dataSource: {
            type: 'api',
            displayMode: 'dropdown',
            allowUpload: false
          }
        };
        break;
      case 'content_library':
        defaultProperties = {
          contentLibrary: {
            allowMultiple: false,
            preview: true,
            types: ['text', 'image']
          }
        };
        break;

      // Display & UI Elements
      case 'repeater':
        defaultProperties = { min: 0, max: 10 };
        break;
      case 'label':
        defaultProperties = {};
        break;
      case 'button':
        defaultProperties = {
          button: {
            text: 'Click me',
            action: 'submit',
            style: 'primary'
          }
        };
        break;

      // Special Purpose
      case 'barcode':
        defaultProperties = {
          barcode: {
            type: 'code128',
            width: 200,
            height: 100,
            includeText: true
          }
        };
        break;
      case 'chart':
        defaultProperties = {
          chart: {
            type: 'bar',
            showLegend: true,
            showLabels: false
          }
        };
        break;

      default:
        defaultProperties = {};
    }

    // Generate label and name
    const fieldLabel = `${type.charAt(0).toUpperCase() + type.slice(1)} Field`;

    // Get existing names to ensure uniqueness
    const existingNames = variableValidationService.getAllVariableNames(state.schema);
    const fieldName = variableValidationService.generateUniqueVariableName(fieldLabel, existingNames);

    const newField: FormField = {
      id: `field-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      name: fieldName,
      label: fieldLabel,
      type: type as FieldType,
      dataType: defaultDataType,
      required: false,
      order: maxOrder + 1,
      properties: defaultProperties,
      validation: defaultValidation,
      showLabel: true,
      labelPosition: 'above' as const,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    dispatch({ type: 'ADD_FIELD', payload: { pageId, sectionId, columnId, field: newField, index } });
  }, [state.schema.pages]);

  const duplicateElement = (type: 'page' | 'section' | 'column' | 'field', id: string) => {
    if (type === 'field') {
      // Find the field location
      let foundPageId, foundSectionId, foundColumnId, foundField, foundIndex;

      for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
        const page = state.schema.pages[pageIndex];
        for (let sectionIndex = 0; sectionIndex < page.sections.length; sectionIndex++) {
          const section = page.sections[sectionIndex];
          for (let columnIndex = 0; columnIndex < section.columns.length; columnIndex++) {
            const column = section.columns[columnIndex];
            const fieldIndex = column.fields.findIndex(f => f.id === id);
            if (fieldIndex !== -1) {
              foundPageId = page.id;
              foundSectionId = section.id;
              foundColumnId = column.id;
              foundField = column.fields[fieldIndex];
              foundIndex = fieldIndex;
              break;
            }
          }
          if (foundField) break;
        }
        if (foundField) break;
      }

      if (foundField && foundPageId && foundSectionId && foundColumnId) {
        // Create clone
        const existingNames = variableValidationService.getAllVariableNames(state.schema);
        // Try to preserve the original name base if possible, or just use label
        const baseName = foundField.name + '_copy';
        const newName = variableValidationService.generateUniqueVariableName(baseName, existingNames);

        const newField = {
          ...JSON.parse(JSON.stringify(foundField)),
          id: `field-${Date.now()}`,
          name: newName, // Ensure unique name
          label: foundField.label + ' (Copy)',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };

        // We want to insert AFTER the current field
        dispatch({
          type: 'ADD_FIELD',
          payload: {
            pageId: foundPageId,
            sectionId: foundSectionId,
            columnId: foundColumnId,
            field: newField,
            index: (foundIndex || 0) + 1
          }
        });
      }
    } else if (type === 'section') {
      let foundPageId, foundSection;
      for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
        const page = state.schema.pages[pageIndex];
        const section = page.sections.find(s => s.id === id);
        if (section) {
          foundPageId = page.id;
          foundSection = section;
          break;
        }
      }

      if (foundPageId && foundSection) {
        // Deep clone section
        const newSection: FormSection = JSON.parse(JSON.stringify(foundSection));
        newSection.id = `section-${Date.now()}`;
        newSection.title = `${newSection.title} (Copy)`;

        // Regenerate IDs for columns and fields to avoid collisions
        newSection.columns = newSection.columns.map((col: FormColumn) => ({
          ...col,
          id: `column-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          fields: col.fields.map((f: FormField) => {
            const existingNames = variableValidationService.getAllVariableNames(state.schema);
            return {
              ...f,
              id: `field-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              name: variableValidationService.generateUniqueVariableName(f.name + '_copy', existingNames)
            };
          })
        }));

        dispatch({
          type: 'ADD_SECTION',
          payload: {
            pageId: foundPageId,
            section: newSection
          }
        });
      }
    } else {
      // Implementation for duplicating other elements can be added here
      console.log(`Duplicating ${type}:`, id);
    }
  };

  const deleteElement = (type: 'page' | 'section' | 'column' | 'field', id: string, parentId?: string) => {
    let pId = parentId;

    // Auto-discover parentId if not provided
    if (!pId) {
      if (type === 'section') {
        const page = state.schema.pages.find(p => p.sections.some(s => s.id === id));
        if (page) pId = page.id;
      } else if (type === 'column') {
        for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
          const page = state.schema.pages[pageIndex];
          const section = page.sections.find(s => s.columns.some(c => c.id === id));
          if (section) {
            pId = `${page.id}:${section.id}`;
            break;
          }
        }
      } else if (type === 'field') {
        for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
          const page = state.schema.pages[pageIndex];
          for (let sectionIndex = 0; sectionIndex < page.sections.length; sectionIndex++) {
            const section = page.sections[sectionIndex];
            const column = section.columns.find(c => c.fields.some(f => f.id === id));
            if (column) {
              pId = `${page.id}:${section.id}:${column.id}`;
              break;
            }
          }
          if (pId) break;
        }
      }
    }

    switch (type) {
      case 'page':
        dispatch({ type: 'DELETE_PAGE', payload: id });
        break;
      case 'section':
        if (pId) {
          dispatch({ type: 'DELETE_SECTION', payload: { pageId: pId, sectionId: id } });
        }
        break;
      case 'column':
        if (pId) {
          const [pageId, sectionId] = pId.split(':');
          dispatch({ type: 'DELETE_COLUMN', payload: { pageId, sectionId, columnId: id } });
        }
        break;
      case 'field':
        if (pId) {
          const [pageId, sectionId, columnId] = pId.split(':');
          dispatch({ type: 'DELETE_FIELD', payload: { pageId, sectionId, columnId, fieldId: id } });
        }
        break;
    }
  };

  const moveField = (sourcePageId: string, sourceSectionId: string, sourceColumnId: string, targetPageId: string, targetSectionId: string, targetColumnId: string, fieldId: string, index?: number) => {
    dispatch({ type: 'MOVE_FIELD', payload: { sourcePageId, sourceSectionId, sourceColumnId, targetPageId, targetSectionId, targetColumnId, fieldId, index } });
  };

  const addWorkflow = (workflow: FormWorkflow) => {
    dispatch({ type: 'ADD_WORKFLOW', payload: workflow });
  };

  const updateWorkflow = (id: string, updates: Partial<FormWorkflow>) => {
    dispatch({ type: 'UPDATE_WORKFLOW', payload: { id, updates } });
  };

  const deleteWorkflow = (id: string) => {
    dispatch({ type: 'DELETE_WORKFLOW', payload: id });
  };

  const value: FormBuilderContextType = {
    state,
    dispatch,
    loadSchema,
    saveSchema,
    publishSchema,
    addPage,
    addSection,
    addColumn,
    updateColumn,
    addField,
    duplicateElement,
    deleteElement,
    moveField,
    // Validation functions
    validateForm: () => {
      // Get all fields from the current schema
      const allFields: FormField[] = [];
      state.schema.pages.forEach(page => {
        page.sections.forEach(section => {
          section.columns.forEach(column => {
            allFields.push(...column.fields);
          });
        });
      });

      const result = formValidationService.validateForm(allFields, {});
      dispatch({ type: 'SET_VALIDATION_ERRORS', payload: result.errors });
      return result.isValid;
    },
    validateField: (fieldName: string, value: any) => {
      // Find the field by name
      let targetField: FormField | undefined;
      for (let pageIndex = 0; pageIndex < state.schema.pages.length; pageIndex++) {
        const page = state.schema.pages[pageIndex];
        for (let sectionIndex = 0; sectionIndex < page.sections.length; sectionIndex++) {
          const section = page.sections[sectionIndex];
          for (let columnIndex = 0; columnIndex < section.columns.length; columnIndex++) {
            const column = section.columns[columnIndex];
            const field = column.fields.find(f => f.name === fieldName);
            if (field) {
              targetField = field;
              break;
            }
          }
          if (targetField) break;
        }
        if (targetField) break;
      }

      if (!targetField) return [];

      const result = formValidationService.validateField(targetField, value);
      return result.errors;
    },
    setValidationErrors: (errors: Record<string, string[]>) => {
      dispatch({ type: 'SET_VALIDATION_ERRORS', payload: errors });
    },
    clearValidationErrors: () => {
      dispatch({ type: 'CLEAR_VALIDATION_ERRORS' });
    },
    toggleValidationDisplay: () => {
      dispatch({ type: 'TOGGLE_VALIDATION_DISPLAY' });
    },
    addWorkflow,
    updateWorkflow,
    deleteWorkflow,
    // History functions
    undo,
    redo,
    canUndo,
    canRedo
  };

  return (
    <FormBuilderContext.Provider value={value}>
      {children}
    </FormBuilderContext.Provider>
  );
}

// Hook
export function useFormBuilder() {
  const context = useContext(FormBuilderContext);
  if (context === undefined) {
    throw new Error('useFormBuilder must be used within a FormBuilderProvider');
  }
  return context;
}

# Field Validation, Conditions & Simplified Authoring — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every field type in `admin/forms/builder` gets a real, enforced validation editor; conditions can only reference fields that appear earlier in the form; and the validation UI hides advanced/technical controls behind a collapsed section by default.

**Architecture:** A new ordering utility (`field-order.ts`) flattens the schema into document order and is consumed by the Properties Panel to restrict field pickers to "prior" fields. Per-field-type `validationComponent`s (the existing plugin pattern in `field-registry-system.ts`) are added for File, Checkbox/Switch, Address, Data Grid, and Rating. The two existing Zod schema generators (frontend, used by the live form; backend, used for server-side re-validation) are extended to actually enforce the new/fixed validation fields.

**Tech Stack:** Next.js/React frontend (Vitest), Express backend (Jest), Zod for schema validation, react-hook-form + `@hookform/resolvers/zod` for the live form.

## Global Constraints

- Follow the existing `FieldDefinition.validationComponent` pattern in `apps/frontend/src/components/form-fields/definitions/*.tsx` exactly — do not invent a new registration mechanism.
- The frontend (`apps/frontend/src/lib/zod-schema-generator.ts`) and backend
  (`apps/backend/src/utils/zod-schema-generator.ts`) generators are separately maintained,
  near-duplicate files (confirmed: no shared package between the two apps). Apply matching fixes
  to both, in parallel, rather than introducing a new shared module.
- Do **not** modify `apps/frontend/src/lib/validation.ts` (`FormValidationService`) — confirmed via
  repo-wide search that nothing imports its `validateForm`/`validateField` methods outside
  `form-builder-context.tsx`'s unused context exports. It is dead code for the live form; the file
  that actually gates submission is `apps/frontend/src/lib/zod-schema-generator.ts` (wired through
  `FormRendererRHF.tsx`'s `zodResolver`).
- `t('key') || 'Fallback text'` is the established i18n pattern in this codebase (translation keys
  are not guaranteed to exist in locale files yet) — follow it for all new UI copy; do not add
  locale JSON entries.
- Every new/changed Zod validation rule must be added to **both** generators unless a comment
  explains why one side can't enforce it (see Task 6 for the file-upload exception: the backend
  never receives real file bytes in the JSON submission payload today — a separate, pre-existing
  gap in the upload pipeline, out of scope here).

---

## Task 1: Field ordering utility

**Files:**
- Create: `apps/frontend/src/lib/field-order.ts`
- Test: `apps/frontend/src/lib/field-order.test.ts`

**Interfaces:**
- Produces: `getOrderedFieldEntries(schema: FormSchema): OrderedField[]`,
  `getOrderedFields(schema: FormSchema): FormField[]`,
  `getElementCutoffIndex(schema: FormSchema, elementType: SelectedElement['type'], elementId: string): number`,
  `getFieldsBefore(schema: FormSchema, elementType: SelectedElement['type'], elementId: string): FormField[]`.
  `OrderedField` shape: `{ field: FormField; pageId: string; pageName: string; sectionId: string; sectionName: string }`.
  These are consumed by Task 3 (Properties Panel) and Task 4 (ConditionBuilder grouping).

- [ ] **Step 1: Write the failing tests**

Create `apps/frontend/src/lib/field-order.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { getOrderedFields, getFieldsBefore, getElementCutoffIndex } from './field-order';
import { FormSchema } from '@/types/form-builder';

function makeField(id: string, order: number) {
  return {
    id,
    name: id,
    label: id,
    type: 'text' as const,
    required: false,
    order,
    properties: {},
    validation: {},
  };
}

function makeSchema(): FormSchema {
  return {
    id: 'form-1',
    name: 'Test Form',
    version: '1',
    variables: [],
    workflows: [],
    settings: {} as any,
    createdAt: '',
    updatedAt: '',
    pages: [
      {
        id: 'page-2',
        name: 'page-2',
        title: 'Page Two',
        order: 1,
        sections: [
          {
            id: 'section-2a',
            name: 'section-2a',
            title: 'Section 2A',
            order: 0,
            layout: 'single',
            columns: [
              {
                id: 'col-2a-1',
                order: 0,
                fields: [makeField('field-d', 0)],
              },
            ],
          },
        ],
      },
      {
        id: 'page-1',
        name: 'page-1',
        title: 'Page One',
        order: 0,
        sections: [
          {
            id: 'section-1a',
            name: 'section-1a',
            title: 'Section 1A',
            order: 0,
            layout: 'two_col',
            columns: [
              {
                id: 'col-1a-2',
                order: 1,
                rowId: 'row-1',
                fields: [makeField('field-c', 0)],
              },
              {
                id: 'col-1a-1',
                order: 0,
                rowId: 'row-1',
                fields: [makeField('field-a', 1), makeField('field-b', 0)],
              },
            ],
          },
        ],
      },
    ],
  } as unknown as FormSchema;
}

describe('getOrderedFields', () => {
  it('flattens pages, sections, row-grouped columns, and fields into document order', () => {
    const schema = makeSchema();
    const ids = getOrderedFields(schema).map((f) => f.id);
    // page-1 (order 0) before page-2 (order 1); within page-1's row, col-1a-1 (order 0)
    // before col-1a-2 (order 1); within col-1a-1, field-b (order 0) before field-a (order 1)
    expect(ids).toEqual(['field-b', 'field-a', 'field-c', 'field-d']);
  });
});

describe('getFieldsBefore', () => {
  it('returns only fields before the target field', () => {
    const schema = makeSchema();
    expect(getFieldsBefore(schema, 'field', 'field-c').map((f) => f.id)).toEqual(['field-b', 'field-a']);
    expect(getFieldsBefore(schema, 'field', 'field-b')).toEqual([]);
    expect(getFieldsBefore(schema, 'field', 'field-d').map((f) => f.id)).toEqual(['field-b', 'field-a', 'field-c']);
  });

  it('uses the first descendant field as the cutoff for a section', () => {
    const schema = makeSchema();
    // section-2a's first field in document order is field-d itself, so fields before the
    // section are everything in page-1
    expect(getFieldsBefore(schema, 'section', 'section-2a').map((f) => f.id)).toEqual(['field-b', 'field-a', 'field-c']);
  });

  it('returns everything for an element with no matching descendant', () => {
    const schema = makeSchema();
    expect(getElementCutoffIndex(schema, 'page', 'does-not-exist')).toBe(4);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd apps/frontend && npx vitest run src/lib/field-order.test.ts`
Expected: FAIL — `Cannot find module './field-order'`

- [ ] **Step 3: Implement `field-order.ts`**

Create `apps/frontend/src/lib/field-order.ts`:

```ts
import { FormSchema, FormField, FormColumn, SelectedElement } from '@/types/form-builder';

export interface OrderedField {
  field: FormField;
  pageId: string;
  pageName: string;
  sectionId: string;
  sectionName: string;
}

/**
 * Groups a section's columns into visual rows by `rowId` (columns without a rowId are each
 * their own row), then orders rows by the lowest `column.order` in the row and orders columns
 * within a row left-to-right by `column.order`. Mirrors the grouping FormStyler.tsx uses for
 * rendering, so "document order" here matches what the author actually sees on screen.
 */
function groupColumnsByRow(columns: FormColumn[]): FormColumn[][] {
  const sorted = [...columns].sort((a, b) => a.order - b.order);
  const rows = new Map<string, FormColumn[]>();
  sorted.forEach((column) => {
    const rowId = column.rowId || column.id;
    if (!rows.has(rowId)) rows.set(rowId, []);
    rows.get(rowId)!.push(column);
  });
  return Array.from(rows.values());
}

export function getOrderedFieldEntries(schema: FormSchema): OrderedField[] {
  const entries: OrderedField[] = [];
  const pages = [...schema.pages].sort((a, b) => a.order - b.order);

  pages.forEach((page) => {
    const sections = [...page.sections].sort((a, b) => a.order - b.order);
    sections.forEach((section) => {
      const rows = groupColumnsByRow(section.columns);
      rows.forEach((row) => {
        row.forEach((column) => {
          const fields = [...column.fields].sort((a, b) => a.order - b.order);
          fields.forEach((field) => {
            entries.push({
              field,
              pageId: page.id,
              pageName: page.title || page.name,
              sectionId: section.id,
              sectionName: section.title || section.name,
            });
          });
        });
      });
    });
  });

  return entries;
}

export function getOrderedFields(schema: FormSchema): FormField[] {
  return getOrderedFieldEntries(schema).map((entry) => entry.field);
}

function findContainerCutoffIndex(
  schema: FormSchema,
  entries: OrderedField[],
  containerType: 'page' | 'section' | 'column',
  containerId: string
): number {
  for (const page of schema.pages) {
    if (containerType === 'page' && page.id === containerId) {
      const index = entries.findIndex((entry) => entry.pageId === containerId);
      return index === -1 ? entries.length : index;
    }
    for (const section of page.sections) {
      if (containerType === 'section' && section.id === containerId) {
        const index = entries.findIndex((entry) => entry.pageId === page.id && entry.sectionId === containerId);
        return index === -1 ? entries.length : index;
      }
      for (const column of section.columns) {
        if (containerType === 'column' && column.id === containerId) {
          const firstField = [...column.fields].sort((a, b) => a.order - b.order)[0];
          if (!firstField) return entries.length;
          const index = entries.findIndex((entry) => entry.field.id === firstField.id);
          return index === -1 ? entries.length : index;
        }
      }
    }
  }
  return entries.length;
}

/**
 * The position (in document order) that an element's own conditions/validation-message pickers
 * should be cut off at. Fields at or after this index are not eligible to be referenced.
 */
export function getElementCutoffIndex(
  schema: FormSchema,
  elementType: SelectedElement['type'],
  elementId: string
): number {
  const entries = getOrderedFieldEntries(schema);

  if (elementType === 'field' || elementType === 'answer') {
    const fieldId = elementType === 'answer' ? elementId.split('-answer-')[0].replace('-answer', '') : elementId;
    const index = entries.findIndex((entry) => entry.field.id === fieldId);
    return index === -1 ? entries.length : index;
  }

  return findContainerCutoffIndex(schema, entries, elementType as 'page' | 'section' | 'column', elementId);
}

export function getFieldsBefore(
  schema: FormSchema,
  elementType: SelectedElement['type'],
  elementId: string
): FormField[] {
  const entries = getOrderedFieldEntries(schema);
  const cutoff = getElementCutoffIndex(schema, elementType, elementId);
  return entries.slice(0, cutoff).map((entry) => entry.field);
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd apps/frontend && npx vitest run src/lib/field-order.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add apps/frontend/src/lib/field-order.ts apps/frontend/src/lib/field-order.test.ts
git commit -m "feat: add field ordering utility for prior-fields-only condition pickers"
```

---

## Task 2: `FieldValidation` type additions

**Files:**
- Modify: `apps/frontend/src/types/form-builder.ts:433-454` (the `FieldValidation` interface)

**Interfaces:**
- Produces: `FieldValidation.minFiles?: number`, `FieldValidation.maxFiles?: number`,
  `FieldValidation.requiredSubfields?: string[]`. Consumed by Task 6 (File) and Task 8 (Address).
  (Rating reuses the existing `min`/`max`; Switch reuses the existing `required` boolean — no new
  fields needed for those, see Tasks 5 and 10 for why.)

- [ ] **Step 1: Add the new fields**

In `apps/frontend/src/types/form-builder.ts`, find:

```ts
export interface FieldValidation {
  required?: boolean;
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  custom?: string; // Custom validation function name or script
  message?: string; // Custom error message
  minValue?: number;
  maxValue?: number;
  minDate?: string;
  maxDate?: string;
  maxSelection?: number;
  minRows?: number;
  maxRows?: number;
  customMessage?: string;
  customRegex?: string;
  fileTypes?: string[];
  maxFileSize?: number;
  rules?: ValidationRule[];
}
```

Replace with:

```ts
export interface FieldValidation {
  required?: boolean;
  min?: number;
  max?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  custom?: string; // Custom validation function name or script
  message?: string; // Custom error message
  minValue?: number;
  maxValue?: number;
  minDate?: string;
  maxDate?: string;
  maxSelection?: number;
  minRows?: number;
  maxRows?: number;
  customMessage?: string;
  customRegex?: string;
  fileTypes?: string[];
  maxFileSize?: number;
  minFiles?: number; // Minimum number of files (multi-file upload fields)
  maxFiles?: number; // Maximum number of files (multi-file upload fields)
  requiredSubfields?: string[]; // Address/Location: subfield keys ('address2'|'city'|'state'|'zip'|'country') that must be filled in
  rules?: ValidationRule[];
}
```

This is a type-only change with no runtime behavior — it's verified by Tasks 6 and 8 compiling and
their tests passing, not by a standalone test here.

- [ ] **Step 2: Verify the frontend still type-checks**

Run: `cd apps/frontend && npx tsc --noEmit -p tsconfig.json`
Expected: no new errors (pre-existing errors, if any, are unrelated to this change — compare
against a `tsc --noEmit` run before this edit if unsure)

- [ ] **Step 3: Commit**

```bash
git add apps/frontend/src/types/form-builder.ts
git commit -m "feat: add minFiles/maxFiles/requiredSubfields to FieldValidation"
```

---

## Task 3: Restrict Properties Panel field pickers to prior fields; hide Validation tab for layout-only types

**Files:**
- Modify: `apps/frontend/src/components/form-builder/PropertiesPanel.tsx:1-77` (imports), `:232-293` (main component), `:669`, `:679`, `:705` (call sites)

**Interfaces:**
- Consumes: `getFieldsBefore` from Task 1.
- Produces: a `priorFields: FormField[]` value in `PropertiesPanel`'s main component, passed as the
  `allFields` prop specifically to `FieldValidationTab` and to `LogicTab` (both call sites) — the
  three other `allFields` consumers (`AdvancedTab`, `ElementGeneralTab`/`ColumnGeneralTab`,
  `FormSettingsTab`) keep receiving the full unfiltered list, unchanged. `LogicTab` also gains a
  `schema?: FormSchema` prop, forwarded to `ConditionBuilder` (consumed by Task 4).

- [ ] **Step 1: Add the import**

In `apps/frontend/src/components/form-builder/PropertiesPanel.tsx`, after the existing line:

```ts
import { DependenciesList } from './DependenciesList';
```

add:

```ts
import { getFieldsBefore } from '@/lib/field-order';
```

- [ ] **Step 2: Compute `priorFields` in the main component**

Find (around line 246-263):

```ts
  // Helper to get all fields for condition building
  const getAllFields = (): FormField[] => {
    const fields: FormField[] = [];
    state.schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            // Don't include the current field in its own conditions to avoid recursion/confusion
            if (field.id !== selectedElement?.id) {
              fields.push(field);
            }
          });
        });
      });
    });
    return fields;
  };
  
  const allFields = getAllFields();
```

Replace with:

```ts
  // Helper to get all fields for condition building
  const getAllFields = (): FormField[] => {
    const fields: FormField[] = [];
    state.schema.pages.forEach(page => {
      page.sections.forEach(section => {
        section.columns.forEach(column => {
          column.fields.forEach(field => {
            // Don't include the current field in its own conditions to avoid recursion/confusion
            if (field.id !== selectedElement?.id) {
              fields.push(field);
            }
          });
        });
      });
    });
    return fields;
  };
  
  const allFields = getAllFields();

  // Fields eligible for THIS element's own conditions/validation-message variables: only fields
  // that appear before it in document order (page > section > row > column > field). Other
  // `allFields` consumers (form/page/column general settings, calculated-value pickers) keep the
  // full list — this restriction is specifically for conditions and validation messages.
  const priorFields = selectedElement
    ? getFieldsBefore(state.schema, selectedElement.type, selectedElement.id)
    : allFields;
```

- [ ] **Step 3: Hide the Validation tab for layout-only field types**

Find (around line 265-285):

```ts
  // Determine visible tabs based on selected element type
  const getVisibleTabs = (): TabType[] => {
    if (!selectedElement) {
      return ['form', 'logic', 'advanced'];
    }

    switch (selectedElement.type) {
      case 'field':
        return ['general', 'logic', 'validation', 'advanced'];
      case 'answer':
        return ['general', 'logic', 'advanced'];
      case 'page':
        return ['general', 'approval', 'logic', 'advanced'];
      case 'section':
        return ['general', 'logic', 'advanced']; // No validation for containers
      case 'column':
        return ['general', 'logic', 'advanced'];
      default:
        return ['general', 'advanced'];
    }
  };
```

Replace with:

```ts
  // Field types that don't collect a value — no Validation tab for these.
  const NON_VALIDATABLE_FIELD_TYPES: FieldType[] = ['divider', 'spacer', 'label', 'button', 'group', 'section', 'disclosure', 'summary'];

  // Determine visible tabs based on selected element type
  const getVisibleTabs = (): TabType[] => {
    if (!selectedElement) {
      return ['form', 'logic', 'advanced'];
    }

    switch (selectedElement.type) {
      case 'field': {
        const tabs: TabType[] = ['general', 'logic', 'advanced'];
        const fieldType = (selectedData as FormField | null)?.type;
        if (!fieldType || !NON_VALIDATABLE_FIELD_TYPES.includes(fieldType)) {
          tabs.splice(2, 0, 'validation');
        }
        return tabs;
      }
      case 'answer':
        return ['general', 'logic', 'advanced'];
      case 'page':
        return ['general', 'approval', 'logic', 'advanced'];
      case 'section':
        return ['general', 'logic', 'advanced']; // No validation for containers
      case 'column':
        return ['general', 'logic', 'advanced'];
      default:
        return ['general', 'advanced'];
    }
  };
```

- [ ] **Step 4: Wire `priorFields` and `schema` into the three call sites**

Find (around line 663-670):

```tsx
          {selectedElement?.type === 'field' && activeTab === 'validation' && (
            <FieldValidationTab 
              field={safeSelectedData as FormField} 
              onUpdate={updateElement} 
              availableFragments={availableFragments} 
              allVariables={getAllVariableNames()}
              allFields={allFields}
            />
          )}
```

Replace with:

```tsx
          {selectedElement?.type === 'field' && activeTab === 'validation' && (
            <FieldValidationTab 
              field={safeSelectedData as FormField} 
              onUpdate={updateElement} 
              availableFragments={availableFragments} 
              allVariables={getAllVariableNames()}
              allFields={priorFields}
            />
          )}
```

Find (around line 673-695):

```tsx
          {selectedElement?.type === 'field' && activeTab === 'logic' && (
            <>
              <LogicTab 
                element={safeSelectedData} 
                elementType={selectedElement.type} 
                onUpdate={updateElement} 
                allFields={allFields}
                allVariables={getAllVariableNames()}
              />
```

Replace with:

```tsx
          {selectedElement?.type === 'field' && activeTab === 'logic' && (
            <>
              <LogicTab 
                element={safeSelectedData} 
                elementType={selectedElement.type} 
                onUpdate={updateElement} 
                allFields={priorFields}
                allVariables={getAllVariableNames()}
                schema={state.schema}
              />
```

Find (around line 697-708):

```tsx
          {activeTab === 'logic' && selectedElement?.type !== 'field' && (
            <LogicTab 
              element={selectedElement ? safeSelectedData : state.schema.settings} 
              elementType={selectedElement ? selectedElement.type : 'form'} 
              onUpdate={selectedElement ? updateElement : (updates) => dispatch({ 
                type: 'UPDATE_SCHEMA', 
                payload: { settings: { ...(state.schema.settings || {}), ...updates } } 
              })} 
              allFields={allFields}
              allVariables={getAllVariableNames()}
            />
          )}
```

Replace with:

```tsx
          {activeTab === 'logic' && selectedElement?.type !== 'field' && (
            <LogicTab 
              element={selectedElement ? safeSelectedData : state.schema.settings} 
              elementType={selectedElement ? selectedElement.type : 'form'} 
              onUpdate={selectedElement ? updateElement : (updates) => dispatch({ 
                type: 'UPDATE_SCHEMA', 
                payload: { settings: { ...(state.schema.settings || {}), ...updates } } 
              })} 
              allFields={selectedElement ? priorFields : allFields}
              allVariables={getAllVariableNames()}
              schema={state.schema}
            />
          )}
```

- [ ] **Step 5: Add the `schema` prop to `LogicTab` and forward it to `ConditionBuilder`**

Find (around line 1980-1991):

```ts
function LogicTab({ 
  element, 
  elementType, 
  onUpdate,
  allFields,
  allVariables
}: { 
  element: any; 
  elementType: string; 
  onUpdate: (updates: any) => void;
  allFields: FormField[];
  allVariables: string[];
}) {
```

Replace with:

```ts
function LogicTab({ 
  element, 
  elementType, 
  onUpdate,
  allFields,
  allVariables,
  schema
}: { 
  element: any; 
  elementType: string; 
  onUpdate: (updates: any) => void;
  allFields: FormField[];
  allVariables: string[];
  schema?: FormSchemaType;
}) {
```

`FormSchemaType` avoids clashing with the local `schema` variable name — add the import alias at
the top of the file, next to the other `form-builder` type imports (around line 65):

Find:

```ts
import { FormPage, FormSection, FormColumn, FormField, FieldType, DataType, ColumnWidth, FieldOption, FormSettings, PageApprovalConfig } from '@/types/form-builder';
```

Replace with:

```ts
import { FormPage, FormSection, FormColumn, FormField, FieldType, DataType, ColumnWidth, FieldOption, FormSettings, PageApprovalConfig, FormSchema as FormSchemaType } from '@/types/form-builder';
```

Then find, inside `LogicTab` (around line 2036-2043):

```tsx
            <ConditionBuilder
              conditions={element.conditions || []}
              onChange={(newConditions) => onUpdate({ conditions: newConditions })}
              fields={allFields}
              variables={variableObjects}
              title={t('visibility_conditions')}
              emptyLabel={t('add_visibility_rule')}
            />
```

Replace with:

```tsx
            <ConditionBuilder
              conditions={element.conditions || []}
              onChange={(newConditions) => onUpdate({ conditions: newConditions })}
              fields={allFields}
              schema={schema}
              variables={variableObjects}
              title={t('visibility_conditions')}
              emptyLabel={t('add_visibility_rule')}
            />
```

- [ ] **Step 6: Manually verify in the browser**

Run: `cd apps/frontend && npm run dev`

1. Open a form in `/admin/forms/builder` with at least 2 fields on the canvas.
2. Select the *first* field, go to its Logic tab → Visibility Conditions → Add a condition group.
   The field picker should be empty/show no fields (nothing comes before the first field).
3. Select the *second* field, go to its Logic tab. The field picker should show only the first
   field.
4. Drag a Divider or Label element onto the canvas, select it — confirm there is no Validation tab.
5. Select a Text field — confirm the Validation tab is still present.

- [ ] **Step 7: Commit**

```bash
git add apps/frontend/src/components/form-builder/PropertiesPanel.tsx
git commit -m "feat: restrict condition/validation field pickers to fields prior to the current element"
```

---

## Task 4: ConditionBuilder — group picker by page/section, flag legacy forward references

**Files:**
- Modify: `apps/frontend/src/components/form-builder/ConditionBuilder.tsx` (whole file)

**Interfaces:**
- Consumes: `getOrderedFieldEntries` from Task 1 (`@/lib/field-order`); `schema` prop forwarded by
  Task 3's `LogicTab`.
- Produces: `ConditionBuilder` gains an optional `schema?: FormSchema` prop. When provided, the
  field `<Select>` groups options by page → section, and any rule whose `field` value isn't in the
  allowed `fields` list (a stale/legacy forward reference) renders with a warning badge instead of
  silently disappearing. When `schema` is omitted (the 3 other call sites — `CompareConfig.tsx`,
  `FilterConfig.tsx`, `WorkflowPropertiesPanel.tsx`), behavior is unchanged from today.

- [ ] **Step 1: Replace the whole file**

Replace the full contents of `apps/frontend/src/components/form-builder/ConditionBuilder.tsx`:

```tsx
'use client';

import React, { useState } from 'react';
import { GitBranch, Plus, X, Variable, AlertTriangle } from 'lucide-react';
import { FormCondition, ConditionRule, FormField, FormSchema } from '@/types/form-builder';
import { getOrderedFieldEntries } from '@/lib/field-order';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { 
  Select, 
  SelectContent, 
  SelectGroup, 
  SelectItem, 
  SelectLabel, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { useI18n } from '@/lib/i18n-context';
import { InputWithVariables } from './InputWithVariables';

export function ConditionBuilder({
  conditions = [],
  onChange,
  fields,
  schema,
  variables = [],
  title,
  emptyLabel,
  className
}: {
  conditions?: FormCondition[];
  onChange: (conditions: FormCondition[]) => void;
  fields: FormField[];
  schema?: FormSchema;
  variables?: any[];
  title?: string;
  emptyLabel?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const displayTitle = title || t('conditions');
  const displayEmptyLabel = emptyLabel || t('add_logic_conditions');

  const allowedFieldIds = new Set(fields.map(f => f.id));

  // Only computed when `schema` is provided (the field/page/section/column Logic tab). Other
  // callers (workflow condition/filter configs) don't pass schema and get the pre-existing flat
  // "Form Fields" group with no legacy-reference warnings.
  const orderedEntries = schema ? getOrderedFieldEntries(schema) : [];
  const fieldLocationById = new Map(orderedEntries.map(e => [e.field.id, e]));

  const fieldGroups = (() => {
    if (!schema) {
      return [{ pageName: null as string | null, sectionName: null as string | null, fields }];
    }
    const groups: { pageName: string; sectionName: string; fields: FormField[] }[] = [];
    fields.forEach(field => {
      const location = fieldLocationById.get(field.id);
      const pageName = location?.pageName || t('other') || 'Other';
      const sectionName = location?.sectionName || '';
      const key = `${pageName}::${sectionName}`;
      let group = groups.find(g => `${g.pageName}::${g.sectionName}` === key);
      if (!group) {
        group = { pageName, sectionName, fields: [] };
        groups.push(group);
      }
      group.fields.push(field);
    });
    return groups;
  })();

  const renderFieldOptions = () => (
    <>
      {fieldGroups.map((group, i) => (
        <SelectGroup key={`${group.pageName}-${group.sectionName}-${i}`}>
          <SelectLabel>
            {group.pageName ? `${group.pageName}${group.sectionName ? ` – ${group.sectionName}` : ''}` : t('form_fields')}
          </SelectLabel>
          {group.fields.map(f => (
            <SelectItem key={f.id} value={f.id} title={f.label || f.name} className="truncate block">
              <span className="font-mono text-xs text-gray-500 mr-2">[{f.name}]</span>
              {f.label || f.name}
            </SelectItem>
          ))}
        </SelectGroup>
      ))}
      {variables && variables.length > 0 && (
        <SelectGroup>
          <SelectLabel>{t('workflow_variables')}</SelectLabel>
          {variables.map((v: any) => (
            <SelectItem key={v.id || v.name || `var-${Math.random()}`} value={`variables.${v.name}`}>
              {v.name}
            </SelectItem>
          ))}
        </SelectGroup>
      )}
    </>
  );

  const addGroup = () => {
    const newGroup: FormCondition = {
      id: `condition-${Date.now()}`,
      type: 'show',
      operator: 'and',
      rules: [{
        field: fields[0]?.id || '',
        operator: 'equals',
        value: ''
      }]
    };
    onChange([...conditions, newGroup]);
  };

  const updateGroup = (index: number, updates: Partial<FormCondition>) => {
    const newConditions = [...conditions];
    newConditions[index] = { ...newConditions[index], ...updates };
    onChange(newConditions);
  };

  const removeGroup = (index: number) => {
    const newConditions = [...conditions];
    newConditions.splice(index, 1);
    onChange(newConditions);
  };

  const addRule = (groupIndex: number) => {
    const newRule: ConditionRule = {
      field: fields[0]?.id || '',
      operator: 'equals',
      value: '',
      valueType: 'value'
    };
    const group = conditions[groupIndex];
    updateGroup(groupIndex, { rules: [...(group.rules || []), newRule] });
  };

  const updateRule = (groupIndex: number, ruleIndex: number, updates: Partial<ConditionRule>) => {
    const group = conditions[groupIndex];
    const newRules = [...(group.rules || [])];
    newRules[ruleIndex] = { ...newRules[ruleIndex], ...updates };
    updateGroup(groupIndex, { rules: newRules });
  };

  const removeRule = (groupIndex: number, ruleIndex: number) => {
    const group = conditions[groupIndex];
    const newRules = [...(group.rules || [])];
    newRules.splice(ruleIndex, 1);
    updateGroup(groupIndex, { rules: newRules });
  };

  if (conditions.length === 0) {
    return (
      <Button
        variant="ghost"
        onClick={addGroup}
        className="flex items-center text-sm text-blue-600 hover:text-blue-700 mt-2 font-medium hover:bg-blue-50 p-0 h-auto"
      >
        <GitBranch className="h-4 w-4 mr-2" />
        {displayEmptyLabel}
      </Button>
    );
  }

  return (
    <div className="space-y-3 mt-4 border-t border-gray-100 pt-4">
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider flex items-center gap-2">
          <GitBranch className="h-3.5 w-3.5" />
          {displayTitle}
        </div>
      </div>
      
      {conditions.map((group, groupIndex) => (
        <div key={group.id} className="bg-gray-50 p-3 rounded-lg border border-gray-200">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center space-x-2">
              <span className="text-sm font-medium text-gray-700">{t('condition_group')} {groupIndex + 1}</span>
              <Select
                value={group.operator}
                onValueChange={(val) => updateGroup(groupIndex, { operator: val as 'and' | 'or' })}
              >
                <SelectTrigger className="w-[180px] h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectItem value="and">{t('match_all_rules')}</SelectItem>
                  <SelectItem value="or">{t('match_any_rule')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button 
              variant="ghost"
              size="icon"
              onClick={() => removeGroup(groupIndex)} 
              className="h-8 w-8 text-gray-400 hover:text-red-500 hover:bg-red-50"
              title={t('remove_condition_group')}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="space-y-2 pl-2 border-l-2 border-gray-200">
            {(group.rules || []).map((rule, ruleIndex) => {
              const isLegacyReference = !!rule.field && schema && !allowedFieldIds.has(rule.field);
              const legacyFieldLabel = isLegacyReference ? fieldLocationById.get(rule.field)?.field.label
                || fieldLocationById.get(rule.field)?.field.name
                || rule.field : null;

              return (
              <div key={ruleIndex} className="bg-white p-3 rounded border border-gray-200 mb-2 shadow-sm">
                {isLegacyReference && (
                  <div className="flex items-center gap-1.5 text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1 mb-2 text-xs">
                    <AlertTriangle className="h-3.5 w-3.5 flex-shrink-0" />
                    <span>
                      {(t('legacy_forward_reference_warning') || 'References "{{field}}", which appears later in the form and may not evaluate as expected.').replace('{{field}}', legacyFieldLabel || '')}
                    </span>
                  </div>
                )}
                <div className="flex flex-col gap-2 mb-2">
                  <div className="flex gap-2 w-full">
                    <Select
                      value={rule.field}
                      onValueChange={(val) => updateRule(groupIndex, ruleIndex, { field: val })}
                    >
                      <SelectTrigger className="flex-1 h-9 text-sm [&>span]:block [&>span]:truncate [&>span]:hover:overflow-x-auto">
                        <SelectValue placeholder={t('select_field')} />
                      </SelectTrigger>
                      <SelectContent position="popper" className="w-[250px] max-h-80 overflow-y-auto">
                        {isLegacyReference && (
                          <SelectItem key={rule.field} value={rule.field} disabled className="truncate block opacity-60">
                            {legacyFieldLabel} ({t('no_longer_available') || 'no longer available'})
                          </SelectItem>
                        )}
                        {renderFieldOptions()}
                      </SelectContent>
                    </Select>

                    <Button 
                      variant="ghost"
                      size="icon"
                      onClick={() => removeRule(groupIndex, ruleIndex)} 
                      className="h-9 w-9 text-gray-400 hover:text-red-500 hover:bg-red-50 flex-shrink-0"
                      title={t('remove_rule')}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>

                  <Select
                    value={rule.operator}
                    onValueChange={(val) => updateRule(groupIndex, ruleIndex, { operator: val as any })}
                  >
                    <SelectTrigger className="w-full h-9 text-sm">
                      <SelectValue placeholder={t('operator')} />
                    </SelectTrigger>
                    <SelectContent position="popper" className="max-h-80 overflow-y-auto">
                      <SelectItem value="equals">{t('equals')}</SelectItem>
                      <SelectItem value="not_equals">{t('not_equals')}</SelectItem>
                      <SelectItem value="contains">{t('contains')}</SelectItem>
                      <SelectItem value="not_contains">{t('not_contains')}</SelectItem>
                      <SelectItem value="starts_with">{t('starts_with')}</SelectItem>
                      <SelectItem value="ends_with">{t('ends_with')}</SelectItem>
                      <SelectItem value="greater_than">{t('greater_than')}</SelectItem>
                      <SelectItem value="less_than">{t('less_than')}</SelectItem>
                      <SelectItem value="greater_equal">{t('greater_equal')}</SelectItem>
                      <SelectItem value="less_equal">{t('less_equal')}</SelectItem>
                      <SelectItem value="is_empty">{t('is_empty')}</SelectItem>
                      <SelectItem value="is_not_empty">{t('is_not_empty')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                {!['is_empty', 'is_not_empty'].includes(rule.operator) && (
                  <div className="flex flex-col gap-2 mt-2">
                    <Select
                      value={rule.valueType || 'value'}
                      onValueChange={(val) => updateRule(groupIndex, ruleIndex, { valueType: val as any, value: '' })}
                    >
                      <SelectTrigger className="w-full h-9 text-sm bg-gray-50">
                        <SelectValue placeholder={t('value_type') || "Type"} />
                      </SelectTrigger>
                      <SelectContent position="popper">
                        <SelectItem value="value">{t('value') || 'Value'}</SelectItem>
                        <SelectItem value="field">{t('field') || 'Field'}</SelectItem>
                        <SelectItem value="variable">{t('variable') || 'Variable'}</SelectItem>
                        <SelectItem value="expression">{t('expression') || 'Expression'}</SelectItem>
                      </SelectContent>
                    </Select>

                    {(() => {
                      // Handle different value types
                      if (rule.valueType === 'field') {
                        return (
                          <Select
                            value={rule.value}
                            onValueChange={(val) => updateRule(groupIndex, ruleIndex, { value: val })}
                          >
                            <SelectTrigger className="w-full h-9 text-sm [&>span]:block [&>span]:truncate [&>span]:hover:overflow-x-auto">
                              <SelectValue placeholder={t('select_field')} />
                            </SelectTrigger>
                            <SelectContent position="popper" className="w-[250px] max-h-80 overflow-y-auto">
                              {renderFieldOptions()}
                            </SelectContent>
                          </Select>
                        );
                      }

                      if (rule.valueType === 'variable') {
                        return (
                          <Select
                            value={rule.value}
                            onValueChange={(val) => updateRule(groupIndex, ruleIndex, { value: val })}
                          >
                            <SelectTrigger className="w-full h-9 text-sm">
                              <SelectValue placeholder={t('select_variable')} />
                            </SelectTrigger>
                            <SelectContent position="popper" className="max-h-80 overflow-y-auto">
                              {variables && variables.map((v: any) => (
                                <SelectItem key={v.id || v.name} value={v.name}>{v.name}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        );
                      }

                      const selectedField = fields.find(f => f.id === rule.field);
                      const isChoiceField = selectedField && ['select', 'radio', 'multiselect', 'checkbox'].includes(selectedField.type);
                      
                      if (rule.valueType === 'value' && isChoiceField && selectedField?.properties?.options && selectedField.properties.options.length > 0) {
                        return (
                          <Select
                            value={rule.value}
                            onValueChange={(val) => updateRule(groupIndex, ruleIndex, { value: val })}
                          >
                            <SelectTrigger className="w-full h-9 text-sm">
                              <SelectValue placeholder={t('select_option')} />
                            </SelectTrigger>
                            <SelectContent position="popper" className="max-h-80 overflow-y-auto">
                              {selectedField.properties.options.map((opt: any) => (
                                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        );
                      }
                      
                      return (
                        <div className="w-full min-w-0">
                          <InputWithVariables
                            value={rule.value}
                            onChange={(val) => updateRule(groupIndex, ruleIndex, { value: val })}
                            variables={variables || []}
                            placeholder={rule.valueType === 'expression' ? "e.g. CONCAT(field1, field2)" : t('value')}
                            className="w-full"
                          />
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>
              );
            })}
            <Button
              variant="ghost"
              onClick={() => addRule(groupIndex)}
              className="flex items-center text-xs text-blue-600 hover:text-blue-700 mt-2 font-medium hover:bg-blue-50 p-2 h-auto"
            >
              <Plus className="h-3 w-3 mr-1" />
              Add Rule
            </Button>
          </div>
        </div>
      ))}
      <Button
        variant="ghost"
        onClick={addGroup}
        className="flex items-center text-sm text-blue-600 hover:text-blue-700 mt-2 font-medium hover:bg-blue-50 p-2 h-auto"
      >
        <Plus className="h-4 w-4 mr-1" />
        Add Another Condition Group
      </Button>
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

Run: `cd apps/frontend && npx tsc --noEmit -p tsconfig.json`
Expected: no new errors

- [ ] **Step 3: Manual verification**

Run: `cd apps/frontend && npm run dev`

1. In `/admin/forms/builder`, select a field partway through the form, open Logic → Visibility
   Conditions, add a condition, open the field dropdown — confirm options are grouped under
   page/section headers.
2. Manually edit a form's saved JSON (via the schema export/import, or directly in the DB) so a
   field's condition references a field that comes after it, reload the builder, select that
   field — confirm the amber warning badge appears and the stale reference is shown disabled in
   the dropdown rather than silently vanishing.
3. Open a Workflow Builder condition (e.g. a Filter or Compare action step) — confirm it still
   shows the old flat, ungrouped field list (no regression for the non-schema callers).

- [ ] **Step 4: Commit**

```bash
git add apps/frontend/src/components/form-builder/ConditionBuilder.tsx
git commit -m "feat: group condition field picker by page/section, flag legacy forward references"
```

---

## Task 5: Collapse advanced/technical validation controls; clarify Switch's Required copy

**Files:**
- Modify: `apps/frontend/src/components/form-builder/PropertiesPanel.tsx:1456-1978` (`FieldValidationTab`)

**Interfaces:**
- No new exports — this is a self-contained rewrite of `FieldValidationTab`'s internals. Consumes
  the `fieldDefinition?.validationComponent` mechanism (unchanged) which Tasks 6-10 plug into.

- [ ] **Step 1: Replace the whole `FieldValidationTab` function**

Find the complete `FieldValidationTab` function (from `function FieldValidationTab({` through its
closing `}` — currently lines 1456-1978) and replace it in full with:

```tsx
function FieldValidationTab({ 
  field, 
  onUpdate, 
  availableFragments,
  allVariables = [],
  allFields = []
}: { 
  field: FormField; 
  onUpdate: (updates: Partial<FormField>) => void; 
  availableFragments: any[];
  allVariables?: string[];
  allFields?: FormField[];
}) {
  const { t } = useI18n();
  const fieldDefinition = fieldRegistrySystem.get(field.type);
  const [expandedSections, setExpandedSections] = useState({
    required: true,
    length: false,
    custom: false,
    advanced: false
  });

  const [isAddingRule, setIsAddingRule] = useState(false);
  const [editingRuleIndex, setEditingRuleIndex] = useState<number | null>(null);
  const [currentRule, setCurrentRule] = useState<any>({
    type: 'compare',
    operator: 'equals',
    message: ''
  });

  const handleSaveRule = () => {
    const rules = [...(field.validation?.rules || [])];
    if (editingRuleIndex !== null) {
      rules[editingRuleIndex] = currentRule;
    } else {
      rules.push(currentRule);
    }
    onUpdate({
      validation: {
        ...field.validation,
        rules
      }
    });
    setIsAddingRule(false);
    setEditingRuleIndex(null);
    setCurrentRule({ type: 'compare', operator: 'equals', message: '' });
  };

  const handleEditRule = (index: number) => {
    setCurrentRule(field.validation?.rules?.[index] || {
      type: 'compare',
      operator: 'equals',
      message: ''
    });
    setEditingRuleIndex(index);
    setIsAddingRule(true);
  };

  const handleDeleteRule = (index: number) => {
    const rules = [...(field.validation?.rules || [])];
    rules.splice(index, 1);
    onUpdate({
      validation: {
        ...field.validation,
        rules
      }
    });
  };

  const variableObjects = [
    ...allVariables.map(v => ({ id: v, name: v })),
    ...allFields.map(f => ({ id: f.id, name: f.name || f.label || f.id }))
  ];

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const isTextLikeType = ['text', 'textarea', 'email', 'url', 'password', 'phone'].includes(field.type);

  return (
    <div className="space-y-6 p-4">
      {/* Validation Header */}
      <div className="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
        <CheckCircle className="h-5 w-5 text-green-600" />
        <div>
          <div className="font-medium text-gray-900">{t('validation_rules')}</div>
          <div className="text-sm text-gray-500">{t('config_validation')}</div>
        </div>
      </div>

      {/* Required Validation */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('required')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <CheckCircle className="h-4 w-4 text-red-600" />
            <span className="font-medium text-gray-900">{t('required_field_message')}</span>
          </div>
          {expandedSections.required ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.required && (
          <div className="px-4 pb-4 space-y-4">
            {field.type === 'switch' && (
              <p className="text-xs text-blue-800 bg-blue-50 border border-blue-100 rounded-md p-2">
                {t('switch_required_help') || 'When "Required" is turned on (General tab), this switch must be turned on to submit — useful for things like accepting terms and conditions.'}
              </p>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">{t('required_error_msg')}</label>
              <InputWithVariables
                value={field.validation?.customMessage || ''}
                onChange={(value) => onUpdate({
                  validation: { ...field.validation, customMessage: value }
                })}
                variables={variableObjects}
                placeholder={field.type === 'switch' ? (t('must_be_turned_on') || 'This must be turned on') : t('this_field_is_required')}
                className="w-full"
              />
            </div>
          </div>
        )}
      </div>

      {/* Dynamic Validation Configuration (per field type) */}
      {fieldDefinition?.validationComponent && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('custom')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-4 w-4 text-blue-600" />
              <span className="font-medium text-gray-900">{t('field_specific_validation')}</span>
            </div>
            {expandedSections.custom ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.custom && (
            <div className="px-4 pb-4">
              <fieldDefinition.validationComponent field={field} onUpdate={onUpdate} />
            </div>
          )}
        </div>
      )}

      {/* Length Validation */}
      {!fieldDefinition && isTextLikeType && (
        <div className="border border-gray-200 rounded-lg">
          <button
            onClick={() => toggleSection('length')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <Type className="h-4 w-4 text-blue-600" />
              <span className="font-medium text-gray-900">{t('length_validation')}</span>
            </div>
            {expandedSections.length ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {expandedSections.length && (
            <div className="px-4 pb-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('min_length')}</label>
                <input
                  type="number"
                  value={field.validation?.minLength || ''}
                  onChange={(e) => onUpdate({
                    validation: { ...field.validation, minLength: parseInt(e.target.value) || undefined }
                  })}
                  min="0"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('max_length')}</label>
                <input
                  type="number"
                  value={field.validation?.maxLength || ''}
                  onChange={(e) => onUpdate({
                    validation: { ...field.validation, maxLength: parseInt(e.target.value) || undefined }
                  })}
                  min="1"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Advanced: regex pattern, generic rule builder, custom JS — collapsed by default */}
      <div className="border border-gray-200 rounded-lg">
        <button
          onClick={() => toggleSection('advanced')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <Sliders className="h-4 w-4 text-indigo-600" />
            <span className="font-medium text-gray-900">{t('advanced') || 'Advanced'}</span>
          </div>
          {expandedSections.advanced ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
        {expandedSections.advanced && (
          <div className="px-4 pb-4 space-y-6">
            {/* Format Validation (regex) */}
            {isTextLikeType && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                  <Filter className="h-4 w-4 text-purple-600" />
                  {t('pattern_regex')}
                </label>
                <InputWithVariables
                  value={field.properties?.pattern || ''}
                  onChange={(value) => onUpdate({
                    properties: { ...field.properties, pattern: value }
                  })}
                  variables={variableObjects}
                  placeholder="^[A-Za-z]+$"
                  className="w-full font-mono text-sm"
                />
                <p className="text-xs text-gray-500 mt-1">
                  {t('regex_pattern_desc')}
                </p>
              </div>
            )}

            {/* Advanced Validation Rules */}
            <div className="border border-gray-200 rounded-lg">
              <div className="p-4 border-b border-gray-200 bg-gray-50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Sliders className="h-4 w-4 text-indigo-600" />
                    <span className="font-medium text-gray-900">{t('advanced_validation_rules')}</span>
                  </div>
                  {!isAddingRule && (
                    <button 
                      onClick={() => {
                        setEditingRuleIndex(null);
                        setCurrentRule({ type: 'compare', operator: 'equals', message: '' });
                        setIsAddingRule(true);
                      }}
                      className="flex items-center space-x-1 text-xs bg-white border border-gray-300 px-2 py-1 rounded hover:bg-gray-50 text-gray-700"
                    >
                      <Plus className="h-3 w-3" />
                      <span>{t('add_rule')}</span>
                    </button>
                  )}
                </div>
              </div>
              
              <div className="p-4 space-y-4">
                {/* Existing Rules List */}
                {field.validation?.rules && field.validation.rules.length > 0 ? (
                  <div className="space-y-2">
                    {field.validation.rules.map((rule, index) => (
                      <div key={index} className="flex items-center justify-between p-3 bg-white border border-gray-200 rounded-md text-sm">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-1">
                            <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 rounded text-xs font-medium uppercase">
                              {t(rule.type) || rule.type}
                            </span>
                            {rule.operator && (
                              <span className="text-gray-500 text-xs font-mono bg-gray-100 px-1 rounded">
                                {t(rule.operator) || rule.operator}
                              </span>
                            )}
                            {rule.value && (
                              <span className="font-medium text-gray-900">
                                {rule.value}
                              </span>
                            )}
                          </div>
                          {rule.message && (
                            <p className="text-gray-500 text-xs italic">"{rule.message}"</p>
                          )}
                        </div>
                        <div className="flex items-center space-x-1">
                          <button 
                            onClick={() => handleEditRule(index)}
                            className="text-gray-400 hover:text-blue-500 transition-colors p-1"
                            title={t('edit_rule') || 'Edit Rule'}
                          >
                            <PenTool className="h-4 w-4" />
                          </button>
                          <button 
                            onClick={() => handleDeleteRule(index)}
                            className="text-gray-400 hover:text-red-500 transition-colors p-1"
                            title={t('delete_rule') || 'Delete Rule'}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  !isAddingRule && (
                    <div className="text-center py-6 text-gray-500 text-sm border-2 border-dashed border-gray-100 rounded-lg">
                      {t('no_validation_rules')}
                    </div>
                  )
                )}

                {/* Add/Edit Rule Form */}
                {isAddingRule && (
                  <div className="bg-gray-50 p-4 rounded-lg border border-gray-200 space-y-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
                        {editingRuleIndex !== null ? t('edit_rule') : t('add_new_rule')}
                      </span>
                    </div>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">{t('rule_type')}</label>
                        <select
                          value={currentRule.type}
                          onChange={(e) => {
                            const newType = e.target.value;
                            let newOperator = currentRule.operator;
                            if (newType === 'field_length' && !['equals', 'greater_than', 'less_than'].includes(newOperator)) {
                              newOperator = 'greater_than';
                            }
                            setCurrentRule({ ...currentRule, type: newType, operator: newOperator });
                          }}
                          className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                        >
                          <option value="compare">{t('compare_value')}</option>
                          <option value="field_length">{t('field_length')}</option>
                          <option value="regular_expression">{t('regex_pattern')}</option>
                          <option value="email">{t('email_format')}</option>
                          <option value="url">{t('url_format')}</option>
                        </select>
                      </div>
                      
                      {currentRule.type === 'compare' && (
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">{t('operator')}</label>
                          <select
                            value={currentRule.operator}
                            onChange={(e) => setCurrentRule({ ...currentRule, operator: e.target.value })}
                            className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                          >
                            <option value="equals">{t('equals')}</option>
                            <option value="not_equals">{t('not_equals')}</option>
                            <option value="greater_than">{t('greater_than')}</option>
                            <option value="less_than">{t('less_than')}</option>
                            <option value="greater_equal">{t('greater_equal')}</option>
                            <option value="less_equal">{t('less_equal')}</option>
                            <option value="contains">{t('contains')}</option>
                            <option value="starts_with">{t('starts_with')}</option>
                            <option value="ends_with">{t('ends_with')}</option>
                          </select>
                        </div>
                      )}

                      {currentRule.type === 'field_length' && (
                        <div className="space-y-3">
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">{t('operator')}</label>
                            <select
                              value={currentRule.operator}
                              onChange={(e) => setCurrentRule({ ...currentRule, operator: e.target.value })}
                              className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                            >
                              <option value="equals">{t('equals')}</option>
                              <option value="greater_than">{t('greater_than')}</option>
                              <option value="less_than">{t('less_than')}</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-gray-700 mb-1">{t('length_value')}</label>
                            <input
                              type="number"
                              value={currentRule.value || ''}
                              onChange={(e) => setCurrentRule({ ...currentRule, value: parseInt(e.target.value) || 0 })}
                              className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                              min="0"
                            />
                          </div>
                        </div>
                      )}

                      {currentRule.type === 'compare' && (
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">{t('comparison_value')}</label>
                          <input
                            type="text"
                            value={currentRule.value || ''}
                            onChange={(e) => setCurrentRule({ ...currentRule, value: e.target.value })}
                            className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                            placeholder={t('comparison_value_placeholder') || "Value to compare against..."}
                          />
                        </div>
                      )}

                      {currentRule.type === 'regular_expression' && (
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">{t('regex_pattern')}</label>
                          <input
                            type="text"
                            value={currentRule.customRegex || ''}
                            onChange={(e) => setCurrentRule({ ...currentRule, customRegex: e.target.value })}
                            className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500 font-mono"
                            placeholder={t('regex_pattern_placeholder') || "^[\\w-\\.]+@([\\w-]+\\.)+[\\w-]{2,4}$"}
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">{t('error_message')}</label>
                        <input
                          type="text"
                          value={currentRule.message || ''}
                          onChange={(e) => setCurrentRule({ ...currentRule, message: e.target.value })}
                          className="w-full text-sm border-gray-300 rounded-md shadow-sm focus:border-indigo-500 focus:ring-indigo-500"
                          placeholder={t('error_message_placeholder') || "Error message to display..."}
                        />
                      </div>

                      <div className="flex justify-end space-x-2 pt-2">
                        <button
                          onClick={() => setIsAddingRule(false)}
                          className="px-3 py-1.5 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded hover:bg-gray-50"
                        >
                          {t('cancel')}
                        </button>
                        <button
                          onClick={handleSaveRule}
                          className="px-3 py-1.5 text-xs font-medium text-white bg-indigo-600 rounded hover:bg-indigo-700"
                        >
                          {t('save_rule')}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Custom Validation (JS) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <Code className="h-4 w-4 text-orange-600" />
                {t('validation_script')}
              </label>
              <textarea
                value={field.scripts?.validation || ''}
                onChange={(e) => onUpdate({
                  scripts: { ...field.scripts, validation: e.target.value }
                })}
                rows={6}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono text-sm"
                placeholder={`// Return an error string if invalid, null if valid
function validate(value, field, form) {
  if (value === 'bad') return 'This value is not allowed';
  return null;
}`}
              />
              <p className="text-xs text-gray-500 mt-1">
                {t('js_validation_desc') || 'Write a JavaScript function to validate this field. Return an error message string if invalid, or null/false if valid.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
```

Notes on what changed from the current implementation, for review:
- The `field.type === 'numeric'` "Range Validation" block is removed — `numeric` is not registered
  in `field-registry-system.ts` and cannot be created from the sidebar (confirmed unreachable), so
  it was dead code.
- "Format Validation" (regex), "Advanced Validation Rules", and "Custom Validation" (JS) now live
  inside one collapsed-by-default "Advanced" panel instead of three separately-toggled sections.
- The "Field-specific validation" wrapper and the old "Custom Validation" section both used to
  share the `expandedSections.custom` toggle key (collapsing one silently collapsed the other) —
  they're now independent (`custom` for field-specific, `advanced` for the new panel).
- Added a short explanatory note above the Required section specifically for `switch` fields,
  using the existing `field.required` flag — no new validation field was added for this (see the
  plan header's rationale under Task 5's Interfaces note above: `required` on a switch already
  means "must be true" in both the frontend and backend Zod generators today).

- [ ] **Step 2: Type-check**

Run: `cd apps/frontend && npx tsc --noEmit -p tsconfig.json`
Expected: no new errors

- [ ] **Step 3: Manual verification**

Run: `cd apps/frontend && npm run dev`

1. Select a Text field, open the Validation tab — confirm Required and Length Validation are
   visible by default, and "Advanced" is present but collapsed.
2. Expand "Advanced" — confirm the regex box, rule builder, and JS script box are all there and
   still functional (add a rule, save it, confirm it appears in the list).
3. Select a Switch field, open the Validation tab — confirm the blue explanatory note appears
   above the Required message field.

- [ ] **Step 4: Commit**

```bash
git add apps/frontend/src/components/form-builder/PropertiesPanel.tsx
git commit -m "feat: collapse advanced validation controls behind a single Advanced section"
```

---

## Task 6: File/Image upload validation (max size, min/max files)

**Files:**
- Modify: `apps/frontend/src/components/form-fields/definitions/FileFieldDefinition.tsx`
- Modify: `apps/frontend/src/lib/zod-schema-generator.ts`
- Modify: `apps/backend/src/utils/zod-schema-generator.ts`
- Test: `apps/frontend/src/lib/zod-schema-generator.test.ts` (new)
- Test: `apps/backend/src/utils/__tests__/zod-schema-generator.test.ts` (new)

**Interfaces:**
- Consumes: `FieldValidation.maxFileSize` (existing), `.minFiles`/`.maxFiles` (Task 2).
- Produces: `FileFieldDefinition.validationComponent` (was `undefined`).

- [ ] **Step 1: Add the validation component**

In `apps/frontend/src/components/form-fields/definitions/FileFieldDefinition.tsx`, find:

```tsx
  validationComponent: undefined
};
```

Replace with:

```tsx
  validationComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    const multiple = !!field.properties?.multiple;
    const maxSizeMb = field.validation?.maxFileSize ? field.validation.maxFileSize / (1024 * 1024) : '';

    return (
      <div className="space-y-4">
        <div className="space-y-2">
          <Label>{t('max_file_size_mb') || 'Max File Size (MB)'}</Label>
          <Input
            type="number"
            min={0}
            step="any"
            value={maxSizeMb}
            onChange={(e) => {
              const mb = e.target.value ? parseFloat(e.target.value) : undefined;
              onUpdate({
                validation: {
                  ...field.validation,
                  maxFileSize: mb ? Math.round(mb * 1024 * 1024) : undefined
                }
              });
            }}
            placeholder={t('unlimited') || 'Unlimited'}
          />
        </div>

        {multiple && (
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>{t('min_files') || 'Min Files'}</Label>
              <Input
                type="number"
                min={0}
                value={field.validation?.minFiles || ''}
                onChange={(e) => onUpdate({
                  validation: { ...field.validation, minFiles: e.target.value ? parseInt(e.target.value) : undefined }
                })}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('max_files') || 'Max Files'}</Label>
              <Input
                type="number"
                min={0}
                value={field.validation?.maxFiles || ''}
                onChange={(e) => onUpdate({
                  validation: { ...field.validation, maxFiles: e.target.value ? parseInt(e.target.value) : undefined }
                })}
              />
            </div>
          </div>
        )}
      </div>
    );
  }
};
```

- [ ] **Step 2: Write the failing frontend generator tests**

Create `apps/frontend/src/lib/zod-schema-generator.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { generateZodSchema } from './zod-schema-generator';
import { FormSchema } from '@/types/form-builder';

function schemaWithField(field: any): FormSchema {
  return {
    id: 'f', name: 'f', version: '1', variables: [], workflows: [], settings: {} as any,
    createdAt: '', updatedAt: '',
    pages: [{
      id: 'p', name: 'p', title: 'p', order: 0,
      sections: [{
        id: 's', name: 's', title: 's', order: 0, layout: 'single',
        columns: [{ id: 'c', order: 0, fields: [field] }],
      }],
    }],
  } as unknown as FormSchema;
}

function makeFile(name: string, sizeBytes: number): File {
  const file = new File([new Uint8Array(sizeBytes)], name);
  return file;
}

describe('generateZodSchema - file fields', () => {
  it('rejects a file over maxFileSize', () => {
    const schema = schemaWithField({
      id: 'upload', name: 'upload', label: 'Upload', type: 'file', required: false, order: 0,
      properties: { multiple: false }, validation: { maxFileSize: 1024 },
    });
    const zodSchema = generateZodSchema(schema);
    const result = zodSchema.safeParse({ upload: makeFile('big.txt', 2048) });
    expect(result.success).toBe(false);
  });

  it('accepts a file under maxFileSize', () => {
    const schema = schemaWithField({
      id: 'upload', name: 'upload', label: 'Upload', type: 'file', required: false, order: 0,
      properties: { multiple: false }, validation: { maxFileSize: 1024 },
    });
    const zodSchema = generateZodSchema(schema);
    const result = zodSchema.safeParse({ upload: makeFile('small.txt', 512) });
    expect(result.success).toBe(true);
  });

  it('enforces minFiles/maxFiles on a multi-file field', () => {
    const schema = schemaWithField({
      id: 'uploads', name: 'uploads', label: 'Uploads', type: 'file', required: false, order: 0,
      properties: { multiple: true }, validation: { minFiles: 2, maxFiles: 3 },
    });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ uploads: [makeFile('a.txt', 10)] }).success).toBe(false);
    expect(zodSchema.safeParse({ uploads: [makeFile('a.txt', 10), makeFile('b.txt', 10)] }).success).toBe(true);
    expect(zodSchema.safeParse({
      uploads: [makeFile('a.txt', 10), makeFile('b.txt', 10), makeFile('c.txt', 10), makeFile('d.txt', 10)]
    }).success).toBe(false);
  });

  it('rejects an empty value when required', () => {
    const schema = schemaWithField({
      id: 'upload', name: 'upload', label: 'Upload', type: 'file', required: true, order: 0,
      properties: {}, validation: {},
    });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ upload: undefined }).success).toBe(false);
    expect(zodSchema.safeParse({ upload: makeFile('a.txt', 10) }).success).toBe(true);
  });
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `cd apps/frontend && npx vitest run src/lib/zod-schema-generator.test.ts`
Expected: FAIL (size/count/required checks not yet enforced — `maxFileSize` case currently
`z.any()` with no refinement, so the "rejects a file over maxFileSize" and "enforces
minFiles/maxFiles" and "rejects an empty value when required" assertions fail)

- [ ] **Step 4: Update the frontend generator**

In `apps/frontend/src/lib/zod-schema-generator.ts`, add this helper above `generateZodSchema`
(after the existing imports):

```ts
function filesFromValue(value: any): File[] {
  if (!value) return [];
  if (value instanceof FileList) return Array.from(value);
  if (Array.isArray(value)) return value;
  return [value];
}
```

Find:

```ts
      case 'file':
        fieldSchema = z.any(); // File handling is usually custom
        break;
```

Replace with:

```ts
      case 'file': {
        fieldSchema = z.any();
        if (field.validation?.minFiles) {
          const minFiles = field.validation.minFiles;
          fieldSchema = (fieldSchema as z.ZodTypeAny).refine(
            (val) => filesFromValue(val).length >= minFiles,
            { message: field.validation?.message || `At least ${minFiles} file(s) required` }
          );
        }
        if (field.validation?.maxFiles) {
          const maxFiles = field.validation.maxFiles;
          fieldSchema = (fieldSchema as z.ZodTypeAny).refine(
            (val) => filesFromValue(val).length <= maxFiles,
            { message: field.validation?.message || `At most ${maxFiles} file(s) allowed` }
          );
        }
        if (field.validation?.maxFileSize) {
          const maxFileSize = field.validation.maxFileSize;
          fieldSchema = (fieldSchema as z.ZodTypeAny).refine(
            (val) => filesFromValue(val).every((f) => f.size <= maxFileSize),
            { message: field.validation?.message || `Each file must be under ${Math.round(maxFileSize / (1024 * 1024))}MB` }
          );
        }
        break;
      }
```

Find the "Handle Required" block:

```ts
    if (field.required) {
       const requiredMessage = field.validation?.message || 'This field is required';
       
       if (['text', 'textarea', 'rich_text', 'email', 'phone', 'password', 'url', 'hidden', 'signature', 'select', 'radio'].includes(field.type)) {
           fieldSchema = (fieldSchema as z.ZodString).min(1, { message: requiredMessage });
       } else if (field.type === 'multiselect') {
           fieldSchema = (fieldSchema as z.ZodArray<any>).min(1, { message: requiredMessage });
       } else if (field.type === 'checkbox' || field.type === 'switch') {
           fieldSchema = z.boolean().refine(val => val === true, { message: requiredMessage });
       }
    } else {
```

Replace with:

```ts
    if (field.required) {
       const requiredMessage = field.validation?.message || 'This field is required';
       
       if (['text', 'textarea', 'rich_text', 'email', 'phone', 'password', 'url', 'hidden', 'signature', 'select', 'radio'].includes(field.type)) {
           fieldSchema = (fieldSchema as z.ZodString).min(1, { message: requiredMessage });
       } else if (field.type === 'multiselect') {
           fieldSchema = (fieldSchema as z.ZodArray<any>).min(1, { message: requiredMessage });
       } else if (field.type === 'checkbox' || field.type === 'switch') {
           fieldSchema = z.boolean().refine(val => val === true, { message: requiredMessage });
       } else if (field.type === 'file') {
           fieldSchema = (fieldSchema as z.ZodTypeAny).refine(
             (val) => filesFromValue(val).length > 0,
             { message: requiredMessage }
           );
       }
    } else {
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `cd apps/frontend && npx vitest run src/lib/zod-schema-generator.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 6: Write the failing backend test**

Create `apps/backend/src/utils/__tests__/zod-schema-generator.test.ts`:

```ts
import { generateZodSchema } from '../zod-schema-generator';

function schemaWithField(field: any) {
  return {
    pages: [{
      sections: [{
        columns: [{ fields: [field] }],
      }],
    }],
  };
}

describe('generateZodSchema - file fields (backend)', () => {
  it('rejects a missing value when required', () => {
    const schema = schemaWithField({ id: 'upload', type: 'file', required: true, validation: {} });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ upload: undefined }).success).toBe(false);
    expect(zodSchema.safeParse({ upload: '' }).success).toBe(false);
    expect(zodSchema.safeParse({ upload: [] }).success).toBe(false);
  });

  it('accepts any non-empty placeholder value when required', () => {
    const schema = schemaWithField({ id: 'upload', type: 'file', required: true, validation: {} });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ upload: { url: 'https://example.com/a.pdf' } }).success).toBe(true);
  });

  it('does not enforce anything when not required', () => {
    const schema = schemaWithField({ id: 'upload', type: 'file', required: false, validation: {} });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ upload: undefined }).success).toBe(true);
  });
});
```

- [ ] **Step 7: Run the backend test to verify it fails**

Run: `cd apps/backend && npx jest src/utils/__tests__/zod-schema-generator.test.ts`
Expected: FAIL (`file` required today is a no-op — the first test's `undefined`/`''`/`[]` cases
currently all pass validation)

- [ ] **Step 8: Update the backend generator**

In `apps/backend/src/utils/zod-schema-generator.ts`, find:

```ts
      case 'file':
        fieldSchema = z.any(); // File handling is usually custom
        break;
```

Replace with:

```ts
      case 'file':
        // File binary data isn't part of the JSON submission payload today (a separate,
        // pre-existing gap in the upload pipeline) — only presence can be meaningfully checked
        // server-side. Size/type/count are enforced client-side in
        // apps/frontend/src/lib/zod-schema-generator.ts, where real File objects are available.
        fieldSchema = z.any();
        break;
```

Find the "Handle Required" block:

```ts
    if (field.required) {
       const requiredMessage = field.validation?.message || 'This field is required';
       
       if (['text', 'textarea', 'rich_text', 'email', 'phone', 'password', 'url', 'hidden', 'signature', 'select', 'radio'].includes(field.type)) {
           fieldSchema = (fieldSchema as z.ZodString).min(1, { message: requiredMessage });
       } else if (field.type === 'multiselect') {
           fieldSchema = (fieldSchema as z.ZodArray<any>).min(1, { message: requiredMessage });
       } else if (field.type === 'checkbox' || field.type === 'switch') {
           fieldSchema = z.boolean().refine(val => val === true, { message: requiredMessage });
       }
    } else {
```

Replace with:

```ts
    if (field.required) {
       const requiredMessage = field.validation?.message || 'This field is required';
       
       if (['text', 'textarea', 'rich_text', 'email', 'phone', 'password', 'url', 'hidden', 'signature', 'select', 'radio'].includes(field.type)) {
           fieldSchema = (fieldSchema as z.ZodString).min(1, { message: requiredMessage });
       } else if (field.type === 'multiselect') {
           fieldSchema = (fieldSchema as z.ZodArray<any>).min(1, { message: requiredMessage });
       } else if (field.type === 'checkbox' || field.type === 'switch') {
           fieldSchema = z.boolean().refine(val => val === true, { message: requiredMessage });
       } else if (field.type === 'file') {
           fieldSchema = fieldSchema.refine((val: any) => {
             if (val === undefined || val === null || val === '') return false;
             if (Array.isArray(val)) return val.length > 0;
             return true;
           }, { message: requiredMessage });
       }
    } else {
```

- [ ] **Step 9: Run the backend test to verify it passes**

Run: `cd apps/backend && npx jest src/utils/__tests__/zod-schema-generator.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 10: Commit**

```bash
git add apps/frontend/src/components/form-fields/definitions/FileFieldDefinition.tsx \
        apps/frontend/src/lib/zod-schema-generator.ts \
        apps/frontend/src/lib/zod-schema-generator.test.ts \
        apps/backend/src/utils/zod-schema-generator.ts \
        apps/backend/src/utils/__tests__/zod-schema-generator.test.ts
git commit -m "feat: add file upload validation (max size, min/max files) with enforcement"
```

---

## Task 7: Fix checkbox-group vs. switch conflation; wire maxSelection

**Files:**
- Modify: `apps/frontend/src/lib/zod-schema-generator.ts`
- Modify: `apps/backend/src/utils/zod-schema-generator.ts`
- Modify (tests from Task 6, extended): `apps/frontend/src/lib/zod-schema-generator.test.ts`, `apps/backend/src/utils/__tests__/zod-schema-generator.test.ts`

**Context (found during Task 6's investigation, not in the original spec):** Both generators
currently handle `case 'checkbox': case 'switch': fieldSchema = z.boolean();` — but the Checkbox
field type is a **checkbox group** (`CheckboxFieldDefinition` renders `ChoiceField` with
`allowMultiple: true`, producing an array of selected option values, exactly like `multiselect` —
confirmed in `apps/frontend/src/components/form-fields/inputs/ChoiceField.tsx:81`,
`checkboxValue = Array.isArray(value) ? value : ...`). Validating it as `z.boolean()` means a
checkbox-group's real array value fails Zod's type check. Additionally, the checkbox group's
existing `maxSelection` control (`CheckboxFieldDefinition.tsx`, already shipped) and the
multiselect field's `maxSelection` control (`SelectFieldDefinition.tsx`) both write to
`validation.maxSelection` — but neither generator reads that field name (multiselect reads
`validation.max`, checkbox reads nothing since it's typed as boolean). Both controls are
currently inert. This task fixes both generators to type checkbox correctly and to read
`maxSelection`.

**Interfaces:**
- Consumes: `FieldValidation.maxSelection` (existing, previously unwired).

- [ ] **Step 1: Extend the frontend generator test file (write failing tests)**

Append to `apps/frontend/src/lib/zod-schema-generator.test.ts`:

```ts
describe('generateZodSchema - checkbox group vs switch', () => {
  it('validates a checkbox group as an array, not a boolean', () => {
    const schema = schemaWithField({
      id: 'interests', name: 'interests', label: 'Interests', type: 'checkbox', required: false, order: 0,
      properties: { options: [{ label: 'A', value: 'a' }, { label: 'B', value: 'b' }] }, validation: {},
    });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ interests: ['a'] }).success).toBe(true);
  });

  it('enforces maxSelection on a checkbox group', () => {
    const schema = schemaWithField({
      id: 'interests', name: 'interests', label: 'Interests', type: 'checkbox', required: false, order: 0,
      properties: {}, validation: { maxSelection: 1 },
    });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ interests: ['a'] }).success).toBe(true);
    expect(zodSchema.safeParse({ interests: ['a', 'b'] }).success).toBe(false);
  });

  it('requires at least one selection when a checkbox group is required', () => {
    const schema = schemaWithField({
      id: 'interests', name: 'interests', label: 'Interests', type: 'checkbox', required: true, order: 0,
      properties: {}, validation: {},
    });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ interests: [] }).success).toBe(false);
    expect(zodSchema.safeParse({ interests: ['a'] }).success).toBe(true);
  });

  it('still validates a switch as a boolean', () => {
    const schema = schemaWithField({
      id: 'toggle', name: 'toggle', label: 'Toggle', type: 'switch', required: false, order: 0,
      properties: {}, validation: {},
    });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ toggle: true }).success).toBe(true);
    expect(zodSchema.safeParse({ toggle: ['not-a-bool'] }).success).toBe(false);
  });

  it('enforces maxSelection on multiselect', () => {
    const schema = schemaWithField({
      id: 'tags', name: 'tags', label: 'Tags', type: 'multiselect', required: false, order: 0,
      properties: {}, validation: { maxSelection: 2 },
    });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ tags: ['a', 'b'] }).success).toBe(true);
    expect(zodSchema.safeParse({ tags: ['a', 'b', 'c'] }).success).toBe(false);
  });
});
```

- [ ] **Step 2: Run to verify failure**

Run: `cd apps/frontend && npx vitest run src/lib/zod-schema-generator.test.ts`
Expected: FAIL on the new `describe('generateZodSchema - checkbox group vs switch', ...)` block

- [ ] **Step 3: Fix the frontend generator**

Find:

```ts
      case 'checkbox':
      case 'switch':
        fieldSchema = z.boolean();
        break;
```

Replace with:

```ts
      case 'switch':
        fieldSchema = z.boolean();
        break;

      case 'checkbox': {
        fieldSchema = z.array(z.string());
        if (field.validation?.maxSelection) {
          fieldSchema = (fieldSchema as z.ZodArray<any>).max(field.validation.maxSelection, field.validation?.message);
        }
        break;
      }
```

Find:

```ts
      case 'multiselect':
        fieldSchema = z.array(z.string());
        if (field.validation?.min) fieldSchema = (fieldSchema as z.ZodArray<any>).min(field.validation.min, field.validation?.message);
        if (field.validation?.max) fieldSchema = (fieldSchema as z.ZodArray<any>).max(field.validation.max, field.validation?.message);
        break;
```

Replace with:

```ts
      case 'multiselect': {
        fieldSchema = z.array(z.string());
        if (field.validation?.min) fieldSchema = (fieldSchema as z.ZodArray<any>).min(field.validation.min, field.validation?.message);
        const multiselectMax = field.validation?.maxSelection ?? field.validation?.max;
        if (multiselectMax) fieldSchema = (fieldSchema as z.ZodArray<any>).max(multiselectMax, field.validation?.message);
        break;
      }
```

Find the "Handle Required" block's checkbox/switch branch:

```ts
       } else if (field.type === 'checkbox' || field.type === 'switch') {
           fieldSchema = z.boolean().refine(val => val === true, { message: requiredMessage });
       } else if (field.type === 'file') {
```

Replace with:

```ts
       } else if (field.type === 'switch') {
           fieldSchema = z.boolean().refine(val => val === true, { message: requiredMessage });
       } else if (field.type === 'checkbox') {
           fieldSchema = (fieldSchema as z.ZodArray<any>).min(1, { message: requiredMessage });
       } else if (field.type === 'file') {
```

- [ ] **Step 4: Run to verify the frontend tests pass**

Run: `cd apps/frontend && npx vitest run src/lib/zod-schema-generator.test.ts`
Expected: PASS (13 tests total across the file)

- [ ] **Step 5: Apply the same fix to the backend generator, with a failing test first**

Append to `apps/backend/src/utils/__tests__/zod-schema-generator.test.ts`:

```ts
describe('generateZodSchema - checkbox group vs switch (backend)', () => {
  it('validates a checkbox group as an array and enforces maxSelection', () => {
    const schema = schemaWithField({ id: 'interests', type: 'checkbox', required: false, validation: { maxSelection: 1 } });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ interests: ['a'] }).success).toBe(true);
    expect(zodSchema.safeParse({ interests: ['a', 'b'] }).success).toBe(false);
  });

  it('still validates a switch as a boolean', () => {
    const schema = schemaWithField({ id: 'toggle', type: 'switch', required: false, validation: {} });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ toggle: true }).success).toBe(true);
    expect(zodSchema.safeParse({ toggle: ['nope'] }).success).toBe(false);
  });
});
```

Run: `cd apps/backend && npx jest src/utils/__tests__/zod-schema-generator.test.ts`
Expected: FAIL on the new block

Apply the identical three edits from Step 3 to `apps/backend/src/utils/zod-schema-generator.ts`
(same find/replace text — the two files are structurally identical at these locations).

Run: `cd apps/backend && npx jest src/utils/__tests__/zod-schema-generator.test.ts`
Expected: PASS (5 tests total across the file)

- [ ] **Step 6: Commit**

```bash
git add apps/frontend/src/lib/zod-schema-generator.ts \
        apps/frontend/src/lib/zod-schema-generator.test.ts \
        apps/backend/src/utils/zod-schema-generator.ts \
        apps/backend/src/utils/__tests__/zod-schema-generator.test.ts
git commit -m "fix: validate checkbox groups as arrays (not booleans) and wire maxSelection enforcement"
```

---

## Task 8: Address/Location per-subfield required validation

**Files:**
- Modify: `apps/frontend/src/components/form-fields/definitions/AddressFieldDefinition.tsx`
- Modify: `apps/frontend/src/lib/zod-schema-generator.ts`
- Modify: `apps/backend/src/utils/zod-schema-generator.ts`
- Modify (tests, extended): `apps/frontend/src/lib/zod-schema-generator.test.ts`, `apps/backend/src/utils/__tests__/zod-schema-generator.test.ts`

**Context:** Today, both generators hardcode `city`/`state`/`zip`/`country` (and `street`) as
always-required strings whenever the address object schema is built, regardless of the
`hideCity`/`hideState`/`hideZip`/`hideCountry` toggles already in `AddressConfiguration.tsx`. If an
author hides a subfield (e.g. "Country" on a US-only form) and marks the field required, the
hidden, un-fillable subfield is still required — submission can never succeed. This task makes
required subfields configurable and hidden-aware.

**Interfaces:**
- Consumes: `FieldValidation.requiredSubfields` (Task 2).
- Produces: `AddressFieldDefinition.validationComponent` (new).

- [ ] **Step 1: Add the validation component**

In `apps/frontend/src/components/form-fields/definitions/AddressFieldDefinition.tsx`, replace the
whole file:

```tsx
import React from 'react';
import { MapPin } from 'lucide-react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { AddressInput } from '../inputs/AddressInput';
import { AddressConfiguration } from '@/components/form-builder/properties/AddressConfiguration';
import { useI18n } from '@/lib/i18n-context';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';

const ADDRESS_SUBFIELD_DEFAULTS = ['city', 'state', 'zip', 'country'];

export const AddressFieldDefinition: FieldDefinition = {
  type: 'address',
  label: 'Address',
  category: 'basic',
  icon: MapPin,
  component: AddressInput,
  configComponent: AddressConfiguration,
  defaultProperties: {
    showMap: true,
    enableGeolocation: false,
    collectCoordinates: false,
    enableGoogleLookup: false
  },
  validationComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    const subfields = [
      { key: 'address2', label: t('address_line_2') || 'Address Line 2', hidden: !!field.properties?.hideAddress2 },
      { key: 'city', label: t('city') || 'City', hidden: !!field.properties?.hideCity },
      { key: 'state', label: t('state_province') || 'State/Province', hidden: !!field.properties?.hideState },
      { key: 'zip', label: t('zip_postal_code') || 'Zip/Postal Code', hidden: !!field.properties?.hideZip },
      { key: 'country', label: t('country') || 'Country', hidden: !!field.properties?.hideCountry },
    ];
    const requiredSubfields = field.validation?.requiredSubfields ?? ADDRESS_SUBFIELD_DEFAULTS;
    const visibleSubfields = subfields.filter(s => !s.hidden);

    const toggleSubfield = (key: string, checked: boolean) => {
      const next = checked
        ? [...requiredSubfields.filter(k => k !== key), key]
        : requiredSubfields.filter(k => k !== key);
      onUpdate({ validation: { ...field.validation, requiredSubfields: next } });
    };

    return (
      <div className="space-y-4">
        <p className="text-xs text-muted-foreground">
          {t('address_required_subfields_help') || 'Street Address is always required when this field is required. Choose which other visible fields must also be filled in.'}
        </p>
        {visibleSubfields.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t('address_all_subfields_hidden') || 'All optional address fields are currently hidden in the General tab.'}
          </p>
        ) : (
          visibleSubfields.map(({ key, label }) => (
            <div key={key} className="flex items-center justify-between">
              <Label>{label}</Label>
              <Switch
                checked={requiredSubfields.includes(key)}
                onCheckedChange={(checked) => toggleSubfield(key, checked)}
              />
            </div>
          ))
        )}
      </div>
    );
  }
};
```

- [ ] **Step 2: Write the failing generator tests**

Append to `apps/frontend/src/lib/zod-schema-generator.test.ts`:

```ts
describe('generateZodSchema - address subfield required', () => {
  it('does not require a hidden subfield even when the field is required', () => {
    const schema = schemaWithField({
      id: 'addr', name: 'addr', label: 'Address', type: 'address', required: true, order: 0,
      properties: { hideCountry: true }, validation: {},
    });
    const zodSchema = generateZodSchema(schema);
    const result = zodSchema.safeParse({ addr: { street: '1 Main St', city: 'Springfield', state: 'IL', zip: '62701' } });
    expect(result.success).toBe(true);
  });

  it('respects an explicit requiredSubfields list', () => {
    const schema = schemaWithField({
      id: 'addr', name: 'addr', label: 'Address', type: 'address', required: true, order: 0,
      properties: {}, validation: { requiredSubfields: ['city'] },
    });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ addr: { street: '1 Main St', city: 'Springfield' } }).success).toBe(true);
    expect(zodSchema.safeParse({ addr: { street: '1 Main St' } }).success).toBe(false);
  });

  it('always requires street when the field is required', () => {
    const schema = schemaWithField({
      id: 'addr', name: 'addr', label: 'Address', type: 'address', required: true, order: 0,
      properties: {}, validation: { requiredSubfields: [] },
    });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ addr: { street: '' } }).success).toBe(false);
    expect(zodSchema.safeParse({ addr: { street: '1 Main St' } }).success).toBe(true);
  });
});
```

- [ ] **Step 3: Run to verify failure**

Run: `cd apps/frontend && npx vitest run src/lib/zod-schema-generator.test.ts`
Expected: FAIL on the new `describe('generateZodSchema - address subfield required', ...)` block
(today `country` is always required, and `requiredSubfields` isn't read at all)

- [ ] **Step 4: Update the frontend generator**

Find:

```ts
      case 'address':
      case 'location':
        fieldSchema = z.object({
          street: z.string().min(1, 'Street is required'),
          city: z.string().min(1, 'City is required'),
          state: z.string().min(1, 'State is required'),
          zip: z.string().min(1, 'Zip/Postal code is required'),
          country: z.string().min(1, 'Country is required'),
        });
        break;
```

Replace with:

```ts
      case 'address':
      case 'location': {
        const hiddenSubfields: Record<string, boolean> = {
          address2: !!field.properties?.hideAddress2,
          city: !!field.properties?.hideCity,
          state: !!field.properties?.hideState,
          zip: !!field.properties?.hideZip,
          country: !!field.properties?.hideCountry,
        };
        const defaultRequiredSubfields = ['city', 'state', 'zip', 'country'];
        const requiredSubfields = new Set(
          (field.validation?.requiredSubfields ?? defaultRequiredSubfields).filter((key: string) => !hiddenSubfields[key])
        );
        const subfieldSchema = (key: string, requiredMessage: string) =>
          requiredSubfields.has(key) ? z.string().min(1, requiredMessage) : z.string().optional().or(z.literal(''));

        fieldSchema = z.object({
          street: z.string().min(1, 'Street is required'),
          address2: subfieldSchema('address2', 'Address Line 2 is required'),
          city: subfieldSchema('city', 'City is required'),
          state: subfieldSchema('state', 'State is required'),
          zip: subfieldSchema('zip', 'Zip/Postal code is required'),
          country: subfieldSchema('country', 'Country is required'),
        });
        break;
      }
```

- [ ] **Step 5: Run to verify the frontend tests pass**

Run: `cd apps/frontend && npx vitest run src/lib/zod-schema-generator.test.ts`
Expected: PASS (16 tests total across the file)

- [ ] **Step 6: Apply the same fix to the backend generator, with failing tests first**

Append to `apps/backend/src/utils/__tests__/zod-schema-generator.test.ts`:

```ts
describe('generateZodSchema - address subfield required (backend)', () => {
  it('does not require a hidden subfield', () => {
    const schema = schemaWithField({ id: 'addr', type: 'address', required: true, properties: { hideCountry: true }, validation: {} });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ addr: { street: '1 Main St', city: 'Springfield', state: 'IL', zip: '62701' } }).success).toBe(true);
  });

  it('respects an explicit requiredSubfields list', () => {
    const schema = schemaWithField({ id: 'addr', type: 'address', required: true, properties: {}, validation: { requiredSubfields: ['city'] } });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ addr: { street: '1 Main St' } }).success).toBe(false);
    expect(zodSchema.safeParse({ addr: { street: '1 Main St', city: 'Springfield' } }).success).toBe(true);
  });
});
```

Run: `cd apps/backend && npx jest src/utils/__tests__/zod-schema-generator.test.ts`
Expected: FAIL on the new block

Apply the identical Step 4 edit to `apps/backend/src/utils/zod-schema-generator.ts` (same
find/replace text).

Run: `cd apps/backend && npx jest src/utils/__tests__/zod-schema-generator.test.ts`
Expected: PASS (7 tests total across the file)

- [ ] **Step 7: Manual verification**

Run: `cd apps/frontend && npm run dev`

1. Add an Address field, hide "Country" in the General tab, mark it Required, go to the Validation
   tab — confirm "Country" no longer appears as a toggle (only visible subfields are listed).
2. Uncheck "City" as required — confirm the toggle state persists after switching tabs and back.

- [ ] **Step 8: Commit**

```bash
git add apps/frontend/src/components/form-fields/definitions/AddressFieldDefinition.tsx \
        apps/frontend/src/lib/zod-schema-generator.ts \
        apps/frontend/src/lib/zod-schema-generator.test.ts \
        apps/backend/src/utils/zod-schema-generator.ts \
        apps/backend/src/utils/__tests__/zod-schema-generator.test.ts
git commit -m "feat: make address/location subfield requiredness configurable and hidden-aware"
```

---

## Task 9: Data Grid min/max row count validation

**Files:**
- Modify: `apps/frontend/src/components/form-fields/definitions/DataGridFieldDefinition.tsx`
- Modify: `apps/frontend/src/lib/zod-schema-generator.ts`
- Modify: `apps/backend/src/utils/zod-schema-generator.ts`
- Modify (tests, extended): `apps/frontend/src/lib/zod-schema-generator.test.ts`, `apps/backend/src/utils/__tests__/zod-schema-generator.test.ts`

**Interfaces:**
- Consumes: `FieldValidation.minRows`/`.maxRows` (existing fields, previously unwired to any UI or
  enforcement — `datagrid` currently falls through to the generic `default: fieldSchema = z.any();`
  branch in both generators).
- Produces: `DataGridFieldDefinition.validationComponent` (new).

- [ ] **Step 1: Add the validation component**

In `apps/frontend/src/components/form-fields/definitions/DataGridFieldDefinition.tsx`, replace the
whole file:

```tsx
import React from 'react';
import { FieldDefinition } from '@/lib/field-registry-system';
import { DataGrid } from '@/components/form-builder/fields/DataGrid';
import { DataGridConfiguration } from '@/components/form-builder/properties/DataGridConfiguration';
import { Table } from 'lucide-react';
import { useI18n } from '@/lib/i18n-context';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';

export const DataGridFieldDefinition: FieldDefinition = {
  type: 'datagrid',
  label: 'Data Grid',
  category: 'advanced',
  icon: Table,
  component: DataGrid,
  defaultProperties: {
    columns: [
      { id: 'col1', label: 'Column 1', key: 'col1', type: 'text', width: '150px' },
      { id: 'col2', label: 'Column 2', key: 'col2', type: 'text', width: '150px' }
    ],
    allowAddRows: false,
    readOnly: true,
    selectionMode: 'multiple',
    enableRowSelection: true,
    showSearch: true,
    showExport: true,
    showViewOptions: true
  },
  configComponent: DataGridConfiguration as any,
  validationComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    return (
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>{t('min_rows') || 'Min Rows'}</Label>
          <Input
            type="number"
            min={0}
            value={field.validation?.minRows || ''}
            onChange={(e) => onUpdate({
              validation: { ...field.validation, minRows: e.target.value ? parseInt(e.target.value) : undefined }
            })}
            placeholder={t('no_minimum') || 'No minimum'}
          />
        </div>
        <div className="space-y-2">
          <Label>{t('max_rows') || 'Max Rows'}</Label>
          <Input
            type="number"
            min={0}
            value={field.validation?.maxRows || ''}
            onChange={(e) => onUpdate({
              validation: { ...field.validation, maxRows: e.target.value ? parseInt(e.target.value) : undefined }
            })}
            placeholder={t('unlimited') || 'Unlimited'}
          />
        </div>
      </div>
    );
  }
};
```

- [ ] **Step 2: Write the failing generator tests**

Append to `apps/frontend/src/lib/zod-schema-generator.test.ts`:

```ts
describe('generateZodSchema - data grid row count', () => {
  it('enforces minRows and maxRows', () => {
    const schema = schemaWithField({
      id: 'grid', name: 'grid', label: 'Grid', type: 'datagrid', required: false, order: 0,
      properties: {}, validation: { minRows: 1, maxRows: 2 },
    });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ grid: [] }).success).toBe(false);
    expect(zodSchema.safeParse({ grid: [{}] }).success).toBe(true);
    expect(zodSchema.safeParse({ grid: [{}, {}, {}] }).success).toBe(false);
  });
});
```

- [ ] **Step 3: Run to verify failure**

Run: `cd apps/frontend && npx vitest run src/lib/zod-schema-generator.test.ts`
Expected: FAIL (`datagrid` isn't a distinct case yet, falls through to `z.any()` with no length
checks)

- [ ] **Step 4: Add the `datagrid` case to the frontend generator**

Find:

```ts
      case 'file': {
```

Insert immediately before it:

```ts
      case 'datagrid': {
        fieldSchema = z.array(z.any());
        if (field.validation?.minRows) {
          fieldSchema = (fieldSchema as z.ZodArray<any>).min(field.validation.minRows, field.validation?.message || `At least ${field.validation.minRows} row(s) required`);
        }
        if (field.validation?.maxRows) {
          fieldSchema = (fieldSchema as z.ZodArray<any>).max(field.validation.maxRows, field.validation?.message || `At most ${field.validation.maxRows} row(s) allowed`);
        }
        break;
      }

      case 'file': {
```

- [ ] **Step 5: Run to verify the frontend tests pass**

Run: `cd apps/frontend && npx vitest run src/lib/zod-schema-generator.test.ts`
Expected: PASS (17 tests total across the file)

- [ ] **Step 6: Apply the same fix to the backend generator, with a failing test first**

Append to `apps/backend/src/utils/__tests__/zod-schema-generator.test.ts`:

```ts
describe('generateZodSchema - data grid row count (backend)', () => {
  it('enforces minRows and maxRows', () => {
    const schema = schemaWithField({ id: 'grid', type: 'datagrid', required: false, validation: { minRows: 1, maxRows: 2 } });
    const zodSchema = generateZodSchema(schema);
    expect(zodSchema.safeParse({ grid: [] }).success).toBe(false);
    expect(zodSchema.safeParse({ grid: [{}] }).success).toBe(true);
    expect(zodSchema.safeParse({ grid: [{}, {}, {}] }).success).toBe(false);
  });
});
```

Run: `cd apps/backend && npx jest src/utils/__tests__/zod-schema-generator.test.ts`
Expected: FAIL

In `apps/backend/src/utils/zod-schema-generator.ts`, find:

```ts
      case 'file':
        fieldSchema = z.any(); // File binary data isn't part of the JSON submission payload today (a separate,
```

(Note: this is the updated comment from Task 6, Step 8 — find the `case 'file':` line itself, whatever precedes it.) Insert immediately before the `case 'file':` line:

```ts
      case 'datagrid': {
        fieldSchema = z.array(z.any());
        if (field.validation?.minRows) {
          fieldSchema = (fieldSchema as z.ZodArray<any>).min(field.validation.minRows, field.validation?.message || `At least ${field.validation.minRows} row(s) required`);
        }
        if (field.validation?.maxRows) {
          fieldSchema = (fieldSchema as z.ZodArray<any>).max(field.validation.maxRows, field.validation?.message || `At most ${field.validation.maxRows} row(s) allowed`);
        }
        break;
      }

```

Run: `cd apps/backend && npx jest src/utils/__tests__/zod-schema-generator.test.ts`
Expected: PASS (8 tests total across the file)

- [ ] **Step 7: Commit**

```bash
git add apps/frontend/src/components/form-fields/definitions/DataGridFieldDefinition.tsx \
        apps/frontend/src/lib/zod-schema-generator.ts \
        apps/frontend/src/lib/zod-schema-generator.test.ts \
        apps/backend/src/utils/zod-schema-generator.ts \
        apps/backend/src/utils/__tests__/zod-schema-generator.test.ts
git commit -m "feat: add data grid min/max row count validation with enforcement"
```

---

## Task 10: Rating minimum-rating validation

**Files:**
- Modify: `apps/frontend/src/components/form-fields/definitions/RatingFieldDefinition.tsx`

**Interfaces:**
- Consumes: `FieldValidation.min` (existing — already enforced generically for `rating` in both
  generators via the shared `case 'number': case 'rating': ... if (field.validation?.min !==
  undefined) ...` branch, confirmed in both `zod-schema-generator.ts` files). No generator changes
  needed for this task — purely a missing UI control for an already-working enforcement path.

- [ ] **Step 1: Add the validation component**

In `apps/frontend/src/components/form-fields/definitions/RatingFieldDefinition.tsx`, find:

```tsx
export const RatingFieldDefinition: FieldDefinition = {
  type: 'rating',
  label: 'Rating',
  category: 'advanced',
  icon: Star,
  component: RatingField,
  defaultProperties: {
    maxRating: 5
  },
  configComponent: ({ field, onUpdate }) => {
```

Leave `configComponent` as-is, and find the closing of the object (currently ends right after
`configComponent`'s closing `}`):

```tsx
  }
};
```

Replace that final closing with:

```tsx
  },
  validationComponent: ({ field, onUpdate }) => {
    const { t } = useI18n();
    const maxRating = field.properties?.maxRating || 5;
    return (
      <div className="space-y-2">
        <Label>{t('min_rating') || 'Minimum Rating'}</Label>
        <Input
          type="number"
          min={0}
          max={maxRating}
          value={field.validation?.min ?? ''}
          onChange={(e) => onUpdate({
            validation: { ...field.validation, min: e.target.value ? parseInt(e.target.value) : undefined }
          })}
          placeholder={t('no_minimum') || 'No minimum'}
        />
        <p className="text-xs text-muted-foreground">
          {(t('min_rating_help') || `Require at least this many stars (out of ${maxRating}) to submit.`)}
        </p>
      </div>
    );
  }
};
```

(This whole file's imports already include `useI18n`, `Input`, `Label` from the existing
`configComponent` — no new imports needed.)

- [ ] **Step 2: Manual verification**

Run: `cd apps/frontend && npm run dev`

1. Add a Rating field, open the Validation tab — confirm "Minimum Rating" appears under
   "Field-specific validation".
2. Set it to 3, publish/preview the form, submit with a 1-star rating — confirm the required-min
   validation error surfaces (via the existing `min`/`max` enforcement in the RHF resolver).

- [ ] **Step 3: Commit**

```bash
git add apps/frontend/src/components/form-fields/definitions/RatingFieldDefinition.tsx
git commit -m "feat: add minimum rating validation control"
```

---

## Task 11: Full verification pass

**Files:** none (verification only)

- [ ] **Step 1: Run the full frontend unit test suite**

Run: `cd apps/frontend && npx vitest run`
Expected: PASS (all suites, including the new `field-order.test.ts` and
`zod-schema-generator.test.ts`)

- [ ] **Step 2: Run the full backend unit test suite**

Run: `cd apps/backend && npx jest`
Expected: PASS (all suites, including the new `zod-schema-generator.test.ts`)

- [ ] **Step 3: Type-check both apps**

Run: `cd apps/frontend && npx tsc --noEmit -p tsconfig.json && cd ../backend && npx tsc --noEmit`
Expected: no new errors introduced by this plan

- [ ] **Step 4: Run the existing form-builder E2E spec**

Run: `cd apps/e2e && npx playwright test form-builder.spec.ts`
Expected: PASS (confirms the Task 3/4/5 Properties Panel restructuring didn't break the existing
build-a-form-and-add-elements flow)

- [ ] **Step 5: Manual end-to-end smoke test**

Run: `cd apps/frontend && npm run dev` (and the backend, per its own README, if the E2E test above
didn't already leave it running)

1. Build a form with: a Text field, a File upload field (multiple enabled), a Switch ("Accept
   terms"), a Checkbox group, an Address field, a Data Grid, a Rating field, and a Divider.
2. Confirm the Divider has no Validation tab; every other field does.
3. Set validation on each: File max size + min/max files; Switch required; Checkbox group max
   selection 2; Address require City only (hide Country); Data Grid min 1 row; Rating min 3 stars.
4. Add a visibility condition on the last field referencing an earlier field — confirm the picker
   only offers earlier fields, grouped by section.
5. Publish/preview the form and submit it violating each rule one at a time — confirm each
   produces a validation error and blocks submission; confirm a valid submission succeeds.

- [ ] **Step 6: Report results**

Summarize pass/fail for each step above. If anything fails, stop and fix before considering this
plan complete — do not mark the feature done on the basis of type-checking or unit tests alone,
per this repo's verification norms.

---

## Self-Review Notes

**Spec coverage:**
- Section A ("prior fields only") → Tasks 1, 3, 4.
- Section B (validation coverage per type) → Tasks 6 (File), 7 (Checkbox — bonus bug fix bundled in
  since it shares the switch case block), 8 (Address), 9 (Data Grid), 10 (Rating). Switch is
  covered via a copy-only change in Task 5 rather than a new schema field/component — see Task 5's
  Interfaces note for why (the existing `required` flag already enforces "must be true" for
  switches in both Zod generators; the gap was explanatory copy, not enforcement).
- Section C (simplified UX) → Task 5 (collapsed Advanced section) and Task 4 (grouped field
  picker).
- Section D (backend/runtime enforcement) → folded into Tasks 6-9 directly (test-first against
  both generators) rather than a separate task, since each validation control's enforcement is
  most reviewable alongside the UI control that sets it.
- Out-of-scope items from the spec (`image`/`ink`/`group`/`numeric` field types, field-to-field
  compare rules, persisting Advanced's collapse state) are untouched, as agreed.

**Deviations from the spec, found during implementation-level investigation (flagging per plan
convention — not re-litigated with the user, since the underlying goals are still met):**
- `apps/frontend/src/lib/validation.ts` is not modified (spec's Section D mentioned
  "condition-utils.ts / form-kernel.ts" as the frontend runtime — investigation found the actual
  live-form validator is `apps/frontend/src/lib/zod-schema-generator.ts`, feeding
  `FormRendererRHF.tsx`'s `zodResolver`; `validation.ts`'s `FormValidationService` is unused dead
  code for this path).
- Switch gets no new `mustBeTrue` field — reusing `required` (see above) is simpler and avoids a
  redundant schema field.
- Checkbox-group's boolean/array type mismatch (Task 7) wasn't in the original spec — found while
  implementing Task 6 (both types share one `case` block) and fixed because leaving it would mean
  building new switch-specific handling on top of already-broken shared code.
- File-field backend enforcement is presence-only, not size/type/count — the JSON submission
  payload doesn't carry real file bytes today (a separate, pre-existing gap), so size/count checks
  are frontend-only where real `File` objects exist.

**Placeholder scan:** none found — every step has complete, runnable code or an exact manual
verification checklist.

**Type consistency:** `getFieldsBefore(schema, elementType, elementId)` signature is used
identically in Task 1 (definition), Task 3 (PropertiesPanel call site), and matches
`SelectedElement['type']` from `form-builder.ts`. `OrderedField` fields (`pageName`, `sectionName`)
match between Task 1's export and Task 4's `ConditionBuilder` consumption.

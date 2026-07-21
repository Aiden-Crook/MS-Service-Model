# Field Validation, Conditional Logic & Simplified Authoring — Design

## Context

`admin/forms/builder`'s Properties Panel has two related authoring surfaces per field:

- **Logic tab** — `ConditionBuilder` lets an author build show/hide/enable/require conditions
  that reference other fields' values.
- **Validation tab** (`FieldValidationTab` in `PropertiesPanel.tsx`) — required flag, and a
  per-field-type `validationComponent` (registered in `field-registry-system.ts`) plus a generic
  rule builder and raw JS validation script.

Two gaps and one UX problem, found by reading the current implementation:

1. **Conditions aren't ordering-aware.** `PropertiesPanel.getAllFields()` returns every field in
   the form except the one being edited, with no restriction on position. An author can build a
   condition that references a field appearing later in the form (or even not yet filled in),
   which is confusing and can reference a value that doesn't exist yet at evaluation time.

2. **Validation UI coverage is inconsistent across field types.** Only text-family
   (text/textarea/email/phone/url/password), number, date, select-family (select/multiselect),
   checkbox, and slider-family (slider/range) have a dedicated `validationComponent`. File upload
   explicitly has `validationComponent: undefined` (disabled). Switch, Address/Location, Data
   Grid, and Rating have no type-specific validation at all. Divider, Spacer, Label, Button,
   Group, Section, Disclosure, and Summary — none of which collect data — still show a full
   Validation tab because tab visibility is keyed on the *selected element type* (`'field'`)
   rather than the field's actual `type`.

   `image`, `ink`, `group`, and `numeric` exist in the `FieldType` union but are not registered in
   `field-registry-system.ts`, so they cannot currently be added from the sidebar. They are
   unreachable in the builder today and are out of scope for this work.

3. **The validation UI is not simplified for non-technical authors.** Every field currently shows
   a generic "Advanced Validation Rules" rule builder (compare/field_length/regex/email/url with
   operators) and a raw JavaScript validation-script textarea, regardless of whether the field
   type needs them, with no visual distinction from the simpler, more common controls.

Backend enforcement (`apps/backend/src/utils/zod-schema-generator.ts`,
`form-validation.service.ts`) and frontend runtime validation (`condition-utils.ts`,
`form-kernel.ts`) turn `field.validation` into actual submit-time checks — new validation options
added to the authoring UI must also be enforced there, or they're purely cosmetic.

## Goals

- Restrict condition/logic field-pickers to fields that come **before** the current element in
  document order, so authors can't reference a field whose value isn't available yet.
- Give every data-collecting field type a validation editor appropriate to that type; hide the
  Validation tab entirely for layout-only/non-data types.
- Simplify the default validation UI: common, plain-language controls up front; the generic rule
  builder, regex box, and JS script collapsed behind an "Advanced" section.
- Enforce all of the above server-side (Zod schema generation) and in the live-form runtime, not
  just in the builder UI.

## A. Field ordering & "prior fields only" restriction

### Ordering utility

New module `apps/frontend/src/lib/field-order.ts`:

```ts
export function getOrderedFields(schema: FormSchema): FormField[]
export function getFieldsBefore(schema: FormSchema, fieldId: string): FormField[]
export function getElementCutoffIndex(schema: FormSchema, elementType, elementId): number
```

`getOrderedFields` flattens the whole schema into one document-order list:

1. Pages sorted by `page.order`.
2. Within a page, sections sorted by `section.order`.
3. Within a section, columns grouped into visual rows by `rowId` (columns sharing a `rowId` are
   one row; columns without one are each their own row), rows ordered by the minimum
   `column.order` in the row, and columns within a row ordered left-to-right by `column.order`
   (this mirrors the grouping `FormStyler.tsx` already does for rendering, reused rather than
   reimplemented).
4. Within a column, fields sorted by `field.order`.

`getFieldsBefore(schema, fieldId)` returns every field whose position in that flattened list is
strictly before the target field. Page/Section/Column-level conditions (which aren't tied to a
single field) use the position of their first descendant field as their cutoff, via
`getElementCutoffIndex`.

### Call sites updated

- `PropertiesPanel.getAllFields()` → replaced by `getFieldsBefore(state.schema, selectedElement.id)`
  wherever the field picker is for *this field's own* conditions/validation-message variables.
  (The existing full-form field list stays available for context that isn't order-sensitive,
  e.g. duplicate-name checks — nothing else changes there.)
- `ConditionBuilder`'s `fields` prop, wherever used for a field/section/column/page's own
  conditions in the Logic tab.
- Field-reference options inside validation rule values and error-message variable pickers
  (`FieldValidationTab`'s `variableObjects`).

### Legacy forward-references

Existing conditions/rules that reference a field appearing *after* the current one (saved before
this change, or from data migrated in) are **not** auto-stripped. They remain in the schema
as-is. The builder UI detects a rule/condition whose referenced field ID falls outside the
allowed prior-fields set and renders it with a visible warning (e.g. an amber "references a later
field — may not evaluate as expected" badge) instead of silently hiding or deleting it. The
referenced field remains selected/visible in that one instance so the author can see what it
currently points to, even though it's no longer offered as a new choice.

### Grouped field picker

`ConditionBuilder`'s field `<Select>` groups the (already-filtered) options under labeled
`SelectGroup`s by page name, then section name, matching the existing "Form Fields" /
"Workflow Variables" grouping pattern already in the component — just with finer page/section
sub-grouping added under "Form Fields" so a long filtered list stays scannable.

## B. Validation coverage per field type

New `validationComponent`s (following the existing pattern in
`apps/frontend/src/components/form-fields/definitions/*.tsx`):

| Field type | New validation controls | Notes |
|---|---|---|
| File / Image upload (`FileFieldDefinition`) | Max file size (MB), min/max number of files | Currently `validationComponent: undefined` |
| Switch (`SwitchFieldDefinition`) | "Must be turned on to submit" toggle | For terms-acceptance style fields |
| Address / Location (`AddressFieldDefinition`) | Per-subfield required toggle (address 2, city, state, zip) | Mirrors the existing per-subfield `hide*` toggles already in the General tab |
| Data Grid (`DataGridFieldDefinition`) | Min/max row count | `FieldValidation.minRows`/`maxRows` already exist on the type, just unwired to any UI |
| Rating (`RatingFieldDefinition`) | Minimum rating required | |

Radio, Signature, Lookup, and Data Source fields get no new dedicated component — the existing
generic "Required" toggle already covers their realistic validation need.

### Hiding validation for non-data types

`PropertiesPanel.getVisibleTabs()` currently returns `'validation'` for every `selectedElement.type
=== 'field'`. Change this to also check the field's own `type`, excluding: `divider`, `spacer`,
`label`, `button`, `group`, `section`, `disclosure`, `summary`. These render no user-editable
value and gain nothing from a Validation tab.

## C. Simplified authoring UX

No schema changes — UI-only.

- **Default (always visible):** Required + its custom message, and whatever type-specific
  controls apply from section B (or the existing ones for text/number/date/select/checkbox/slider).
- **Collapsed "Advanced" section** (collapsed by default): the existing generic "Advanced
  Validation Rules" rule builder (compare/field_length/regex/email/url), the raw regex pattern
  box, and the custom JS validation-script textarea. Same functionality, just not front-and-center.
  Expand/collapse state is not persisted across sessions — it defaults collapsed every time the
  panel is opened for a field.
- **Plain-language labels:** new controls use direct language ("Must be turned on to submit",
  "Maximum file size") rather than exposing internal rule-type/operator vocabulary.
- **Grouped field picker** in `ConditionBuilder`, per section A.

## D. Backend & runtime enforcement

- **`apps/backend/src/utils/zod-schema-generator.ts`**: extend the existing `case` blocks for
  `file`/`image`, `switch`, `address`/`location`, and `rating` to enforce the new validation
  fields (file size/count, must-be-true, per-subfield required, min rating). Data Grid's
  `minRows`/`maxRows` enforcement is added alongside its existing case.
- **Condition-aware required enforcement**: verify whether the generator currently enforces
  `required` on a field regardless of whether a condition would hide/disable it at render time.
  If so (to be confirmed during implementation), fix so a conditionally-hidden required field
  isn't wrongly enforced server-side.
- **Frontend runtime** (`condition-utils.ts` / `form-kernel.ts`, used by the live/public form):
  add matching client-side checks for the same new validation fields, so authors and end users
  see identical validation before/without a round trip to the backend.
- **No runtime changes for "prior fields only"** — that restriction is purely an authoring-time
  constraint on which fields are offered in a picker. Evaluating an already-saved condition at
  render/submit time doesn't need to know about field order.

## Out of scope

- `image`, `ink`, `group`, `numeric` field types — unregistered in `field-registry-system.ts`,
  not currently creatable from the builder sidebar.
- Adding field-to-field comparison (e.g. "end date after start date field") to the generic
  Advanced rule builder's `compare` rule type — today it only compares against a literal value.
  Worth a follow-up but not required to satisfy this request.
- Persisting the Advanced section's expand/collapse state.

// Form definition schema — the contract every form JSON must satisfy.
// Authored by hand/tooling in v1 (no visual builder). Validated at load time
// against the JSON Schema in formSchema.json via ajv (see useFormDefinition).

export type FieldType =
  | "text"
  | "textarea"
  | "email"
  | "number"
  | "date"
  | "datetime"
  | "dropdown"
  | "radio"
  | "checkbox"
  | "multiselect"
  | "lookup"
  | "file"
  | "section";

/** A single comparison in the rules engine. */
export type RuleOp =
  | "equals"
  | "notEquals"
  | "in"
  | "notIn"
  | "gt"
  | "lt"
  | "isEmpty"
  | "isNotEmpty";

export interface Condition {
  field: string;
  op: RuleOp;
  value?: unknown;
}

/** Conditions compose into a tree. A bare Condition is also a valid Rule. */
export type Rule =
  | Condition
  | { and: Rule[] }
  | { or: Rule[] };

export interface StaticOption {
  value: string;
  label: string;
}

/** Source for lookup fields — resolved server-side via /api/lookup/{lookupKey}. */
export interface LookupSource {
  lookupKey: string;
  valueKey?: string; // key in returned objects to use as value (default "value")
  labelKey?: string; // key to use as label (default "label")
  /** id of another field whose value scopes this lookup (cascading dropdowns). */
  dependsOn?: string;
}

export interface FieldValidation {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string; // regex source
  message?: string; // override default error message
}

export interface FieldDef {
  id: string;
  type: FieldType;
  label?: string;
  placeholder?: string;
  helpText?: string;
  defaultValue?: unknown;
  /** dropdown/radio/multiselect static options */
  options?: StaticOption[];
  /** lookup field remote source */
  source?: LookupSource;
  validation?: FieldValidation;
  /** declarative conditional behaviour */
  visibleWhen?: Rule;
  requiredWhen?: Rule;
  disabledWhen?: Rule;
  /** AAD role strings. undefined or [] = visible to everyone; non-empty = restricted to listed roles. */
  visibleTo?: string[];
}

export interface PageDef {
  id: string;
  title?: string;
  fields: FieldDef[];
}

export interface ThemeDef {
  /** always-loaded global stylesheet (defaults applied if omitted) */
  globalCss?: string;
  /** per-form stylesheet, scoped to the form container */
  formCss?: string;
}

export type AuthMode = "anonymous" | "entra";

export interface DataverseTarget {
  /** entity logical name, e.g. "contact" */
  table: string;
  /** field id -> Dataverse column logical name */
  map: Record<string, string>;
}

export interface FormDefinition {
  schemaVersion: string;
  id: string;
  title: string;
  description?: string;
  auth?: { mode: AuthMode };
  theme?: ThemeDef;
  dataverse?: DataverseTarget;
  pages: PageDef[];
}

/** Flat map of field id -> current value while filling out the form. */
export type FormValues = Record<string, unknown>;

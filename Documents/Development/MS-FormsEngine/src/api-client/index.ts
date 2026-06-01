// Thin client over the SWA-managed Functions API. Keeps Dataverse credentials
// and CORS concerns entirely server-side.
import type { FormValues, FormDefinition } from "../engine/schema";

let _baseUrl = "";

/** Call during PCF init when the API is not at the same origin as the host page. */
export function setApiBaseUrl(url: string): void {
  _baseUrl = url.replace(/\/$/, "");
}

export interface LookupOption {
  value: string;
  label: string;
}

const lookupCache = new Map<string, LookupOption[]>();

/**
 * Fetch lookup options for a key, optionally filtered by a typeahead query and
 * scoped by a parent field value (dependent lookups). Results are cached per
 * (key, parentValue, query).
 */
export async function fetchLookup(
  lookupKey: string,
  opts: { query?: string; parentValue?: unknown; valueKey?: string; labelKey?: string } = {}
): Promise<LookupOption[]> {
  const { query, parentValue, valueKey = "value", labelKey = "label" } = opts;
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (parentValue !== undefined && parentValue !== null && parentValue !== "") {
    params.set("parent", String(parentValue));
  }
  const cacheKey = `${lookupKey}?${params.toString()}`;
  const cached = lookupCache.get(cacheKey);
  if (cached) return cached;

  const res = await fetch(`${_baseUrl}/api/lookup/${encodeURIComponent(lookupKey)}?${params.toString()}`);
  if (!res.ok) throw new Error(`Lookup "${lookupKey}" failed (HTTP ${res.status})`);
  const raw = (await res.json()) as Array<Record<string, unknown>>;
  const options: LookupOption[] = raw.map((row) => ({
    value: String(row[valueKey]),
    label: String(row[labelKey] ?? row[valueKey]),
  }));
  lookupCache.set(cacheKey, options);
  return options;
}

export interface SubmitResult {
  ok: boolean;
  id?: string;
  error?: string;
}

/** Submit completed form values to the Dataverse-broker Function. */
export async function submitForm(formId: string, values: FormValues): Promise<SubmitResult> {
  const res = await fetch(`${_baseUrl}/api/submit/${encodeURIComponent(formId)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values),
  });
  const body = (await res.json().catch(() => ({}))) as Partial<SubmitResult>;
  if (!res.ok) return { ok: false, error: body.error ?? `Submit failed (HTTP ${res.status})` };
  return { ok: true, id: body.id };
}

export interface FormMeta {
  id: string;
  title: string;
}

export async function listFormDefinitions(): Promise<FormMeta[]> {
  const res = await fetch(`${_baseUrl}/api/forms`);
  if (!res.ok) throw new Error(`listForms failed (HTTP ${res.status})`);
  return res.json() as Promise<FormMeta[]>;
}

export async function saveFormDefinition(id: string, form: FormDefinition): Promise<void> {
  const res = await fetch(`${_baseUrl}/api/forms/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(form),
  });
  if (!res.ok) throw new Error(`saveForm failed (HTTP ${res.status})`);
}

export interface WorkflowTemplateMeta {
  id: string;
  name: string;
}

export async function listWorkflowTemplates(): Promise<WorkflowTemplateMeta[]> {
  const res = await fetch(`${_baseUrl}/api/workflow-templates`);
  if (!res.ok) throw new Error(`listWorkflowTemplates: ${res.status}`);
  return res.json() as Promise<WorkflowTemplateMeta[]>;
}

export async function getWorkflowTemplate(id: string): Promise<unknown> {
  const res = await fetch(`${_baseUrl}/api/workflow-templates/${id}`);
  if (!res.ok) throw new Error(`getWorkflowTemplate: ${res.status}`);
  return res.json();
}

export async function saveWorkflowTemplate(id: string, template: unknown): Promise<void> {
  const res = await fetch(`${_baseUrl}/api/workflow-templates/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(template),
  });
  if (!res.ok) throw new Error(`saveWorkflowTemplate: ${res.status}`);
}

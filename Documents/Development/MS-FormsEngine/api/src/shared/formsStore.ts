// Form definitions live server-side under api/content/forms/<id>.json. Serving
// by id (not arbitrary URL) is the allowlist: only published forms are reachable.
import { promises as fs } from "node:fs";
import * as path from "node:path";
import type { StoredFormMeta } from "./types";

// Functions run with cwd at the API root (where content/ lives), regardless of
// where the compiled JS sits under dist/.
const FORMS_DIR = path.join(process.cwd(), "content", "forms");

/** Reject anything that isn't a clean form id to prevent path traversal. */
function isSafeId(id: string): boolean {
  return /^[A-Za-z0-9_-]+$/.test(id);
}

export interface StoredForm {
  id: string;
  title: string;
  auth?: { mode: "anonymous" | "entra" };
  dataverse?: { table: string; map: Record<string, string> };
  workflowTemplateId?: string;
  pages: Array<{
    id: string;
    fields: Array<{
      id: string;
      type: string;
      validation?: { required?: boolean };
      requiredWhen?: unknown;
      visibleWhen?: unknown;
    }>;
  }>;
  [key: string]: unknown;
}

export async function getForm(id: string): Promise<StoredForm | null> {
  if (!isSafeId(id)) return null;
  try {
    const raw = await fs.readFile(path.join(FORMS_DIR, `${id}.json`), "utf8");
    return JSON.parse(raw) as StoredForm;
  } catch {
    return null;
  }
}

export async function listForms(): Promise<StoredFormMeta[]> {
  let entries: string[];
  try {
    entries = await fs.readdir(FORMS_DIR);
  } catch {
    return [];
  }
  const metas: StoredFormMeta[] = [];
  for (const entry of entries) {
    if (!entry.endsWith(".json")) continue;
    const id = entry.replace(/\.json$/, "");
    if (!isSafeId(id)) continue;
    try {
      const raw = await fs.readFile(path.join(FORMS_DIR, entry), "utf-8");
      const parsed = JSON.parse(raw) as { title?: string };
      metas.push({ id, title: parsed.title ?? id });
    } catch {
      // skip unreadable files
    }
  }
  return metas;
}

export async function saveForm(id: string, data: unknown): Promise<void> {
  if (!isSafeId(id)) throw new Error(`Invalid form ID: ${id}`);
  await fs.mkdir(FORMS_DIR, { recursive: true });
  await fs.writeFile(path.join(FORMS_DIR, `${id}.json`), JSON.stringify(data, null, 2), "utf-8");
}

// Workflow template definitions live server-side under api/content/workflow-templates/<id>.json.
// Serving by id (not arbitrary URL) is the allowlist: only published templates are reachable.
import { promises as fs } from "node:fs";
import * as path from "node:path";
import type { WorkflowTemplate } from "./types";

// Functions run with cwd at the API root (where content/ lives), regardless of
// where the compiled JS sits under dist/.
const TEMPLATES_DIR = path.join(process.cwd(), "content", "workflow-templates");

/** Reject anything that isn't a clean template id to prevent path traversal. */
function isSafeId(id: string): boolean {
  return /^[A-Za-z0-9_-]+$/.test(id);
}

export interface WorkflowTemplateMeta {
  id: string;
  name: string;
}

export async function getTemplate(id: string): Promise<WorkflowTemplate | null> {
  if (!isSafeId(id)) return null;
  try {
    const raw = await fs.readFile(path.join(TEMPLATES_DIR, `${id}.json`), "utf8");
    return JSON.parse(raw) as WorkflowTemplate;
  } catch {
    return null;
  }
}

export async function listTemplates(): Promise<WorkflowTemplateMeta[]> {
  let entries: string[];
  try {
    entries = await fs.readdir(TEMPLATES_DIR);
  } catch {
    return [];
  }
  const metas: WorkflowTemplateMeta[] = [];
  for (const entry of entries) {
    if (!entry.endsWith(".json")) continue;
    const id = entry.replace(/\.json$/, "");
    if (!isSafeId(id)) continue;
    try {
      const raw = await fs.readFile(path.join(TEMPLATES_DIR, entry), "utf-8");
      const parsed = JSON.parse(raw) as { name?: string };
      metas.push({ id, name: parsed.name ?? id });
    } catch {
      // skip unreadable files
    }
  }
  return metas;
}

export async function saveTemplate(id: string, data: unknown): Promise<void> {
  if (!isSafeId(id)) throw new Error(`Invalid template ID: ${id}`);
  await fs.mkdir(TEMPLATES_DIR, { recursive: true });
  await fs.writeFile(path.join(TEMPLATES_DIR, `${id}.json`), JSON.stringify(data, null, 2), "utf-8");
}

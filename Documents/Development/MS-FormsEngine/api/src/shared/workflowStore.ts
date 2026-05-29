import * as fs from "fs";
import * as path from "path";
import { isConfigured, getRecord } from "./dataverse";
import type { WorkflowTemplate } from "./types";

const FIXTURE_DIR = path.resolve(process.cwd(), "workflowTemplates");

export async function getWorkflowTemplate(id: string): Promise<WorkflowTemplate | null> {
  if (!isConfigured()) {
    const filePath = path.join(FIXTURE_DIR, `${id}.json`);
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, "utf8")) as WorkflowTemplate;
  }

  const row = await getRecord("fp_workflowtemplates", id);
  if (!row) return null;
  return {
    id: String(row.fp_workflowtemplateid),
    name: String(row.fp_name),
    graph: JSON.parse(String(row.fp_graphjson)),
  };
}

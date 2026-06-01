import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import {
  listTemplates as storeListTemplates,
  getTemplate as storeGetTemplate,
  saveTemplate,
} from "../shared/workflowTemplateStore";

export async function listTemplates(
  _req: HttpRequest,
  _ctx: InvocationContext
): Promise<HttpResponseInit> {
  try {
    const templates = await storeListTemplates();
    return { status: 200, jsonBody: templates };
  } catch {
    return { status: 500, jsonBody: { error: "Failed to list workflow templates" } };
  }
}

export async function getTemplate(
  req: HttpRequest,
  _ctx: InvocationContext
): Promise<HttpResponseInit> {
  const id = req.params.id ?? "";
  try {
    const template = await storeGetTemplate(id);
    if (!template) return { status: 404, jsonBody: { error: "Not found" } };
    return { status: 200, jsonBody: template };
  } catch {
    return { status: 500, jsonBody: { error: "Failed to get template" } };
  }
}

export async function createTemplate(
  req: HttpRequest,
  _ctx: InvocationContext
): Promise<HttpResponseInit> {
  const id = req.params.id ?? "";
  if (!id) return { status: 400, jsonBody: { error: "ID required" } };
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return { status: 400, jsonBody: { error: "Invalid JSON body" } };
  const normalized = { ...(body as Record<string, unknown>), id };
  try {
    await saveTemplate(id, normalized);
  } catch {
    return { status: 500, jsonBody: { error: "Failed to save workflow template" } };
  }
  return { status: 201, jsonBody: { id } };
}

export async function updateTemplate(
  req: HttpRequest,
  _ctx: InvocationContext
): Promise<HttpResponseInit> {
  const id = req.params.id ?? "";
  if (!id) return { status: 400, jsonBody: { error: "ID required" } };
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return { status: 400, jsonBody: { error: "Invalid JSON body" } };
  const normalized = { ...(body as Record<string, unknown>), id };
  // Upsert: creates or overwrites the workflow template definition
  try {
    await saveTemplate(id, normalized);
  } catch {
    return { status: 500, jsonBody: { error: "Failed to save workflow template" } };
  }
  return { status: 200, jsonBody: { id } };
}

app.http("workflowAdmin-list", { methods: ["GET"], authLevel: "function", route: "workflow-templates", handler: listTemplates });
app.http("workflowAdmin-get", { methods: ["GET"], authLevel: "function", route: "workflow-templates/{id}", handler: getTemplate });
app.http("workflowAdmin-create", { methods: ["POST"], authLevel: "function", route: "workflow-templates/{id}", handler: createTemplate });
app.http("workflowAdmin-update", { methods: ["PUT"], authLevel: "function", route: "workflow-templates/{id}", handler: updateTemplate });

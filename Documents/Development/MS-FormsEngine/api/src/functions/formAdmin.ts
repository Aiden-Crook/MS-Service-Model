import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { listForms, getForm, saveForm } from "../shared/formsStore";

export async function listFormsHandler(
  _req: HttpRequest,
  _ctx: InvocationContext
): Promise<HttpResponseInit> {
  try {
    const forms = await listForms();
    return { status: 200, jsonBody: forms };
  } catch {
    return { status: 500, jsonBody: { error: "Failed to list forms" } };
  }
}

export async function getFormAdminHandler(
  req: HttpRequest,
  _ctx: InvocationContext
): Promise<HttpResponseInit> {
  const id = req.params.id ?? "";
  const form = await getForm(id);
  if (!form) return { status: 404, jsonBody: { error: "Not found" } };
  return { status: 200, jsonBody: form };
}

export async function createFormHandler(
  req: HttpRequest,
  _ctx: InvocationContext
): Promise<HttpResponseInit> {
  const id = req.params.id ?? "";
  if (!id) return { status: 400, jsonBody: { error: "ID required" } };
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return { status: 400, jsonBody: { error: "Invalid JSON body" } };
  const normalizedBody = { ...(body as Record<string, unknown>), id };
  try {
    await saveForm(id, normalizedBody);
  } catch {
    return { status: 500, jsonBody: { error: "Failed to save form" } };
  }
  return { status: 201, jsonBody: { id } };
}

export async function updateFormHandler(
  req: HttpRequest,
  _ctx: InvocationContext
): Promise<HttpResponseInit> {
  const id = req.params.id ?? "";
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return { status: 400, jsonBody: { error: "Invalid JSON body" } };
  const normalizedBody = { ...(body as Record<string, unknown>), id };
  // Upsert: creates or overwrites the form definition
  try {
    await saveForm(id, normalizedBody);
  } catch {
    return { status: 500, jsonBody: { error: "Failed to save form" } };
  }
  return { status: 200, jsonBody: { id } };
}

app.http("listForms", { methods: ["GET"], authLevel: "function", route: "forms", handler: listFormsHandler });
app.http("getFormAdmin", { methods: ["GET"], authLevel: "function", route: "forms/{id}", handler: getFormAdminHandler });
app.http("createForm", { methods: ["POST"], authLevel: "function", route: "forms/{id}", handler: createFormHandler });
app.http("updateForm", { methods: ["PUT"], authLevel: "function", route: "forms/{id}", handler: updateFormHandler });

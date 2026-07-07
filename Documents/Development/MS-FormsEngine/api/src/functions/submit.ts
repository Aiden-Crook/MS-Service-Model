import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { getForm, type StoredForm } from "../shared/formsStore";
import { isConfigured, createRecord } from "../shared/dataverse";
import { getPrincipal } from "../shared/principal";
import { isServiceBusConfigured, enqueueWorkflowTrigger } from "../shared/serviceBus";
import type { WorkflowTriggerMessage } from "../shared/types";

function pluralize(logicalName: string): string {
  if (/[^aeiou]y$/.test(logicalName)) return logicalName.replace(/y$/, "ies");
  if (/(s|x|z|ch|sh)$/.test(logicalName)) return `${logicalName}es`;
  return `${logicalName}s`;
}

function findMissingRequired(form: StoredForm, values: Record<string, unknown>): string[] {
  const missing: string[] = [];
  for (const page of form.pages) {
    for (const f of page.fields) {
      if (f.type === "section") continue;
      if (f.validation?.required) {
        const v = values[f.id];
        if (v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0)) {
          missing.push(f.id);
        }
      }
    }
  }
  return missing;
}

export async function submit(
  req: HttpRequest,
  ctx: InvocationContext
): Promise<HttpResponseInit> {
  const id = req.params.id;
  const form = await getForm(id);
  if (!form) return { status: 404, jsonBody: { error: `Form "${id}" not found` } };

  const principal = getPrincipal(req);
  if (form.auth?.mode === "entra" && !principal) {
    return { status: 401, jsonBody: { error: "Authentication required" } };
  }

  let values: Record<string, unknown>;
  try {
    values = (await req.json()) as Record<string, unknown>;
  } catch {
    return { status: 400, jsonBody: { error: "Invalid JSON body" } };
  }

  const missing = findMissingRequired(form, values);
  if (missing.length) {
    return { status: 400, jsonBody: { error: `Missing required fields: ${missing.join(", ")}` } };
  }

  let submissionId: string;

  if (!form.dataverse) {
    submissionId = `local-${id}-${Date.now()}`;
    ctx.log(`[no-dataverse submit] form=${id} submitter=${principal?.userDetails ?? "anonymous"}`);
  } else {
    const record: Record<string, unknown> = {};
    for (const [fieldId, column] of Object.entries(form.dataverse.map)) {
      if (values[fieldId] !== undefined) record[column] = values[fieldId];
    }

    if (!isConfigured()) {
      submissionId = `mock-${id}-${Date.now()}`;
      ctx.log(`[mock submit] ${form.dataverse.table}`, record, "submitter:", principal?.userDetails);
    } else {
      try {
        const entitySet = pluralize(form.dataverse.table);
        submissionId = await createRecord(entitySet, record);
        ctx.log(`Created ${entitySet} ${submissionId} for form ${id}`);
      } catch (err) {
        ctx.error(err);
        return { status: 502, jsonBody: { error: "Failed to write to Dataverse" } };
      }
    }
  }

  if (isServiceBusConfigured()) {
    const message: WorkflowTriggerMessage = {
      tenantId: process.env.AZURE_TENANT_ID ?? "local",
      formDefinitionId: id,
      formSubmissionId: submissionId!,
      submittedBy: principal?.userId ?? null,
      submittedAt: new Date().toISOString(),
      valuesJson: JSON.stringify(values),
    };
    try {
      await enqueueWorkflowTrigger(message);
      ctx.log(`Enqueued workflow trigger for submission ${submissionId}`);
    } catch (err) {
      // Non-fatal: submission is persisted; workflow will be retried via dead-letter sweep.
      ctx.error("Service Bus enqueue failed (submission persisted):", err);
    }
  }

  return { status: 200, jsonBody: { id: submissionId!, mock: !isConfigured() } };
}

app.http("submit", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "submit/{id}",
  handler: submit,
});

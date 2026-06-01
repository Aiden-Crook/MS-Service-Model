import { app, InvocationContext } from "@azure/functions";
import * as df from "durable-functions";
import { isConfigured, queryRecords, createRecord } from "../shared/dataverse";
import { getWorkflowTemplate } from "../shared/workflowStore";
import { getForm } from "../shared/formsStore";
import type { WorkflowTriggerMessage } from "../shared/types";
import type { OrchestratorInput } from "./orchestrator";

async function resolveTemplateId(formDefinitionId: string): Promise<string | null> {
  if (!isConfigured()) {
    const form = await getForm(formDefinitionId);
    return form?.workflowTemplateId ?? formDefinitionId;
  }
  const rows = await queryRecords(
    "fp_workflowtriggers",
    `$filter=fp_type eq 'form_submit' and fp_formdefinitionid eq '${formDefinitionId}' and statecode eq 0&$select=fp_workflowtemplateid&$top=1`
  );
  if (!rows.length) return null;
  return String(rows[0].fp_workflowtemplateid);
}

export async function workflowStarterHandler(
  message: WorkflowTriggerMessage,
  context: InvocationContext
): Promise<void> {
  const client = df.getClient(context);

  const templateId = await resolveTemplateId(message.formDefinitionId);
  if (!templateId) {
    context.log(`No workflow trigger found for form ${message.formDefinitionId}, skipping.`);
    return;
  }

  const template = await getWorkflowTemplate(templateId);
  if (!template) {
    context.log(`Workflow template ${templateId} not found, skipping.`);
    return;
  }

  let workflowInstanceId: string | undefined;
  if (isConfigured()) {
    try {
      workflowInstanceId = await createRecord("fp_workflowinstances", {
        fp_workflowtemplateid: template.id,
        fp_triggerid: message.formSubmissionId,
        fp_contextjson: message.valuesJson,
        fp_status: 1,
        fp_startedat: new Date().toISOString(),
      });
    } catch (err) {
      context.error("Failed to create fp_workflowinstance (continuing):", err);
    }
  }

  const input: OrchestratorInput = { message, graph: template.graph, workflowInstanceId };
  const instanceId = await client.startNew("WorkflowOrchestrator", {
    instanceId: message.formSubmissionId,
    input,
  });
  context.log(`Started orchestration ${instanceId} for submission ${message.formSubmissionId}`);
}

app.serviceBusQueue("WorkflowStarter", {
  queueName: process.env.SERVICE_BUS_QUEUE ?? "workflow-triggers",
  connection: "SERVICE_BUS_CONNECTION",
  extraInputs: [df.input.durableClient()],
  handler: workflowStarterHandler,
});

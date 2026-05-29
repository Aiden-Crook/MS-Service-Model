import { app, InvocationContext } from "@azure/functions";
import * as df from "durable-functions";
import { isConfigured, queryRecords } from "../shared/dataverse";
import { getWorkflowTemplate } from "../shared/workflowStore";
import type { WorkflowTriggerMessage } from "../shared/types";
import type { OrchestratorInput } from "./orchestrator";

async function resolveTemplateId(formDefinitionId: string): Promise<string | null> {
  if (!isConfigured()) return formDefinitionId;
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

  const input: OrchestratorInput = { message, graph: template.graph };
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

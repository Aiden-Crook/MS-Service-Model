import * as df from "durable-functions";
import { isGraphConfigured, graphFetch } from "../../shared/graph";
import { isConfigured, createRecord } from "../../shared/dataverse";
import type { FpApprovalRequest } from "../../shared/types";

export interface SendTeamsApprovalInput {
  instanceId: string;
  formSubmissionId: string;
  teamId: string;
  channelId: string;
  title: string;
  description: string;
  timeoutSeconds: number;
  context: Record<string, unknown>;
}

export interface SendTeamsApprovalOutput {
  approvalRequestId: string;
}

function buildApprovalCard(input: SendTeamsApprovalInput, webhookBaseUrl: string): object {
  const webhookUrl = `${webhookBaseUrl}/api/approvalWebhook`;
  return {
    type: "message",
    attachments: [
      {
        contentType: "application/vnd.microsoft.card.adaptive",
        content: {
          $schema: "http://adaptivecards.io/schemas/adaptive-card.json",
          type: "AdaptiveCard",
          version: "1.4",
          body: [
            { type: "TextBlock", size: "Medium", weight: "Bolder", text: input.title },
            { type: "TextBlock", wrap: true, text: input.description },
            {
              type: "FactSet",
              facts: [
                { title: "Submitted by", value: String(input.context.submittedBy ?? "") },
                { title: "Submitted at", value: String(input.context.submittedAt ?? "") },
              ],
            },
          ],
          actions: [
            {
              type: "Action.Http",
              title: "Approve",
              method: "POST",
              url: webhookUrl,
              body: JSON.stringify({ instanceId: input.instanceId, outcome: "approved" }),
              headers: [{ name: "Content-Type", value: "application/json" }],
            },
            {
              type: "Action.Http",
              title: "Reject",
              method: "POST",
              url: webhookUrl,
              body: JSON.stringify({ instanceId: input.instanceId, outcome: "rejected" }),
              headers: [{ name: "Content-Type", value: "application/json" }],
            },
          ],
        },
      },
    ],
  };
}

export async function sendTeamsApprovalHandler(
  input: SendTeamsApprovalInput
): Promise<SendTeamsApprovalOutput> {
  if (!isGraphConfigured() || !isConfigured()) {
    console.log(
      `[SendTeamsApprovalActivity] mock — instanceId=${input.instanceId} title="${input.title}"`
    );
    return { approvalRequestId: "mock-approval-request-id" };
  }

  const webhookBaseUrl = process.env.FUNCTIONS_BASE_URL ?? "https://localhost:7071";
  const card = buildApprovalCard(input, webhookBaseUrl);

  const res = await graphFetch(
    `/teams/${input.teamId}/channels/${input.channelId}/messages`,
    { method: "POST", body: JSON.stringify(card) }
  );

  if (!res.ok) {
    throw new Error(`Graph API error posting Teams card: ${res.status}`);
  }

  const record: Omit<FpApprovalRequest, "fp_approvalrequestid"> = {
    fp_workflowinstanceid: input.instanceId,
    fp_formsubmissionid: input.formSubmissionId,
    fp_requestedby: String(input.context.submittedBy ?? ""),
    fp_requestedat: new Date().toISOString(),
    fp_status: 1,
  };

  const created = await createRecord("fp_approvalrequests", record as Record<string, unknown>);
  const approvalRequestId = String(
    (created as { fp_approvalrequestid?: string }).fp_approvalrequestid ?? ""
  );

  return { approvalRequestId };
}

df.app.activity("SendTeamsApprovalActivity", { handler: sendTeamsApprovalHandler });

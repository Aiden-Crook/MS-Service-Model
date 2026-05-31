import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import * as df from "durable-functions";
import { isConfigured, updateRecord } from "../shared/dataverse";

interface ApprovalWebhookBody {
  instanceId: string;
  outcome: "approved" | "rejected";
  comment?: string;
  approvalRequestId?: string;
}

export async function approvalWebhookHandler(
  req: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const body = (await req.json()) as Partial<ApprovalWebhookBody>;

  if (!body.instanceId || !body.outcome) {
    return { status: 400, body: "instanceId and outcome are required" };
  }

  const client = df.getClient(context);
  await client.raiseEvent(body.instanceId, "ApprovalResponse", {
    outcome: body.outcome,
    comment: body.comment,
  });

  if (isConfigured() && body.approvalRequestId) {
    await updateRecord("fp_approvalrequests", body.approvalRequestId, {
      fp_outcome: body.outcome,
      fp_comment: body.comment ?? "",
      fp_status: 2,
    });
  }

  return { status: 200, jsonBody: { received: true } };
}

app.http("approvalWebhook", {
  methods: ["POST"],
  authLevel: "function",
  extraInputs: [df.input.durableClient()],
  handler: approvalWebhookHandler,
});

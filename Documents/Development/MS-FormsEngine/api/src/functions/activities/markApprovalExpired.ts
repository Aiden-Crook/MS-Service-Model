import * as df from "durable-functions";
import { isConfigured, updateRecord } from "../../shared/dataverse";

export interface MarkApprovalExpiredInput {
  approvalRequestId: string;
}

export async function markApprovalExpiredHandler(
  input: MarkApprovalExpiredInput
): Promise<void> {
  if (!isConfigured()) {
    console.log(
      `[MarkApprovalExpiredActivity] mock — approvalRequestId=${input.approvalRequestId}`
    );
    return;
  }
  await updateRecord("fp_approvalrequests", input.approvalRequestId, {
    fp_status: 3,
    fp_outcome: "timedOut",
  });
}

df.app.activity("MarkApprovalExpiredActivity", { handler: markApprovalExpiredHandler });

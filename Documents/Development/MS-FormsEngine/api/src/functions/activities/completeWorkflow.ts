import * as df from "durable-functions";
import { isConfigured, updateRecord } from "../../shared/dataverse";

export interface CompleteWorkflowInput {
  workflowInstanceId: string;
  status: 3 | 4;   // 3=complete, 4=failed
}

export async function completeWorkflowHandler(input: CompleteWorkflowInput): Promise<void> {
  if (!isConfigured()) {
    console.log(
      `[CompleteWorkflowActivity] mock — workflowInstanceId=${input.workflowInstanceId} status=${input.status}`
    );
    return;
  }
  await updateRecord("fp_workflowinstances", input.workflowInstanceId, {
    fp_status: input.status,
    fp_endedat: new Date().toISOString(),
  });
}

df.app.activity("CompleteWorkflowActivity", { handler: completeWorkflowHandler });

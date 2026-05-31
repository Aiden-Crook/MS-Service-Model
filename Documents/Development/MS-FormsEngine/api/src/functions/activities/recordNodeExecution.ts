import * as df from "durable-functions";
import { isConfigured, createRecord } from "../../shared/dataverse";

export interface RecordNodeExecutionInput {
  workflowInstanceId: string;
  nodeId: string;
  nodeType: string;
  status: 2 | 3;   // 2=complete, 3=failed
  startedat: string;
  endedat: string;
  outputJson?: string;
}

export async function recordNodeExecutionHandler(
  input: RecordNodeExecutionInput
): Promise<void> {
  if (!isConfigured()) {
    console.log(
      `[RecordNodeExecutionActivity] mock — nodeId=${input.nodeId} type=${input.nodeType} status=${input.status}`
    );
    return;
  }
  await createRecord("fp_nodeexecutions", {
    fp_workflowinstanceid: input.workflowInstanceId,
    fp_nodeid: input.nodeId,
    fp_nodetype: input.nodeType,
    fp_status: input.status,
    fp_startedat: input.startedat,
    fp_endedat: input.endedat,
    ...(input.outputJson ? { fp_outputjson: input.outputJson } : {}),
  });
}

df.app.activity("RecordNodeExecutionActivity", { handler: recordNodeExecutionHandler });

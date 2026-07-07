import * as df from "durable-functions";
import type {
  WorkflowGraph,
  WorkflowNode,
  SendEmailNode,
  SendTeamsMessageNode,
  ConditionNode,
  DelayNode,
  ApprovalNode,
  WorkflowTriggerMessage,
} from "../shared/types";
import type { SendEmailInput } from "./activities/sendEmail";
import type { SendTeamsMessageInput } from "./activities/sendTeamsMessage";
import type { ConditionInput } from "./activities/condition";
import type { SendTeamsApprovalInput } from "./activities/sendTeamsApproval";
import type { MarkApprovalExpiredInput } from "./activities/markApprovalExpired";
import type { CompleteWorkflowInput } from "./activities/completeWorkflow";
import type { RecordNodeExecutionInput } from "./activities/recordNodeExecution";

export interface OrchestratorInput {
  message: WorkflowTriggerMessage;
  graph: WorkflowGraph;
  workflowInstanceId?: string;
}

export function* workflowOrchestrator(context: df.OrchestrationContext): Generator<df.Task> {
  const { message, graph, workflowInstanceId } = context.df.getInput<OrchestratorInput>();

  const workflowContext: Record<string, unknown> = {
    ...JSON.parse(message.valuesJson),
    submittedBy: message.submittedBy,
    submittedAt: message.submittedAt,
    formDefinitionId: message.formDefinitionId,
    formSubmissionId: message.formSubmissionId,
  };

  function* recordExecution(id: string, type: string, startedat: string): Generator<df.Task> {
    if (!workflowInstanceId) return;
    const input: RecordNodeExecutionInput = {
      workflowInstanceId,
      nodeId: id,
      nodeType: type,
      status: 2,
      startedat,
      endedat: context.df.currentUtcDateTime.toISOString(),
    };
    yield context.df.callActivity("RecordNodeExecutionActivity", input);
  }

  let nodeId: string | undefined = graph.startNodeId;

  while (nodeId) {
    const node: WorkflowNode | undefined = graph.nodes[nodeId];
    if (!node) break;

    if (node.type === "sendEmail") {
      const n = node as SendEmailNode;
      const startedat = context.df.currentUtcDateTime.toISOString();
      const input: SendEmailInput = { ...n.config, context: workflowContext };
      yield context.df.callActivity("SendEmailActivity", input);
      yield* recordExecution(nodeId, "sendEmail", startedat);
      nodeId = n.next;
    } else if (node.type === "sendTeamsMessage") {
      const n = node as SendTeamsMessageNode;
      const startedat = context.df.currentUtcDateTime.toISOString();
      const input: SendTeamsMessageInput = { ...n.config, context: workflowContext };
      yield context.df.callActivity("SendTeamsMessageActivity", input);
      yield* recordExecution(nodeId, "sendTeamsMessage", startedat);
      nodeId = n.next;
    } else if (node.type === "condition") {
      const n = node as ConditionNode;
      const startedat = context.df.currentUtcDateTime.toISOString();
      const condInput: ConditionInput = {
        expression: n.config.expression,
        context: workflowContext,
      };
      const branch: "true" | "false" = yield context.df.callActivity(
        "ConditionActivity",
        condInput
      );
      yield* recordExecution(nodeId, "condition", startedat);
      nodeId = n.branches[branch];
    } else if (node.type === "delay") {
      const n = node as DelayNode;
      const startedat = context.df.currentUtcDateTime.toISOString();
      const fireAt = new Date(
        context.df.currentUtcDateTime.getTime() + n.config.durationSeconds * 1000
      );
      yield context.df.createTimer(fireAt);
      yield* recordExecution(nodeId, "delay", startedat);
      nodeId = n.next;
    } else if (node.type === "approval") {
      const n = node as ApprovalNode;
      const startedat = context.df.currentUtcDateTime.toISOString();
      const approvalInput: SendTeamsApprovalInput = {
        instanceId: message.formSubmissionId,
        formSubmissionId: message.formSubmissionId,
        teamId: n.config.teamId,
        channelId: n.config.channelId,
        title: n.config.title,
        description: n.config.description,
        timeoutSeconds: n.config.timeoutSeconds,
        context: workflowContext,
      };
      const approvalResult: { approvalRequestId: string } = yield context.df.callActivity(
        "SendTeamsApprovalActivity",
        approvalInput
      );

      const responseTask = context.df.waitForExternalEvent("ApprovalResponse");
      const deadline = new Date(
        context.df.currentUtcDateTime.getTime() + n.config.timeoutSeconds * 1000
      );
      const timerTask = context.df.createTimer(deadline);
      yield context.df.Task.any([responseTask, timerTask]);
      yield* recordExecution(nodeId, "approval", startedat);

      if (timerTask.isCompleted) {
        const expiredInput: MarkApprovalExpiredInput = {
          approvalRequestId: approvalResult.approvalRequestId,
        };
        yield context.df.callActivity("MarkApprovalExpiredActivity", expiredInput);
        nodeId = n.branches.timedOut;
      } else {
        const response = (responseTask as unknown as { result: { outcome: "approved" | "rejected" } }).result;
        nodeId = n.branches[response.outcome];
      }
    } else {
      break;
    }
  }

  if (workflowInstanceId) {
    const completeInput: CompleteWorkflowInput = { workflowInstanceId, status: 3 };
    yield context.df.callActivity("CompleteWorkflowActivity", completeInput);
  }
}

df.app.orchestration("WorkflowOrchestrator", workflowOrchestrator);

import * as df from "durable-functions";
import type {
  WorkflowGraph,
  WorkflowNode,
  SendEmailNode,
  SendTeamsMessageNode,
  ConditionNode,
  DelayNode,
  WorkflowTriggerMessage,
} from "../shared/types";
import type { SendEmailInput } from "./activities/sendEmail";
import type { SendTeamsMessageInput } from "./activities/sendTeamsMessage";
import type { ConditionInput } from "./activities/condition";

export interface OrchestratorInput {
  message: WorkflowTriggerMessage;
  graph: WorkflowGraph;
}

export function* workflowOrchestrator(context: df.OrchestrationContext): Generator<df.Task> {
  const { message, graph } = context.df.getInput<OrchestratorInput>();

  const workflowContext: Record<string, unknown> = {
    ...JSON.parse(message.valuesJson),
    submittedBy: message.submittedBy,
    submittedAt: message.submittedAt,
    formDefinitionId: message.formDefinitionId,
    formSubmissionId: message.formSubmissionId,
  };

  let nodeId: string | undefined = graph.startNodeId;

  while (nodeId) {
    const node: WorkflowNode | undefined = graph.nodes[nodeId];
    if (!node) break;

    if (node.type === "sendEmail") {
      const n = node as SendEmailNode;
      const input: SendEmailInput = { ...n.config, context: workflowContext };
      yield context.df.callActivity("SendEmailActivity", input);
      nodeId = n.next;
    } else if (node.type === "sendTeamsMessage") {
      const n = node as SendTeamsMessageNode;
      const input: SendTeamsMessageInput = { ...n.config, context: workflowContext };
      yield context.df.callActivity("SendTeamsMessageActivity", input);
      nodeId = n.next;
    } else if (node.type === "condition") {
      const n = node as ConditionNode;
      const condInput: ConditionInput = {
        expression: n.config.expression,
        context: workflowContext,
      };
      const branch: "true" | "false" = yield context.df.callActivity(
        "ConditionActivity",
        condInput
      );
      nodeId = n.branches[branch];
    } else if (node.type === "delay") {
      const n = node as DelayNode;
      const fireAt = new Date(
        context.df.currentUtcDateTime.getTime() + n.config.durationSeconds * 1000
      );
      yield context.df.createTimer(fireAt);
      nodeId = n.next;
    } else {
      break;
    }
  }
}

df.app.orchestration("WorkflowOrchestrator", workflowOrchestrator);

import type { NodeTypes } from "@xyflow/react";
import { SendEmailNode } from "./SendEmailNode";
import { SendTeamsMessageNode } from "./SendTeamsMessageNode";
import { ConditionNode } from "./ConditionNode";
import { DelayNode } from "./DelayNode";
import { ApprovalNode } from "./ApprovalNode";

export const nodeTypes = {
  sendEmail: SendEmailNode,
  sendTeamsMessage: SendTeamsMessageNode,
  condition: ConditionNode,
  delay: DelayNode,
  approval: ApprovalNode,
} satisfies NodeTypes;

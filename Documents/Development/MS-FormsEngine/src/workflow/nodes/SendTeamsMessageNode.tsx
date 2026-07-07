import type { Node, NodeProps } from "@xyflow/react";
import { Handle, Position } from "@xyflow/react";
import type { WFNodeData } from "../graphConversion";
import { BaseWorkflowNode } from "./BaseWorkflowNode";

type SendTeamsMessageNodeType = Node<WFNodeData, "sendTeamsMessage">;

export function SendTeamsMessageNode({ data }: NodeProps<SendTeamsMessageNodeType>) {
  const meta = data.message?.slice(0, 30);
  return (
    <BaseWorkflowNode isStart={data.isStart} label={data.label} meta={meta}>
      <Handle type="source" position={Position.Right} id="next" />
    </BaseWorkflowNode>
  );
}

import type { Node, NodeProps } from "@xyflow/react";
import { Handle, Position } from "@xyflow/react";
import type { WFNodeData } from "../graphConversion";
import { BaseWorkflowNode } from "./BaseWorkflowNode";

type DelayNodeType = Node<WFNodeData, "delay">;

export function DelayNode({ data }: NodeProps<DelayNodeType>) {
  const meta = data.durationSeconds !== undefined ? `${data.durationSeconds}s` : undefined;
  return (
    <BaseWorkflowNode isStart={data.isStart} label={data.label} meta={meta}>
      <Handle type="source" position={Position.Right} id="next" />
    </BaseWorkflowNode>
  );
}

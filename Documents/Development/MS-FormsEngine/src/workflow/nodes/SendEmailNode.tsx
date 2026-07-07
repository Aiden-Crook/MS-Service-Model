import type { Node, NodeProps } from "@xyflow/react";
import { Handle, Position } from "@xyflow/react";
import type { WFNodeData } from "../graphConversion";
import { BaseWorkflowNode } from "./BaseWorkflowNode";

type SendEmailNodeType = Node<WFNodeData, "sendEmail">;

export function SendEmailNode({ data }: NodeProps<SendEmailNodeType>) {
  return (
    <BaseWorkflowNode isStart={data.isStart} label={data.label} meta={data.subject}>
      <Handle type="source" position={Position.Right} id="next" />
    </BaseWorkflowNode>
  );
}

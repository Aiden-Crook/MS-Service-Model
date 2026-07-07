import { makeStyles, tokens } from "@fluentui/react-components";
import type { Node, NodeProps } from "@xyflow/react";
import { Handle, Position } from "@xyflow/react";
import type { WFNodeData } from "../graphConversion";
import { BaseWorkflowNode } from "./BaseWorkflowNode";

type ApprovalNodeType = Node<WFNodeData, "approval">;

const useStyles = makeStyles({
  handleLabel: {
    fontSize: "9px",
    color: tokens.colorNeutralForeground3,
    position: "absolute",
    right: "12px",
  },
  handles: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    marginTop: "6px",
  },
  handleRow: {
    position: "relative",
    display: "flex",
    justifyContent: "flex-end",
    alignItems: "center",
  },
});

export function ApprovalNode({ data }: NodeProps<ApprovalNodeType>) {
  const styles = useStyles();
  return (
    <BaseWorkflowNode isStart={data.isStart} label={data.label} meta={data.title}>
      <div className={styles.handles}>
        <div className={styles.handleRow}>
          <span className={styles.handleLabel}>approved</span>
          <Handle type="source" position={Position.Right} id="approved" style={{ top: "auto", position: "relative", transform: "none" }} />
        </div>
        <div className={styles.handleRow}>
          <span className={styles.handleLabel}>rejected</span>
          <Handle type="source" position={Position.Right} id="rejected" style={{ top: "auto", position: "relative", transform: "none" }} />
        </div>
        <div className={styles.handleRow}>
          <span className={styles.handleLabel}>timedOut</span>
          <Handle type="source" position={Position.Right} id="timedOut" style={{ top: "auto", position: "relative", transform: "none" }} />
        </div>
      </div>
    </BaseWorkflowNode>
  );
}

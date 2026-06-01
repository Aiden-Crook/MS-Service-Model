// src/workflow/NodePalette.tsx
import { makeStyles, tokens, Text } from "@fluentui/react-components";
import type { WorkflowNode } from "../../api/src/shared/types";

const useStyles = makeStyles({
  panel: {
    width: "180px",
    minWidth: "180px",
    borderRight: `1px solid ${tokens.colorNeutralStroke1}`,
    overflowY: "auto",
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalS,
    padding: tokens.spacingHorizontalM,
    backgroundColor: tokens.colorNeutralBackground2,
  },
  heading: {
    fontWeight: tokens.fontWeightSemibold,
    marginBottom: tokens.spacingVerticalS,
  },
  tile: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: tokens.spacingVerticalS,
    border: `1px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    backgroundColor: tokens.colorNeutralBackground1,
    cursor: "grab",
    userSelect: "none",
    textAlign: "center",
    ":hover": {
      border: `1px solid ${tokens.colorBrandStroke1}`,
      backgroundColor: tokens.colorNeutralBackground1Hover,
    },
    ":active": {
      cursor: "grabbing",
    },
  },
});

interface NodePaletteProps {
  onDragStart: (event: React.DragEvent, nodeType: WorkflowNode["type"]) => void;
}

const NODE_TYPES: { type: WorkflowNode["type"]; label: string }[] = [
  { type: "sendEmail", label: "Send Email" },
  { type: "sendTeamsMessage", label: "Teams Message" },
  { type: "condition", label: "Condition" },
  { type: "delay", label: "Delay" },
  { type: "approval", label: "Approval" },
];

export function NodePalette({ onDragStart }: NodePaletteProps) {
  const styles = useStyles();

  return (
    <div className={styles.panel}>
      <Text className={styles.heading} size={200}>
        Nodes
      </Text>
      {NODE_TYPES.map(({ type, label }) => (
        <div
          key={type}
          className={styles.tile}
          draggable
          onDragStart={(e) => onDragStart(e, type)}
        >
          <Text size={200}>{label}</Text>
        </div>
      ))}
    </div>
  );
}

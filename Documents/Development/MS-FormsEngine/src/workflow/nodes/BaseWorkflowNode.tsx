import { makeStyles, tokens } from "@fluentui/react-components";
import { Handle, Position } from "@xyflow/react";
import type { ReactNode } from "react";

const useStyles = makeStyles({
  card: {
    background: tokens.colorNeutralBackground1,
    border: `2px solid ${tokens.colorNeutralStroke1}`,
    borderRadius: tokens.borderRadiusMedium,
    padding: "8px 12px",
    minWidth: "160px",
    boxShadow: tokens.shadow4,
    cursor: "pointer",
  },
  startBadge: {
    fontSize: "10px",
    color: tokens.colorBrandForeground1,
    fontWeight: tokens.fontWeightSemibold,
    marginBottom: "2px",
  },
  label: {
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
  },
  meta: {
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
    marginTop: "4px",
  },
});

interface Props {
  isStart?: boolean;
  label: string;
  meta?: string;
  children?: ReactNode;
}

export function BaseWorkflowNode({ isStart, label, meta, children }: Props) {
  const styles = useStyles();
  return (
    <div className={styles.card}>
      <Handle type="target" position={Position.Left} id="in" />
      {isStart && <div className={styles.startBadge}>START</div>}
      <div className={styles.label}>{label}</div>
      {meta && <div className={styles.meta}>{meta}</div>}
      {children}
    </div>
  );
}

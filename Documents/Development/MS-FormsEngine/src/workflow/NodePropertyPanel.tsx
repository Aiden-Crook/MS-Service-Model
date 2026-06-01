import type { Node } from "@xyflow/react";
import {
  makeStyles,
  tokens,
  Input,
  Textarea,
  SpinButton,
  Button,
  Label,
  Divider,
  Text,
} from "@fluentui/react-components";
import type { WFNodeData } from "./graphConversion";

interface Props {
  node: Node<WFNodeData> | null;
  isStart: boolean;
  onUpdate: (patch: Partial<WFNodeData>) => void;
  onMarkStart: () => void;
  onDelete: () => void;
}

const useStyles = makeStyles({
  root: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
    padding: "16px",
    width: "280px",
    boxSizing: "border-box",
  },
  empty: {
    padding: "16px",
    color: tokens.colorNeutralForeground3,
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: "4px",
  },
  dangerButton: {
    color: tokens.colorStatusDangerForeground1,
    border: `1px solid ${tokens.colorStatusDangerForeground1}`,
  },
});

export function NodePropertyPanel({
  node,
  isStart,
  onUpdate,
  onMarkStart,
  onDelete,
}: Props) {
  const styles = useStyles();

  if (!node) {
    return (
      <div className={styles.empty}>
        <Text>Select a node to edit its properties.</Text>
      </div>
    );
  }

  const d = node.data;

  return (
    <div className={styles.root}>
      <Text weight="semibold" size={400}>
        {d.label}
      </Text>

      <Divider />

      {d.nodeType === "sendEmail" && (
        <>
          <div className={styles.field}>
            <Label htmlFor="npp-to">To</Label>
            <Input
              id="npp-to"
              value={d.to ?? ""}
              onChange={(_, v) => onUpdate({ to: v.value })}
            />
          </div>
          <div className={styles.field}>
            <Label htmlFor="npp-subject">Subject</Label>
            <Input
              id="npp-subject"
              value={d.subject ?? ""}
              onChange={(_, v) => onUpdate({ subject: v.value })}
            />
          </div>
          <div className={styles.field}>
            <Label htmlFor="npp-body">Body</Label>
            <Textarea
              id="npp-body"
              value={d.body ?? ""}
              onChange={(_, v) => onUpdate({ body: v.value })}
            />
          </div>
        </>
      )}

      {d.nodeType === "sendTeamsMessage" && (
        <>
          <div className={styles.field}>
            <Label htmlFor="npp-teamId">Team ID</Label>
            <Input
              id="npp-teamId"
              value={d.teamId ?? ""}
              onChange={(_, v) => onUpdate({ teamId: v.value })}
            />
          </div>
          <div className={styles.field}>
            <Label htmlFor="npp-channelId">Channel ID</Label>
            <Input
              id="npp-channelId"
              value={d.channelId ?? ""}
              onChange={(_, v) => onUpdate({ channelId: v.value })}
            />
          </div>
          <div className={styles.field}>
            <Label htmlFor="npp-message">Message</Label>
            <Textarea
              id="npp-message"
              value={d.message ?? ""}
              onChange={(_, v) => onUpdate({ message: v.value })}
            />
          </div>
        </>
      )}

      {d.nodeType === "condition" && (
        <div className={styles.field}>
          <Label htmlFor="npp-expression">Expression</Label>
          <Input
            id="npp-expression"
            value={d.expression ?? ""}
            placeholder="{{fieldId}} > 0"
            onChange={(_, v) => onUpdate({ expression: v.value })}
          />
        </div>
      )}

      {d.nodeType === "delay" && (
        <div className={styles.field}>
          <Label htmlFor="npp-durationSeconds">Duration (seconds)</Label>
          <SpinButton
            id="npp-durationSeconds"
            value={d.durationSeconds ?? 1}
            min={1}
            step={1}
            onChange={(_, v) =>
              onUpdate({ durationSeconds: v.value ?? 1 })
            }
          />
        </div>
      )}

      {d.nodeType === "approval" && (
        <>
          <div className={styles.field}>
            <Label htmlFor="npp-title">Title</Label>
            <Input
              id="npp-title"
              value={d.title ?? ""}
              onChange={(_, v) => onUpdate({ title: v.value })}
            />
          </div>
          <div className={styles.field}>
            <Label htmlFor="npp-approval-teamId">Team ID</Label>
            <Input
              id="npp-approval-teamId"
              value={d.teamId ?? ""}
              onChange={(_, v) => onUpdate({ teamId: v.value })}
            />
          </div>
          <div className={styles.field}>
            <Label htmlFor="npp-approval-channelId">Channel ID</Label>
            <Input
              id="npp-approval-channelId"
              value={d.channelId ?? ""}
              onChange={(_, v) => onUpdate({ channelId: v.value })}
            />
          </div>
          <div className={styles.field}>
            <Label htmlFor="npp-description">Description</Label>
            <Textarea
              id="npp-description"
              value={d.description ?? ""}
              onChange={(_, v) => onUpdate({ description: v.value })}
            />
          </div>
          <div className={styles.field}>
            <Label htmlFor="npp-timeoutSeconds">Timeout (seconds)</Label>
            <SpinButton
              id="npp-timeoutSeconds"
              value={d.timeoutSeconds ?? 60}
              min={60}
              step={60}
              onChange={(_, v) =>
                onUpdate({ timeoutSeconds: v.value ?? 60 })
              }
            />
          </div>
        </>
      )}

      <Divider />

      {isStart ? (
        <Text italic>This is the start node.</Text>
      ) : (
        <Button appearance="outline" onClick={onMarkStart}>
          Mark as Start Node
        </Button>
      )}

      <Button
        appearance="outline"
        className={styles.dangerButton}
        onClick={onDelete}
      >
        Delete Node
      </Button>
    </div>
  );
}

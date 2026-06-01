import * as React from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { makeStyles, tokens, Text, Badge, Button } from "@fluentui/react-components";
import type { DraftField } from "./types";

const useStyles = makeStyles({
  row: {
    display: "flex",
    alignItems: "center",
    gap: tokens.spacingHorizontalS,
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    borderRadius: tokens.borderRadiusMedium,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground1,
    cursor: "pointer",
    userSelect: "none",
    ":hover": { border: `1px solid ${tokens.colorNeutralStroke1Hover}` },
  },
  rowSelected: {
    border: `1px solid ${tokens.colorBrandStroke1}`,
    backgroundColor: tokens.colorBrandBackground2,
  },
  dragHandle: {
    color: tokens.colorNeutralForeground3,
    cursor: "grab",
    flexShrink: 0,
    fontSize: "16px",
    lineHeight: "1",
  },
  label: {
    flex: 1,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
});

interface SortableFieldProps {
  field: DraftField;
  selected: boolean;
  onSelect: () => void;
  onDelete: () => void;
}

export function SortableField({ field, selected, onSelect, onDelete }: SortableFieldProps): React.ReactElement {
  const classes = useStyles();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: field.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    position: "relative",
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`${classes.row} ${selected ? classes.rowSelected : ""}`}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      aria-selected={selected}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onSelect(); }}
    >
      <span
        className={classes.dragHandle}
        {...attributes}
        {...listeners}
        aria-label="Drag to reorder"
        onClick={(e) => e.stopPropagation()}
      >
        ⠿
      </span>
      <Text className={classes.label}>{field.label}</Text>
      <Badge appearance="outline" size="small">{field.type}</Badge>
      <Button
        appearance="subtle"
        size="small"
        aria-label={`Remove ${field.label}`}
        onClick={(e) => { e.stopPropagation(); onDelete(); }}
      >
        ×
      </Button>
    </div>
  );
}

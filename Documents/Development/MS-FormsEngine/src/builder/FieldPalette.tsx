import * as React from "react";
import { makeStyles, tokens, Text } from "@fluentui/react-components";
import type { FieldType } from "../engine/schema";

const PALETTE_ITEMS: { type: FieldType; label: string; icon: string }[] = [
  { type: "text",        label: "Text",          icon: "T"  },
  { type: "textarea",    label: "Text Area",      icon: "P"  },
  { type: "email",       label: "Email",          icon: "@"  },
  { type: "number",      label: "Number",         icon: "#"  },
  { type: "date",        label: "Date",           icon: "D"  },
  { type: "dropdown",    label: "Dropdown",       icon: "v"  },
  { type: "radio",       label: "Radio",          icon: "o"  },
  { type: "checkbox",    label: "Checkbox",       icon: "x"  },
  { type: "multiselect", label: "Multi-select",   icon: "M"  },
  { type: "lookup",      label: "Lookup",         icon: "L"  },
  { type: "file",        label: "File Upload",    icon: "F"  },
  { type: "section",     label: "Section Break",  icon: "-"  },
];

const useStyles = makeStyles({
  root: {
    width: "200px",
    minWidth: "200px",
    borderRight: `1px solid ${tokens.colorNeutralStroke2}`,
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalXS,
    padding: tokens.spacingHorizontalM,
    backgroundColor: tokens.colorNeutralBackground2,
    overflowY: "auto",
  },
  header: {
    fontWeight: tokens.fontWeightSemibold,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    marginBottom: tokens.spacingVerticalXS,
  },
  item: {
    display: "flex",
    alignItems: "center",
    gap: tokens.spacingHorizontalS,
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`,
    borderRadius: tokens.borderRadiusMedium,
    cursor: "pointer",
    border: "1px solid transparent",
    backgroundColor: tokens.colorNeutralBackground1,
    ":hover": {
      backgroundColor: tokens.colorNeutralBackground1Hover,
      border: `1px solid ${tokens.colorNeutralStroke1Hover}`,
    },
  },
  icon: {
    width: "24px",
    textAlign: "center",
    fontSize: tokens.fontSizeBase300,
    flexShrink: 0,
  },
});

interface FieldPaletteProps {
  onAddField: (type: FieldType) => void;
}

export function FieldPalette({ onAddField }: FieldPaletteProps): React.ReactElement {
  const classes = useStyles();
  return (
    <div className={classes.root}>
      <Text className={classes.header}>Fields</Text>
      {PALETTE_ITEMS.map(({ type, label, icon }) => (
        <div
          key={type}
          className={classes.item}
          role="button"
          tabIndex={0}
          aria-label={`Add ${label} field`}
          onClick={() => onAddField(type)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onAddField(type); }}
        >
          <span className={classes.icon}>{icon}</span>
          <Text>{label}</Text>
        </div>
      ))}
    </div>
  );
}

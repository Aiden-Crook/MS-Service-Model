import * as React from "react";
import {
  makeStyles, tokens, Text, Input, Textarea, Switch,
  Label, Button, Divider, Field,
} from "@fluentui/react-components";
import type { DraftField } from "./types";

const useStyles = makeStyles({
  root: {
    width: "280px",
    minWidth: "280px",
    borderLeft: `1px solid ${tokens.colorNeutralStroke2}`,
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalM,
    padding: tokens.spacingHorizontalM,
    backgroundColor: tokens.colorNeutralBackground2,
    overflowY: "auto",
  },
  empty: {
    color: tokens.colorNeutralForeground3,
    padding: tokens.spacingHorizontalM,
  },
  section: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalS,
  },
  sectionHeader: {
    fontWeight: tokens.fontWeightSemibold,
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
  },
  optionRow: {
    display: "flex",
    gap: tokens.spacingHorizontalS,
    alignItems: "center",
  },
});

const OPTIONS_TYPES = new Set(["dropdown", "radio", "multiselect"]);

interface FieldPropertyPanelProps {
  field: DraftField | null;
  onUpdate: (patch: Partial<DraftField>) => void;
}

export function FieldPropertyPanel({ field, onUpdate }: FieldPropertyPanelProps): React.ReactElement {
  const classes = useStyles();

  if (!field) {
    return (
      <div className={classes.root}>
        <Text className={classes.empty}>Select a field to edit its properties.</Text>
      </div>
    );
  }

  const f = field;
  const showOptions = OPTIONS_TYPES.has(f.type);

  function handleAddOption() {
    const opts = f.options ?? [];
    const newOpt = { id: `opt-${Date.now()}-${opts.length}`, value: `option-${opts.length + 1}`, label: `Option ${opts.length + 1}` };
    onUpdate({ options: [...opts, newOpt] });
  }

  function handleOptionChange(idx: number, key: "value" | "label", val: string) {
    const opts = (f.options ?? []).map((o, i) => i === idx ? { ...o, [key]: val } : o);
    onUpdate({ options: opts });
  }

  function handleRemoveOption(idx: number) {
    onUpdate({ options: (f.options ?? []).filter((_, i) => i !== idx) });
  }

  return (
    <div className={classes.root}>
      <Text className={classes.sectionHeader}>Field Properties</Text>

      <div className={classes.section}>
        <Field label="Label">
          <Input value={field.label} onChange={(_, d) => onUpdate({ label: d.value })} />
        </Field>

        {field.type !== "section" && (
          <Field label="Placeholder">
            <Input
              value={field.placeholder ?? ""}
              onChange={(_, d) => onUpdate({ placeholder: d.value })}
            />
          </Field>
        )}

        {field.type !== "section" && (
          <Field label="Required">
            <Switch
              checked={field.required ?? false}
              onChange={(_, d) => onUpdate({ required: d.checked })}
            />
          </Field>
        )}

        {field.type === "lookup" && (
          <Field label="Lookup Key">
            <Input
              value={field.lookupKey ?? ""}
              onChange={(_, d) => onUpdate({ lookupKey: d.value })}
              placeholder="e.g. states"
            />
          </Field>
        )}
      </div>

      {showOptions && (
        <>
          <Divider />
          <div className={classes.section}>
            <Text className={classes.sectionHeader}>Options</Text>
            {(field.options ?? []).map((opt, idx) => (
              <div key={(opt as { id?: string }).id ?? opt.value ?? idx} className={classes.optionRow}>
                <Input
                  style={{ flex: 1 }}
                  placeholder="Label"
                  value={opt.label}
                  onChange={(_, d) => handleOptionChange(idx, "label", d.value)}
                />
                <Input
                  style={{ width: "80px" }}
                  placeholder="Value"
                  value={opt.value}
                  onChange={(_, d) => handleOptionChange(idx, "value", d.value)}
                />
                <Button appearance="subtle" size="small" onClick={() => handleRemoveOption(idx)}>×</Button>
              </div>
            ))}
            <Button size="small" onClick={handleAddOption}>+ Add Option</Button>
          </div>
        </>
      )}

      <Divider />
      <div className={classes.section}>
        <Text className={classes.sectionHeader}>Visibility</Text>
        <Label>Visible to roles (leave empty = everyone)</Label>
        <Textarea
          value={(field.visibleTo ?? []).join("\n")}
          placeholder={"Role.Name\nAnother.Role"}
          rows={3}
          onChange={(_, d) => {
            const roles = d.value.split("\n").map((r) => r.trim()).filter(Boolean);
            onUpdate({ visibleTo: roles.length > 0 ? roles : undefined });
          }}
        />
        <Text style={{ fontSize: tokens.fontSizeBase100, color: tokens.colorNeutralForeground3 }}>
          One AAD role per line
        </Text>
      </div>
    </div>
  );
}

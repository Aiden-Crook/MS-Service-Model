import * as React from "react";
import {
  makeStyles, tokens, Button, Input, FluentProvider,
  webLightTheme, Spinner, Text, Field,
} from "@fluentui/react-components";
import { FieldPalette } from "./FieldPalette";
import { BuilderCanvas } from "./BuilderCanvas";
import { FieldPropertyPanel } from "./FieldPropertyPanel";
import { PageManager } from "./PageManager";
import { useBuilderStore } from "./useBuilderStore";
import { draftToFormDefinition } from "./types";
import { saveFormDefinition } from "../api-client";

const useStyles = makeStyles({
  shell: {
    display: "flex",
    flexDirection: "column",
    height: "100vh",
    fontFamily: tokens.fontFamilyBase,
  },
  toolbar: {
    display: "flex",
    alignItems: "center",
    gap: tokens.spacingHorizontalM,
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground1,
  },
  title: {
    fontWeight: tokens.fontWeightSemibold,
    fontSize: tokens.fontSizeBase400,
    flex: 1,
  },
  body: {
    display: "flex",
    flex: 1,
    overflow: "hidden",
  },
  statusBar: {
    padding: `2px ${tokens.spacingHorizontalM}`,
    fontSize: tokens.fontSizeBase100,
    color: tokens.colorNeutralForeground3,
    borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
    backgroundColor: tokens.colorNeutralBackground2,
  },
});

export function BuilderApp(): React.ReactElement {
  const classes = useStyles();
  const {
    state, addField, removeField, reorderFields, updateField,
    addPage, removePage, selectField, setFormTitle, setFormId, loadForm, setWorkflowTemplateId,
  } = useBuilderStore();

  const [activePageId, setActivePageId] = React.useState(state.form.pages[0].id);
  const [saving, setSaving] = React.useState(false);
  const [saveStatus, setSaveStatus] = React.useState("");

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (!id) return;
    fetch(`/api/forms/${encodeURIComponent(id)}`)
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (!data) return;
        // Convert FormDefinition back to DraftForm for editing
        const draft: import("./types").DraftForm = {
          id: data.id ?? id,
          title: data.title ?? id,
          pages: (data.pages ?? []).map((p: { id: string; title?: string; fields?: unknown[] }) => ({
            id: p.id,
            title: p.title ?? p.id,
            fields: p.fields ?? [],
          })),
        };
        if (draft.pages.length === 0) {
          draft.pages = [{ id: "page-1", title: "Page 1", fields: [] }];
        }
        loadForm(draft);
        setActivePageId(draft.pages[0].id);
      })
      .catch(() => {}); // silently ignore load errors; user starts from empty
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const activePage = state.form.pages.find((p) => p.id === activePageId) ?? state.form.pages[0];
  const selectedField = activePage.fields.find((f) => f.id === state.selectedFieldId) ?? null;

  async function handleSave() {
    setSaving(true);
    setSaveStatus("Saving…");
    try {
      await saveFormDefinition(state.form.id, draftToFormDefinition(state.form));
      setSaveStatus("Saved");
      setTimeout(() => setSaveStatus(""), 3000);
    } catch (err) {
      setSaveStatus(`Save failed: ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <FluentProvider theme={webLightTheme}>
      <div className={classes.shell}>
        <div className={classes.toolbar}>
          <Text className={classes.title}>Form Builder</Text>
          <Field label="Form ID">
            <Input
              value={state.form.id}
              onChange={(_, d) => setFormId(d.value)}
              style={{ width: "180px" }}
              placeholder="form-id"
            />
          </Field>
          <Field label="Title">
            <Input
              value={state.form.title}
              onChange={(_, d) => setFormTitle(d.value)}
              style={{ width: "220px" }}
            />
          </Field>
          <Field label="Linked Workflow Template">
            <Input
              value={state.form.workflowTemplateId ?? ""}
              onChange={(_, d) => setWorkflowTemplateId(d.value)}
              placeholder="template-id (optional)"
              style={{ width: "200px" }}
            />
          </Field>
          <Button
            appearance="primary"
            onClick={handleSave}
            disabled={saving}
            icon={saving ? <Spinner size="tiny" /> : undefined}
          >
            Save
          </Button>
        </div>

        <PageManager
          pages={state.form.pages}
          activePageId={activePage.id}
          onSelectPage={setActivePageId}
          onAddPage={addPage}
          onRemovePage={(id) => {
            if (activePageId === id) {
              const remaining = state.form.pages.filter((p) => p.id !== id);
              setActivePageId(remaining[0]?.id ?? state.form.pages[0].id);
            }
            removePage(id);
          }}
        />

        <div className={classes.body}>
          <FieldPalette onAddField={(type) => addField(activePage.id, type)} />
          <BuilderCanvas
            page={activePage}
            selectedFieldId={state.selectedFieldId}
            onSelectField={selectField}
            onDeleteField={(id) => removeField(activePage.id, id)}
            onReorderFields={(ids) => reorderFields(activePage.id, ids)}
          />
          <FieldPropertyPanel
            field={selectedField}
            onUpdate={(patch) => {
              if (state.selectedFieldId) updateField(activePage.id, state.selectedFieldId, patch);
            }}
          />
        </div>

        {saveStatus && <div className={classes.statusBar}>{saveStatus}</div>}
      </div>
    </FluentProvider>
  );
}

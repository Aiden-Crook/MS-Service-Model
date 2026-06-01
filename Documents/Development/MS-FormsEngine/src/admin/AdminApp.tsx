import { useEffect, useState } from "react";
import {
  FluentProvider,
  makeStyles,
  tokens,
  Text,
  Spinner,
  Link,
  Divider,
} from "@fluentui/react-components";
import type { FormMeta, WorkflowTemplateMeta } from "../api-client";
import { navyTheme } from "../shell/theme";

const useStyles = makeStyles({
  root: {
    minHeight: "100vh",
    background: tokens.colorNeutralBackground2,
    padding: "32px",
  },
  heading: {
    fontSize: tokens.fontSizeBase600,
    fontWeight: tokens.fontWeightBold,
    color: tokens.colorNeutralForeground1,
    marginBottom: "24px",
    display: "block",
  },
  section: {
    marginBottom: "32px",
  },
  sectionTitle: {
    fontSize: tokens.fontSizeBase400,
    fontWeight: tokens.fontWeightSemibold,
    color: tokens.colorNeutralForeground1,
    marginBottom: "12px",
    display: "block",
  },
  list: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
  },
  row: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    padding: "10px 14px",
    background: tokens.colorNeutralBackground1,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
  },
  id: {
    fontSize: tokens.fontSizeBase200,
    color: tokens.colorNeutralForeground3,
    fontFamily: "monospace",
    minWidth: "180px",
  },
  name: {
    flex: 1,
    fontSize: tokens.fontSizeBase300,
    color: tokens.colorNeutralForeground1,
  },
  empty: {
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
  },
});

function AdminAppInner() {
  const css = useStyles();
  const [forms, setForms] = useState<FormMeta[]>([]);
  const [templates, setTemplates] = useState<WorkflowTemplateMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    Promise.all([
      fetch("/api/forms", { signal: controller.signal }).then((r) => r.json() as Promise<FormMeta[]>),
      fetch("/api/workflow-templates", { signal: controller.signal }).then((r) => r.json() as Promise<WorkflowTemplateMeta[]>),
    ])
      .then(([f, t]) => { setForms(f); setTemplates(t); })
      .catch(() => setError("Could not reach the API. Is the Functions host running? (cd api && npm start)"))
      .finally(() => { clearTimeout(timeout); setLoading(false); });
  }, []);

  if (loading) {
    return (
      <div className={css.root}>
        <Spinner label="Loading…" />
      </div>
    );
  }

  if (error) {
    return (
      <div className={css.root}>
        <Text className={css.heading}>Forms Engine — Admin</Text>
        <Text style={{ color: tokens.colorStatusDangerForeground1 }}>{error}</Text>
      </div>
    );
  }

  return (
    <div className={css.root}>
      <Text className={css.heading}>Forms Engine — Admin</Text>

      <div className={css.section}>
        <Text className={css.sectionTitle}>Form Definitions</Text>
        {forms.length === 0 && <Text className={css.empty}>No forms found.</Text>}
        <div className={css.list}>
          {forms.map((f) => (
            <div key={f.id} className={css.row}>
              <span className={css.id}>{f.id}</span>
              <span className={css.name}>{f.title}</span>
              <Link href={`/builder?id=${f.id}`}>Open in Builder</Link>
              <Link href={`/?form=${f.id}`}>Preview</Link>
            </div>
          ))}
        </div>
      </div>

      <Divider />

      <div className={css.section} style={{ marginTop: "24px" }}>
        <Text className={css.sectionTitle}>Workflow Templates</Text>
        {templates.length === 0 && <Text className={css.empty}>No templates found.</Text>}
        <div className={css.list}>
          {templates.map((t) => (
            <div key={t.id} className={css.row}>
              <span className={css.id}>{t.id}</span>
              <span className={css.name}>{t.name}</span>
              <Link href={`/workflow?id=${t.id}`}>Open in Workflow Builder</Link>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AdminApp() {
  return (
    <FluentProvider theme={navyTheme}>
      <AdminAppInner />
    </FluentProvider>
  );
}

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import {
  Button,
  MessageBar,
  MessageBarBody,
  Badge,
  makeStyles,
  tokens,
} from "@fluentui/react-components";
import {
  SaveRegular,
  ChevronLeftRegular,
  ChevronRightRegular,
  CheckmarkCircleRegular,
} from "@fluentui/react-icons";
import type { FieldDef, FormDefinition, FormValues } from "./schema";
import { getFieldComponent } from "./FieldRegistry";
import { evaluateRule } from "./rulesEngine";
import { isFieldVisible } from "./permissions";
import { buildValidation } from "./validation";
import { applyTheme, FORM_SCOPE_CLASS } from "./theming";
import { submitForm } from "../api-client";
import { WizardStepper } from "../shell/WizardStepper";

const useStyles = makeStyles({
  layout: {
    display: "flex",
    minHeight: "calc(100vh - 56px)",
    backgroundColor: "#ffffff",
    alignItems: "flex-start",
  },
  contentArea: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    minHeight: "calc(100vh - 56px)",
  },
  contentHeader: {
    padding: "1.625rem 2.5rem",
    borderBottom: "1px solid var(--color-border)",
    display: "flex",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: "1rem",
    flexShrink: 0,
    "@media (max-width: 768px)": {
      padding: "1.25rem 1rem",
    },
  },
  contentHeaderText: {
    flex: 1,
    minWidth: 0,
  },
  pageTitle: {
    margin: 0,
    fontSize: "1.25rem",
    fontWeight: "600",
    color: "var(--color-text-1)",
    lineHeight: "1.3",
  },
  formSubtitle: {
    fontSize: "0.8125rem",
    color: "var(--color-text-2)",
    marginTop: "0.25rem",
    lineHeight: "1.4",
  },
  stepBadge: {
    flexShrink: 0,
    paddingTop: "3px",
  },
  infoBanner: {
    borderRadius: "0",
    borderLeft: "none",
    borderRight: "none",
    borderTop: "none",
    flexShrink: 0,
  },
  contentBody: {
    flex: 1,
    padding: "2rem 2.5rem 2.5rem",
    "@media (max-width: 768px)": {
      padding: "1.25rem 1rem 2rem",
    },
  },
  fieldsInner: {
    maxWidth: "680px",
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalL,
  },
  fields: {
    display: "flex",
    flexDirection: "column",
    gap: tokens.spacingVerticalM,
  },
  contentFooter: {
    position: "sticky",
    bottom: 0,
    borderTop: "1px solid var(--color-border)",
    padding: "1rem 2.5rem",
    backgroundColor: "#ffffff",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexShrink: 0,
    zIndex: 1,
    "@media (max-width: 768px)": {
      padding: "0.875rem 1rem",
    },
  },
  footerRight: {
    display: "flex",
    alignItems: "center",
    gap: "0.5rem",
  },
  mobileProgress: {
    display: "none",
    borderBottom: "1px solid var(--color-border)",
    padding: "0.75rem 1rem 0",
    flexShrink: 0,
    "@media (max-width: 768px)": {
      display: "block",
    },
  },
  mobileProgressLabel: {
    fontSize: "0.75rem",
    color: "var(--color-text-2)",
    marginBottom: "0.5rem",
    display: "block",
  },
  mobileProgressTrack: {
    height: "3px",
    backgroundColor: "var(--color-border)",
    borderRadius: "2px",
    overflow: "hidden",
  },
  mobileProgressFill: {
    height: "100%",
    backgroundColor: "var(--color-navy)",
    borderRadius: "2px",
    transition: "width 0.3s ease",
  },
  successArea: {
    flex: 1,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "4rem 2.5rem",
  },
  successContent: {
    maxWidth: "420px",
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "0.875rem",
    textAlign: "center",
  },
  successTitle: {
    margin: 0,
    fontSize: "1.25rem",
    fontWeight: "600",
    color: "var(--color-text-1)",
  },
  successBody: {
    fontSize: "0.9375rem",
    color: "var(--color-text-2)",
    margin: 0,
    lineHeight: "1.5",
  },
  successRef: {
    fontSize: "0.8125rem",
    color: "var(--color-text-2)",
    backgroundColor: "#F0F2F5",
    padding: "0.375rem 0.875rem",
    borderRadius: "4px",
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    letterSpacing: "0.02em",
    marginTop: "0.25rem",
  },
});

export function FormRenderer({ form, userRoles }: { form: FormDefinition; userRoles?: string[] }) {
  const styles = useStyles();
  const [pageIndex, setPageIndex] = useState(0);
  const [completedIndices, setCompletedIndices] = useState<Set<number>>(new Set());
  const [submitState, setSubmitState] = useState<
    | { status: "idle" | "submitting" }
    | { status: "done"; id?: string }
    | { status: "error"; message: string }
  >({ status: "idle" });

  const { control, handleSubmit, watch, trigger } = useForm<FormValues>({ mode: "onBlur" });
  const values = watch();

  useEffect(() => { applyTheme(form.theme); }, [form.theme]);

  const page = form.pages[pageIndex];
  const isLast = pageIndex === form.pages.length - 1;
  const isSinglePage = form.pages.length === 1;

  const visibleFields = useMemo(
    () =>
      page.fields.filter(
        (f) =>
          evaluateRule(f.visibleWhen, values) &&
          isFieldVisible(f, userRoles ?? [])
      ),
    [page, values, userRoles]
  );

  function renderField(field: FieldDef) {
    const Component = getFieldComponent(field.type);
    const disabled = evaluateRule(field.disabledWhen, values) && field.disabledWhen !== undefined;
    const rules = buildValidation(field, values);
    return <Component key={field.id} field={field} control={control} rules={rules} disabled={disabled} />;
  }

  async function goNext() {
    const ok = await trigger(visibleFields.map((f) => f.id));
    if (ok) {
      setCompletedIndices((prev) => new Set([...prev, pageIndex]));
      setPageIndex((i) => Math.min(i + 1, form.pages.length - 1));
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function goBack() {
    setPageIndex((i) => Math.max(i - 1, 0));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function pruneHidden(all: FormValues): FormValues {
    const out: FormValues = {};
    for (const p of form.pages) {
      for (const f of p.fields) {
        if (f.type === "section") continue;
        if (evaluateRule(f.visibleWhen, all) && isFieldVisible(f, userRoles ?? [])) out[f.id] = all[f.id];
      }
    }
    return out;
  }

  const onSubmit = handleSubmit(async (data) => {
    setSubmitState({ status: "submitting" });
    const payload = pruneHidden(data);
    const result = await submitForm(form.id, payload);
    if (result.ok) {
      setCompletedIndices(new Set(form.pages.map((_, i) => i)));
      setSubmitState({ status: "done", id: result.id });
    } else {
      setSubmitState({ status: "error", message: result.error ?? "Submission failed. Please try again." });
    }
  });

  if (submitState.status === "done") {
    return (
      <div className={`${FORM_SCOPE_CLASS} ${styles.layout}`}>
        {!isSinglePage && (
          <WizardStepper
            pages={form.pages}
            currentIndex={form.pages.length - 1}
            completedIndices={new Set(form.pages.map((_, i) => i))}
          />
        )}
        <div className={styles.successArea}>
          <div className={styles.successContent}>
            <CheckmarkCircleRegular
              style={{ fontSize: "48px", color: "var(--color-success)" }}
              aria-hidden="true"
            />
            <h1 className={styles.successTitle}>Submission received</h1>
            <p className={styles.successBody}>Your form has been successfully submitted.</p>
            {submitState.id && (
              <span className={styles.successRef}>Ref: {submitState.id}</span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      className={`${FORM_SCOPE_CLASS} ${styles.layout}`}
      onSubmit={onSubmit}
      noValidate
    >
      {!isSinglePage && (
        <WizardStepper
          pages={form.pages}
          currentIndex={pageIndex}
          completedIndices={completedIndices}
          onNavigate={(i) => {
            setPageIndex(i);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
        />
      )}

      <div className={styles.contentArea}>

        {/* Page header */}
        <div className={styles.contentHeader}>
          <div className={styles.contentHeaderText}>
            <h1 className={styles.pageTitle}>{page.title ?? form.title}</h1>
            {page.title && (
              <div className={styles.formSubtitle}>{form.title}</div>
            )}
          </div>
          {!isSinglePage && (
            <div className={styles.stepBadge}>
              <Badge appearance="outline" color="informative" shape="rounded">
                Step {pageIndex + 1} of {form.pages.length}
              </Badge>
            </div>
          )}
        </div>

        {/* Mobile progress bar — visible below 768px, stepper hidden */}
        {!isSinglePage && (
          <div className={styles.mobileProgress} aria-hidden="true">
            <span className={styles.mobileProgressLabel}>
              Step {pageIndex + 1} of {form.pages.length}{page.title ? ` — ${page.title}` : ""}
            </span>
            <div className={styles.mobileProgressTrack}>
              <div
                className={styles.mobileProgressFill}
                style={{ width: `${((pageIndex + 1) / form.pages.length) * 100}%` }}
              />
            </div>
          </div>
        )}

        {/* Info banner — first page only */}
        {pageIndex === 0 && form.description && (
          <MessageBar intent="info" className={styles.infoBanner}>
            <MessageBarBody>{form.description}</MessageBarBody>
          </MessageBar>
        )}

        {/* Fields */}
        <div className={styles.contentBody}>
          <div className={styles.fieldsInner}>
            {submitState.status === "error" && (
              <MessageBar intent="error">
                <MessageBarBody>{submitState.message}</MessageBarBody>
              </MessageBar>
            )}
            <div className={styles.fields}>
              {visibleFields.map(renderField)}
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className={styles.contentFooter}>
          <Button
            appearance="subtle"
            icon={<SaveRegular />}
            type="button"
            size="medium"
          >
            Save draft
          </Button>
          <div className={styles.footerRight}>
            {!isSinglePage && (
              <Button
                appearance="secondary"
                icon={<ChevronLeftRegular />}
                disabled={pageIndex === 0}
                onClick={goBack}
                type="button"
                size="medium"
              >
                Back
              </Button>
            )}
            {isLast ? (
              <Button
                appearance="primary"
                type="submit"
                disabled={submitState.status === "submitting"}
                size="medium"
              >
                {submitState.status === "submitting" ? "Submitting…" : "Submit form"}
              </Button>
            ) : (
              <Button
                appearance="primary"
                iconPosition="after"
                icon={<ChevronRightRegular />}
                type="button"
                onClick={goNext}
                size="medium"
              >
                Continue
              </Button>
            )}
          </div>
        </div>

      </div>
    </form>
  );
}

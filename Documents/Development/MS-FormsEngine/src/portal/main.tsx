import { createRoot } from "react-dom/client";
import { FormRenderer } from "../engine/FormRenderer";
import type { FormDefinition } from "../engine/schema";

async function loadAndRender(container: HTMLElement, formId: string): Promise<void> {
  // Power Pages: Dataverse Web API available at /_api/ with current user auth
  const res = await fetch(
    `/_api/fp_formdefinitions(${encodeURIComponent(formId)})?$select=fp_schemajson,fp_title`,
    { headers: { Accept: "application/json", "OData-MaxVersion": "4.0", "OData-Version": "4.0" } }
  );

  if (!res.ok) throw new Error(`Failed to load form (HTTP ${res.status})`);

  const data = (await res.json()) as { fp_schemajson: string };
  const form = JSON.parse(data.fp_schemajson) as FormDefinition;

  createRoot(container).render(<FormRenderer form={form} />);
}

const container = document.getElementById("fp-renderer");
if (container) {
  const formId = container.dataset.formId ?? "";
  if (formId) {
    loadAndRender(container, formId).catch((err: unknown) => {
      container.innerHTML = `<div style="color:#D13438;padding:1rem;font-family:'Segoe UI',sans-serif">Error: ${(err as Error).message}</div>`;
    });
  } else {
    container.innerHTML = `<div style="color:#D13438;padding:1rem;font-family:'Segoe UI',sans-serif">No form ID specified.</div>`;
  }
}

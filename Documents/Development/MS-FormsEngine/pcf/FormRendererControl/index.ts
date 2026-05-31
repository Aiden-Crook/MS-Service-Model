import { IInputs, IOutputs } from "./generated/ManifestTypes";
import * as React from "react";
import * as ReactDOM from "react-dom";
import { FormRenderer } from "../../src/engine/FormRenderer";
import { setApiBaseUrl } from "../../src/api-client";
import type { FormDefinition } from "../../src/engine/schema";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; form: FormDefinition }
  | { status: "error"; message: string };

function FormRendererHost(props: {
  formDefinitionId: string;
  baseUrl: string;
}): React.ReactElement {
  const [state, setState] = React.useState<LoadState>({ status: "loading" });

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `${props.baseUrl}/api/forms/${encodeURIComponent(props.formDefinitionId)}`
        );
        if (!res.ok) throw new Error(`Failed to load form (HTTP ${res.status})`);
        const form = (await res.json()) as FormDefinition;
        if (!cancelled) setState({ status: "ready", form });
      } catch (err) {
        if (!cancelled) setState({ status: "error", message: (err as Error).message });
      }
    })();
    return () => { cancelled = true; };
  }, [props.formDefinitionId, props.baseUrl]);

  if (state.status === "loading") {
    return React.createElement(
      "div",
      { style: { padding: "1rem", fontFamily: "Segoe UI, sans-serif", color: "#5F6B7A" } },
      "Loading form…"
    );
  }
  if (state.status === "error") {
    return React.createElement(
      "div",
      { style: { padding: "1rem", fontFamily: "Segoe UI, sans-serif", color: "#D13438" } },
      `Error: ${state.message}`
    );
  }
  return React.createElement(FormRenderer, { form: state.form });
}

export class FormRendererControl
  implements ComponentFramework.StandardControl<IInputs, IOutputs>
{
  private container!: HTMLDivElement;
  private notifyOutputChanged!: () => void;
  private submissionId: string | undefined;

  public init(
    context: ComponentFramework.Context<IInputs>,
    notifyOutputChanged: () => void,
    _state: ComponentFramework.Dictionary,
    container: HTMLDivElement
  ): void {
    this.container = container;
    this.notifyOutputChanged = notifyOutputChanged;
    this.renderReact(context);
  }

  public updateView(context: ComponentFramework.Context<IInputs>): void {
    this.renderReact(context);
  }

  private renderReact(context: ComponentFramework.Context<IInputs>): void {
    const formDefinitionId = context.parameters.formDefinitionId.raw ?? "";
    const baseUrl = (context.parameters.formEngineBaseUrl?.raw ?? "").replace(/\/$/, "");
    setApiBaseUrl(baseUrl);

    ReactDOM.render(
      React.createElement(FormRendererHost, { formDefinitionId, baseUrl }),
      this.container
    );
  }

  public getOutputs(): IOutputs {
    return { submissionId: this.submissionId };
  }

  public destroy(): void {
    ReactDOM.unmountComponentAtNode(this.container);
  }
}

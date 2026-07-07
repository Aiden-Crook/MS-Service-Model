import { IInputs, IOutputs } from "./generated/ManifestTypes";
import * as React from "react";
import * as ReactDOM from "react-dom";
import { FormRenderer } from "../../src/engine/FormRenderer";
import type { FormDefinition } from "../../src/engine/schema";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; form: FormDefinition }
  | { status: "error"; message: string };

function FormRendererHost({ state }: { state: LoadState }): React.ReactElement {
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
    this.render({ status: "loading" });
    void this.loadForm(context);
  }

  public updateView(context: ComponentFramework.Context<IInputs>): void {
    void this.loadForm(context);
  }

  private async loadForm(context: ComponentFramework.Context<IInputs>): Promise<void> {
    const id = context.parameters.formDefinitionId.raw ?? "";
    if (!id) return;
    try {
      const record = await context.webAPI.retrieveRecord(
        "fp_formdefinition",
        id,
        "?$select=fp_schemajson,fp_title"
      );
      const form = JSON.parse(record["fp_schemajson"] as string) as FormDefinition;
      this.render({ status: "ready", form });
    } catch (err) {
      this.render({ status: "error", message: (err as Error).message });
    }
  }

  private render(state: LoadState): void {
    ReactDOM.render(React.createElement(FormRendererHost, { state }), this.container);
  }

  public getOutputs(): IOutputs {
    return { submissionId: this.submissionId };
  }

  public destroy(): void {
    ReactDOM.unmountComponentAtNode(this.container);
  }
}

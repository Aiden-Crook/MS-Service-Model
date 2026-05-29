import { IInputs, IOutputs } from "./generated/ManifestTypes";
import * as React from "react";
import * as ReactDOM from "react-dom";

// Sprint 1 renders a placeholder. Sprint 5 replaces this with the full
// MS-FormsEngine renderer imported as a shared library.
function FormRendererPlaceholder(props: {
  formDefinitionId: string;
  onSubmit: (submissionId: string) => void;
}): React.ReactElement {
  return React.createElement(
    "div",
    {
      style: {
        padding: "1.5rem",
        fontFamily: "Segoe UI, sans-serif",
        border: "1px solid #D9DDE5",
        borderRadius: "4px",
        color: "#111827",
      },
    },
    React.createElement("p", null, `Form: ${props.formDefinitionId}`),
    React.createElement(
      "p",
      { style: { color: "#5F6B7A", fontSize: "0.875rem" } },
      "PCF scaffold active — Sprint 5 wires the full renderer."
    )
  );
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

    ReactDOM.render(
      React.createElement(FormRendererPlaceholder, {
        formDefinitionId,
        onSubmit: (id: string) => {
          this.submissionId = id;
          this.notifyOutputChanged();
          context.events.OnSubmit();
        },
      }),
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

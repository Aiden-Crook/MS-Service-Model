import { IInputs, IOutputs } from "./generated/ManifestTypes";
import * as React from "react";
import * as ReactDOM from "react-dom";
import { WorkflowBuilderApp } from "../../src/workflow/WorkflowBuilderApp";
import { setApiBaseUrl } from "../../src/api-client";

export class WorkflowBuilderControl
  implements ComponentFramework.StandardControl<IInputs, IOutputs>
{
  private container!: HTMLDivElement;

  public init(
    context: ComponentFramework.Context<IInputs>,
    _notifyOutputChanged: () => void,
    _state: ComponentFramework.Dictionary,
    container: HTMLDivElement
  ): void {
    this.container = container;
    this.renderReact(context);
  }

  public updateView(context: ComponentFramework.Context<IInputs>): void {
    this.renderReact(context);
  }

  private renderReact(context: ComponentFramework.Context<IInputs>): void {
    const baseUrl = (context.parameters.formEngineBaseUrl?.raw ?? "").replace(/\/$/, "");
    setApiBaseUrl(baseUrl);
    ReactDOM.render(React.createElement(WorkflowBuilderApp), this.container);
  }

  public getOutputs(): IOutputs {
    return {};
  }

  public destroy(): void {
    ReactDOM.unmountComponentAtNode(this.container);
  }
}

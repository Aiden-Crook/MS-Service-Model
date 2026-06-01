import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { FluentProvider } from "@fluentui/react-components";
import App from "./App";
import { navyTheme } from "./shell/theme";
import "./shell/global.css";
import { BuilderApp } from "./builder/BuilderApp";
import { WorkflowBuilderApp } from "./workflow/WorkflowBuilderApp";
import { AdminApp } from "./admin/AdminApp";

const path = window.location.pathname;

if (path.startsWith("/admin")) {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <AdminApp />
    </StrictMode>
  );
} else if (path.startsWith("/workflow")) {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <WorkflowBuilderApp />
    </StrictMode>
  );
} else if (path.startsWith("/builder")) {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <BuilderApp />
    </StrictMode>
  );
} else {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <FluentProvider theme={navyTheme}>
        <App />
      </FluentProvider>
    </StrictMode>
  );
}

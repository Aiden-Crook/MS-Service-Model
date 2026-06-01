import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

// Builds a self-contained IIFE bundle for embedding in Power Pages web templates.
// Output: solution/src/WebResources/fp_form_portal.js
// Deploy this file as a web resource (Script/JScript) in the Dataverse solution.
export default defineConfig({
  plugins: [react()],
  build: {
    lib: {
      entry: path.resolve(__dirname, "src/portal/main.tsx"),
      name: "FormsPortal",
      fileName: () => "fp_form_portal.js",
      formats: ["iife"],
    },
    outDir: "solution/src/WebResources",
    emptyOutDir: false,
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});

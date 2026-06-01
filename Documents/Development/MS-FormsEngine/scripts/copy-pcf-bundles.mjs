#!/usr/bin/env node
/**
 * Copies compiled PCF bundles from pcf/out/ into the solution Controls folder
 * so pac solution pack can include them.
 *
 * Run after: cd pcf && npm run build
 * Output expected at: pcf/out/controls/{ControlName}/
 */
import { cpSync, existsSync, mkdirSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const controls = [
  { name: "FormBuilderControl",    namespace: "FormsPlatform" },
  { name: "WorkflowBuilderControl", namespace: "FormsPlatform" },
  { name: "FormRendererControl",   namespace: "FormsPlatform" },
];

for (const { name, namespace } of controls) {
  const src = join(root, "pcf", "out", "controls", name);
  const dest = join(root, "solution", "src", "Controls", `${namespace}_${name}`);

  if (!existsSync(src)) {
    console.warn(`SKIP ${name} — build output not found at ${src}`);
    continue;
  }

  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
  console.log(`COPY ${name} → solution/src/Controls/${namespace}_${name}`);
}

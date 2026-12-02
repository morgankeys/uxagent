// Prints the class names and data attributes on a source file, so a port can match them.
// Usage: npx uxagent design-export port-report <component file>
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { extractContract } from "./components.mjs";

export function portReport(file) {
  const path = resolve(file);
  if (!existsSync(path)) {
    console.error(`No file at ${file}. Give the path of a component from the registry.`);
    return 2;
  }
  const contract = extractContract(readFileSync(path, "utf8"));
  console.log(`classes: ${[...contract.classes].join(" ") || "(none)"}`);
  console.log(`data: ${[...contract.dataAttrs].join(" ") || "(none)"}`);
  console.log("A port keeps these class names and data attributes, and adds no inline style or raw color.");
  return 0;
}

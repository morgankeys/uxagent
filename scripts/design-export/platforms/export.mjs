// Design system -> platform packages (Lovable, Replit, Bolt.new, v0, Figma Make).
// Deterministic. Reads the project's source files only to validate a component manifest that
// the skill has already written. Called by ../index.mjs.
//
// A package is written to <out>/<target>/. Only the target folders being written are replaced;
// nothing else in <out> is touched.

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { loadComponents } from "./components.mjs";
import { buildModel } from "./model.mjs";
import { TARGETS, renderArchives } from "./targets.mjs";
import { readGuidelines, tokenGroups } from "../design-md/read-docs.mjs";

export const PLATFORM_TARGETS = Object.fromEntries(Object.entries(TARGETS).map(([id, target]) => [id, target.title]));

// `targets` are platform ids (all five when empty). Throws an error with `code` 3 when there is
// nothing to export.
export function exportDesignSystem({ config, out, componentsDir, targets }) {
  const chosen = targets.length ? targets : Object.keys(TARGETS);
  for (const id of chosen) {
    if (!TARGETS[id]) throw new Error(`unknown target ${id}. Known: ${Object.keys(TARGETS).join(", ")}`);
  }
  const guidelines = readGuidelines(config);
  const groups = tokenGroups(config);
  const tokenCount = groups.reduce((n, group) => n + group.tokens.length, 0);
  if (!guidelines.length && !tokenCount) {
    const error = new Error("Nothing to export yet: every guideline is a stub and there are no tokens.");
    error.code = 3;
    throw error;
  }
  const loaded = loadComponents(config, componentsDir);
  const model = buildModel(config, loaded.components);
  model.warnings.push(...loaded.skipped.map((line) => `component skipped: ${line}`));
  const built = chosen.map((id) => ({ id, result: TARGETS[id].build(model) }));
  for (const { id, result } of built) {
    const dir = join(out, id);
    rmSync(dir, { recursive: true, force: true });
    for (const [path, content] of Object.entries(result.files)) {
      const file = join(dir, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, content);
    }
    for (const [name, bytes] of Object.entries(renderArchives(result.archives ?? []))) {
      writeFileSync(join(dir, name), bytes);
    }
  }
  return {
    dest: out,
    targets: chosen,
    warnings: model.warnings,
    components: loaded.components.map((component) => component.name),
    ported: loaded.components,
  };
}

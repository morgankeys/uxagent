// Design system -> platform packages (Lovable, Replit, Bolt.new, v0, Figma Make).
// Deterministic. Reads the project's source files only to validate a component manifest that
// the skill has already written. Called by ../index.mjs.
//
// A package is written to <out>/<target>/. Only the target folders being written are replaced;
// nothing else in <out> is touched.

import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { loadComponents } from "./components.mjs";
import { buildModel } from "./model.mjs";
import { TARGETS, renderArchives } from "./targets.mjs";
import { readGuidelines, tokenGroups } from "../design-md/read-docs.mjs";

// `targets` are platform ids (all five when empty). Throws an error with `code`
// "NOTHING_TO_EXPORT" when there is nothing to export (the command then exits 2).
//
// Each package is built and written on its own, so one that cannot be made (a prompt over
// its platform's limit, say) does not stop the others. The result names the ones written and
// the ones that failed: `failed` is a list of { id, message, kept }, where `kept` says that a
// package from an earlier export is still in the folder, untouched.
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
    error.code = "NOTHING_TO_EXPORT";
    throw error;
  }
  const loaded = loadComponents(config, componentsDir);
  const model = buildModel(config, loaded.components);
  model.warnings.push(...loaded.skipped.map((line) => `component skipped: ${line}`));
  const written = [];
  const failed = [];
  for (const id of chosen) {
    const dir = join(out, id);
    let replacing = false;
    try {
      const result = TARGETS[id].build(model);
      replacing = true;
      rmSync(dir, { recursive: true, force: true });
      for (const [path, content] of Object.entries(result.files)) {
        const file = join(dir, path);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, content);
      }
      for (const [name, bytes] of Object.entries(renderArchives(result.archives ?? []))) {
        writeFileSync(join(dir, name), bytes);
      }
      written.push(id);
    } catch (err) {
      failed.push({ id, message: err.message, kept: !replacing && existsSync(dir) });
    }
  }
  return {
    dest: out,
    targets: chosen,
    written,
    failed,
    warnings: model.warnings,
    components: loaded.components.map((component) => component.name),
    ported: loaded.components,
  };
}

// Inventory and component-manifest checks. The skill writes the manifest.
// This module only decides whether a port may be packaged.
import { existsSync, readFileSync } from "node:fs";
import { basename, join, resolve, sep } from "node:path";
import { readRegistry } from "uxagent/registry";
import { classLists } from "./class-lists.mjs";

// The registry's component rows, in registry order: { name, code }, where `code` is the list
// of paths in the row's Code cell, relative to the project root. `uxagent/registry` is the
// only parser of the registry, so a cell reads here as it reads in every other script:
// backticks dropped, several paths split, the template's placeholder row left out.
function inventory(config) {
  return (readRegistry(config.abs(config.paths.registry))?.rows ?? []).map(({ name, code }) => ({ name, code }));
}

// Where each registry row stands: "ported" (a port passed the checks), "ready" (its code
// exists, so an agent can port it), "missing" (none of its code paths exists), or "no code
// path". `code` is the paths to show: the ones that exist when the row is ready, all of them
// otherwise. Rows come in registry order.
export function componentStatus(config, ported) {
  const done = new Set(ported.map((component) => component.name));
  return inventory(config).map(({ name, code }) => {
    const found = code.filter((path) => existsSync(config.abs(path)));
    return {
      name,
      code: (found.length ? found : code).join(", "),
      state: done.has(name) ? "ported" : !code.length ? "no code path" : found.length ? "ready" : "missing",
    };
  });
}

// What a port has to keep from its source: the class names and the data attributes. Class
// names come from `class` and `className` attributes written as a string, and from the class
// lists handed to cn, cva, and the like (class-lists.mjs). A name with a `{…}` in it is built
// when the code runs, and is left out.
export function extractContract(text) {
  const classes = new Set();
  const dataAttrs = new Set();
  // The string runs to the quote that opened it, so `[&_svg:not([class*='size-'])]:size-4` is whole.
  const classPattern = /(?:class|className)\s*=\s*\{?\s*(["'`])((?:(?!\1).)*)\1/gs;
  const lists = [...[...text.matchAll(classPattern)].map((match) => match[2]), ...classLists(text)];
  for (const list of lists) {
    for (const token of list.split(/\s+/)) if (token && !token.includes("{") && !token.includes("}")) classes.add(token);
  }
  for (const match of text.matchAll(/\b(data-[a-zA-Z0-9-]+)/g)) dataAttrs.add(match[1]);
  return {
    classes,
    dataAttrs,
    inlineStyle: /\sstyle\s*=/.test(text) || /style\{\{/.test(text),
    hardcodedColor: /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/.test(text),
  };
}

function relTo(root, file) {
  const base = resolve(root);
  const abs = resolve(root, file);
  if (abs !== base && !abs.startsWith(base + sep)) return null;
  return abs;
}

// Returns { components, skipped }. A skipped entry names the check that failed.
// Valid ports are still returned when a sibling fails.
export function loadComponents(config, componentsDir) {
  const repoRoot = config.root;
  const manifestPath = join(componentsDir, "manifest.json");
  if (!existsSync(manifestPath)) return { components: [], skipped: [] };
  let manifest;
  try {
    manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
  } catch (err) {
    return { components: [], skipped: [`manifest.json: ${err.message}`] };
  }
  const byName = new Map(inventory(config).map((row) => [row.name, row]));
  const components = [];
  const skipped = [];
  for (const entry of manifest.components ?? []) {
    const reason = reject(repoRoot, componentsDir, entry, byName);
    if (reason) skipped.push(`${entry.name || "(unnamed)"}: ${reason}`);
    else components.push(accept(componentsDir, entry));
  }
  return { components, skipped };
}

function reject(repoRoot, componentsDir, entry, byName) {
  if (!entry.name || !entry.source || !entry.file) return "needs name, source, and file";
  const row = byName.get(entry.name);
  if (!row) return "not in the component inventory";
  const sourceAbs = relTo(repoRoot, entry.source);
  if (!sourceAbs || !existsSync(sourceAbs)) return `source not found: ${entry.source}`;
  if (row.code.length && !row.code.includes(entry.source)) {
    return row.code.length === 1
      ? `the registry's Code path is ${row.code[0]}; the manifest says ${entry.source}`
      : `the registry's Code paths are ${row.code.join(", ")}; the manifest says ${entry.source}`;
  }
  const portAbs = relTo(componentsDir, entry.file);
  if (!portAbs || !existsSync(portAbs)) return `port not found: ${entry.file}`;
  if (!entry.file.endsWith(".tsx")) return "port must be a .tsx file";
  const portText = readFileSync(portAbs, "utf8");
  if (!/export\s+default\b|\bas\s+default\b/.test(portText)) return "port needs a default export";
  const source = readFileSync(sourceAbs, "utf8");
  const port = portText;
  const cssAbs = entry.css ? relTo(componentsDir, entry.css) : null;
  const css = cssAbs && existsSync(cssAbs) ? readFileSync(cssAbs, "utf8") : "";
  if (entry.css && !css) return `css not found: ${entry.css}`;
  const fromSource = extractContract(source);
  const fromPort = extractContract(`${port}\n${css}`);
  if (fromPort.inlineStyle) return "port has an inline style";
  if (fromPort.hardcodedColor) return "port has a hardcoded color";
  for (const name of fromPort.classes) {
    if (!fromSource.classes.has(name)) return `class ${name} is not on the source`;
  }
  if (fromSource.classes.size && !fromPort.classes.size) return "port dropped the source class names";
  for (const name of fromPort.dataAttrs) {
    if (!fromSource.dataAttrs.has(name)) return `attribute ${name} is not on the source`;
  }
  if (fromSource.dataAttrs.size && ![...fromSource.dataAttrs].every((name) => fromPort.dataAttrs.has(name))) {
    return "port dropped a source data attribute";
  }
  return null;
}

function accept(componentsDir, entry) {
  return {
    name: entry.name,
    source: entry.source,
    file: basename(entry.file),
    code: readFileSync(join(componentsDir, entry.file), "utf8"),
    cssFile: entry.css ? basename(entry.css) : "",
    css: entry.css ? readFileSync(join(componentsDir, entry.css), "utf8") : "",
    summary: typeof entry.summary === "string" ? entry.summary : "",
    props: Array.isArray(entry.props) ? entry.props : [],
  };
}

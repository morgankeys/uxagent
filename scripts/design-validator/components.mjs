// Component checks: reads imports, never styles (contract: "Component checks" in
// design-in-code.md in agents/reference/). Two outputs:
// - `third-party-component` deviations: a component rendered from a package that is not
//   on `validate.components.allow`. They go to the backlog like any other deviation.
// - unregistered local components: component files in the source folder with no row in
//   the component registry. Printed for the skill; never in the backlog, never a failure.
// No parser: imports and tags are read with regular expressions over the source text,
// with comments blanked out. The contract lists what this cannot see.
import fs from 'node:fs';
import path from 'node:path';
import { isRegistered, readRegistry } from 'uxagent/registry';
import { isExempt } from './settings.mjs';

export const COMPONENT_RULE = 'third-party-component';

// Script files the scan reads, besides the component file types (`.svelte`, `.vue`,
// `.astro`, and any `validate.componentExtensions`).
export const SCRIPT_EXTENSIONS = ['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.mts', '.cts'];

// Script files that can hold a component of their own (the rest hold logic). These are
// also the files whose inline styles are read (inline-styles.mjs).
export const JSX_EXTENSIONS = ['.jsx', '.tsx'];

// The framework a project is built on is not a design-system choice. Its packages, and
// any subpath of them (`next/link`, `svelte/transition`), are never flagged.
export const FRAMEWORK_PACKAGES = [
  'react', 'react-dom', 'preact', 'solid-js', 'vue', 'svelte', 'astro', 'next', 'nuxt', '@sveltejs/kit',
];

// Specifier prefixes that are this codebase, not a package: path aliases most stacks set
// up out of the box, and package.json subpath imports.
const ALIAS_PREFIXES = ['$', '@/', '~/', '#'];

const SKIP_DIRS = new Set(['node_modules']);

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const posix = (p) => p.split(path.sep).join('/');
const lineAt = (text, index) => {
  let n = 1;
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) n++;
  return n;
};

// Every file under the source folders the scan reads, as absolute paths. `extensions`
// narrows it to some file types.
export function listSourceFiles(settings, extensions = [...SCRIPT_EXTENSIONS, ...Object.keys(settings.componentExtensions)]) {
  const wanted = new Set(extensions);
  const out = [];
  const walk = (dir) => {
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (e.name.startsWith('.')) continue;
      const abs = path.join(dir, e.name);
      const rel = posix(path.relative(settings.root, abs));
      if (settings.ignore.some((g) => path.matchesGlob(rel, g) || path.matchesGlob(`${rel}/`, g))) continue;
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) walk(abs);
      } else if (e.isFile() && wanted.has(path.extname(e.name).toLowerCase()) && !/\.d\.[mc]?ts$/i.test(e.name)) {
        out.push(abs);
      }
    }
  };
  for (const folder of settings.sourceFolders) walk(path.resolve(settings.root, folder));
  return [...new Set(out)].sort();
}

// Replaces JS comments with spaces (newlines kept, so offsets and lines stay put). Strings
// are kept as they are and only stop a `//` inside them from reading as a comment.
export function blankComments(text) {
  const out = text.split('');
  let i = 0;
  const n = text.length;
  while (i < n) {
    const c = text[i];
    const next = text[i + 1];
    if (c === '/' && next === '/') {
      while (i < n && text[i] !== '\n') out[i++] = ' ';
    } else if (c === '/' && next === '*') {
      out[i++] = ' ';
      out[i++] = ' ';
      while (i < n && !(text[i] === '*' && text[i + 1] === '/')) {
        if (text[i] !== '\n') out[i] = ' ';
        i++;
      }
      if (i < n) {
        out[i++] = ' ';
        out[i++] = ' ';
      }
    } else if (c === '"' || c === "'" || c === '`') {
      i++;
      while (i < n && text[i] !== c) {
        if (text[i] === '\\') i++;
        else if (text[i] === '\n' && c !== '`') break;
        i++;
      }
      i++;
    } else {
      i++;
    }
  }
  return out.join('');
}

const blank = (s) => s.replace(/[^\n]/g, ' ');

// The file's script code and its markup, both the same length as the file.
export function splitFile(text, kind) {
  if (kind === 'script') {
    const code = blankComments(text);
    return { code, markup: code };
  }
  const markup = text.replace(/<!--[\s\S]*?-->/g, blank);
  const keep = [];
  for (const m of markup.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    const start = m.index + m[0].indexOf('>') + 1;
    keep.push([start, start + m[1].length]);
  }
  if (kind === 'astro' && markup.trimStart().startsWith('---')) {
    const fm = /^\s*---[^\n]*\n([\s\S]*?)^---/m.exec(markup);
    if (fm) {
      const start = fm.index + fm[0].indexOf('\n') + 1;
      keep.push([start, start + fm[1].length]);
    }
  }
  let code = blank(markup);
  for (const [a, b] of keep) code = code.slice(0, a) + blankComments(markup.slice(a, b)) + code.slice(b);
  return { code, markup };
}

// Static imports with their value bindings (type-only imports and bindings left out).
// Each: { specifier, index, bindings: [{ local, imported }] }.
export function readImports(code) {
  const out = [];
  const re = /(?<![\w$.])import\s+(?!\()([^;'"`]*?)\s*\bfrom\s*(['"])([^'"\n]+)\2/g;
  for (const m of code.matchAll(re)) {
    let clause = m[1].trim();
    if (/^type\s/.test(clause)) continue;
    const bindings = [];
    const ns = /\*\s*as\s+([\w$]+)/.exec(clause);
    if (ns) bindings.push({ local: ns[1], imported: '*' });
    const named = /\{([^}]*)\}/.exec(clause);
    if (named) {
      for (const part of named[1].split(',')) {
        const p = part.trim();
        if (!p || /^type\s/.test(p)) continue;
        const [imported, local = imported] = p.split(/\s+as\s+/).map((s) => s.trim().replace(/^['"]|['"]$/g, ''));
        bindings.push({ local, imported });
      }
    }
    clause = clause.replace(/\{[^}]*\}/, '').replace(/\*\s*as\s+[\w$]+/, '');
    const def = /^\s*([\w$]+)/.exec(clause);
    if (def) bindings.push({ local: def[1], imported: 'default' });
    out.push({ specifier: m[3], index: m.index, bindings });
  }
  return out;
}

// `@scope/name/sub` -> `@scope/name`; `name/sub` -> `name`.
export function packageName(specifier) {
  const parts = specifier.split('/');
  return specifier.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

// True when an allowlist entry covers the package: `name` covers the package (and so any
// subpath import of it); `prefix/*` covers `prefix` and every package under it, such as a
// whole scope (`@radix-ui/*`).
export function allowed(pkg, allow) {
  return allow.some((entry) => {
    if (entry.endsWith('/*')) {
      const prefix = entry.slice(0, -2);
      return pkg === prefix || pkg.startsWith(`${prefix}/`);
    }
    return pkg === entry;
  });
}

// What the project itself says is this codebase, for the files of one app (`folder`, from
// the project root): tsconfig/jsconfig path aliases, and workspace or file dependencies in
// package.json. Read from every folder from the app's up to the project root, so an app in
// a monorepo or a prototype workspace has its own, and the root's still count. In each
// folder: every `tsconfig*.json` and `jsconfig*.json` (a Vite project keeps its paths in
// `tsconfig.app.json`), and the configs they list under `references`.
export function readProjectContext(root, folder = '.') {
  const top = path.resolve(root);
  const dirs = [];
  for (let dir = path.resolve(top, folder); ; dir = path.dirname(dir)) {
    dirs.push(dir);
    if (dir === top || path.dirname(dir) === dir) break;
  }
  if (!dirs.includes(top)) dirs.push(top);

  const aliases = new Set();
  const seen = new Set();
  const readConfig = (file, depth = 0) => {
    if (seen.has(file) || depth > 8) return;
    seen.add(file);
    const json = readJsonc(file);
    for (const key of Object.keys(json?.compilerOptions?.paths ?? {})) aliases.add(key);
    for (const ref of Array.isArray(json?.references) ? json.references : []) {
      if (typeof ref?.path !== 'string') continue;
      // A reference names a config file, or a folder with a tsconfig.json.
      const target = path.resolve(path.dirname(file), ref.path);
      readConfig(/\.json$/i.test(target) ? target : path.join(target, 'tsconfig.json'), depth + 1);
    }
  };
  const local = new Set();
  for (const dir of dirs) {
    let names = [];
    try {
      names = fs.readdirSync(dir).filter((n) => /^(tsconfig|jsconfig)(\..+)?\.json$/.test(n)).sort();
    } catch {
      // No such folder: nothing to read.
    }
    for (const name of names) readConfig(path.join(dir, name));
    const pkg = readJsonc(path.join(dir, 'package.json'));
    if (typeof pkg?.name === 'string') local.add(pkg.name);
    for (const field of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
      for (const [name, version] of Object.entries(pkg?.[field] ?? {})) {
        if (typeof version === 'string' && /^(workspace|file|link|portal):/.test(version)) local.add(name);
      }
    }
  }
  return { aliases: [...aliases], localPackages: local };
}

// JSON with comments and trailing commas (tsconfig.json). Undefined when missing or unreadable.
function readJsonc(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
  try {
    return JSON.parse(blankComments(text).replace(/,(\s*[}\]])/g, '$1'));
  } catch {
    return undefined;
  }
}

// 'local', 'framework', or the package name.
export function sourceOf(specifier, context) {
  if (specifier.startsWith('.') || specifier.startsWith('/')) return 'local';
  if (ALIAS_PREFIXES.some((p) => specifier.startsWith(p))) return 'local';
  if (/^[a-z][a-z0-9+.-]*:/i.test(specifier)) return 'framework'; // node:, astro:, virtual:
  for (const key of context.aliases) {
    if (key.endsWith('*') ? specifier.startsWith(key.slice(0, -1)) : specifier === key) return 'local';
  }
  const pkg = packageName(specifier);
  if (context.localPackages.has(pkg)) return 'local';
  if (FRAMEWORK_PACKAGES.includes(pkg)) return 'framework';
  return pkg;
}

// True when the markup renders the binding as an element: `<Name`, `<Name.Part`, or for
// any binding `<name.Part`; in Vue templates also the kebab-case `<my-name`.
export function rendersAsTag(markup, local, { vue = false } = {}) {
  const before = '(?<![\\w$.])<';
  if (/^[A-Z]/.test(local)) {
    if (new RegExp(`${before}${esc(local)}(?=[\\s/>.])`).test(markup)) return true;
    const kebab = local.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
    if (vue && kebab.includes('-') && new RegExp(`${before}${esc(kebab)}(?=[\\s/>])`).test(markup)) return true;
    return false;
  }
  return new RegExp(`${before}${esc(local)}\\.[A-Za-z]`).test(markup);
}

const fileKind = (settings, ext) => {
  const framework = settings.componentExtensions[ext];
  if (!framework) return 'script';
  return framework;
};

const describe = ({ local, imported }) =>
  imported === 'default' || imported === '*' || imported === local ? `\`${local}\`` : `\`${imported}\` as \`${local}\``;

// The `third-party-component` deviations in one file's text.
export function componentFindings(text, { rel, kind, context, allow }) {
  const { code, markup } = splitFile(text, kind === 'script' ? 'script' : kind);
  const out = [];
  const seen = new Set();
  for (const imp of readImports(code)) {
    const from = sourceOf(imp.specifier, context);
    if (from === 'local' || from === 'framework' || allowed(from, allow)) continue;
    for (const b of imp.bindings) {
      if (/Provider$/.test(b.local)) continue;
      if (!rendersAsTag(markup, b.local, { vue: kind === 'vue' })) continue;
      const detail = `${describe(b)} from \`${imp.specifier}\` is a component from a package that is not on \`validate.components.allow\`.`;
      if (seen.has(detail)) continue;
      seen.add(detail);
      const component = b.imported === 'default' || b.imported === '*' ? b.local : b.imported;
      out.push({ file: rel, line: lineAt(code, imp.index), rule: COMPONENT_RULE, detail, package: from, component });
    }
  }
  return out;
}

// The local component's name, or undefined when the file is not a component file:
// a component file type, or `.jsx`/`.tsx`, named in PascalCase (`index` takes its folder's name).
export function localComponentName(settings, file) {
  const ext = path.extname(file).toLowerCase();
  if (!settings.componentExtensions[ext] && !JSX_EXTENSIONS.includes(ext)) return undefined;
  let name = path.basename(file, path.extname(file));
  if (name === 'index') name = path.basename(path.dirname(file));
  return /^[A-Z][A-Za-z0-9]*$/.test(name) ? name : undefined;
}

// Runs both component checks over the source folders.
export function scanComponents(settings) {
  // Each file is read with the context of the app whose folder it is in (the deepest one).
  const folders = [...settings.sourceFolders].sort((a, b) => b.length - a.length);
  const contexts = new Map();
  const contextOf = (rel) => {
    const folder = folders.find((f) => f === '.' || rel === f || rel.startsWith(`${f}/`)) ?? '.';
    if (!contexts.has(folder)) contexts.set(folder, readProjectContext(settings.root, folder));
    return contexts.get(folder);
  };
  const registry = readRegistry(settings.registryPath);
  const deviations = [];
  const unregistered = [];
  for (const file of listSourceFiles(settings)) {
    const rel = posix(path.relative(settings.root, file));
    const ext = path.extname(file).toLowerCase();
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    if (!isExempt(settings, rel, COMPONENT_RULE)) {
      deviations.push(...componentFindings(text, { rel, kind: fileKind(settings, ext), context: contextOf(rel), allow: settings.componentAllow }));
    }
    const name = localComponentName(settings, file);
    if (name && !isRegistered(registry, { name, file: rel })) {
      unregistered.push({ name, file: rel });
    }
  }
  return { deviations, unregistered, registryFound: Boolean(registry) };
}

// The two lists as data, for `design-validator --components-json` and the scripts that
// read it (design-add-components): the local components with no registry row, and the
// packages whose components are rendered without being on `validate.components.allow`.
export function componentReport(settings, scan = scanComponents(settings)) {
  const packages = new Map();
  for (const d of scan.deviations) {
    const entry = packages.get(d.package) ?? { package: d.package, components: new Set(), files: new Set() };
    entry.components.add(d.component);
    entry.files.add(d.file);
    packages.set(d.package, entry);
  }
  return {
    registry: { path: posix(path.relative(settings.root, settings.registryPath)), found: scan.registryFound },
    allow: settings.componentAllow,
    unregistered: scan.unregistered,
    packages: [...packages.values()]
      .map((e) => ({ package: e.package, components: [...e.components].sort(), files: [...e.files].sort() }))
      .sort((a, b) => a.package.localeCompare(b.package)),
  };
}

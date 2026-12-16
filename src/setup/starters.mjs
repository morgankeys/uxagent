// Starter design systems: `starters/<name>/` in the package, each described by its
// `starter.json`. Setup reads the list from there, so a new starter is a new folder and no
// change to setup.
//
// A starter is a one-time scaffold. Setup applies it on the run that chooses it: it fills
// in the config settings the starter needs and seeds the starter's files. From then on
// every file is the project's, `starter` in the config records what was applied, and
// setup refuses to apply a starter again.
//
// starter.json:
//   name      the folder's name, and what `--starter` takes
//   title     how a person calls it ("shadcn/ui")
//   summary   one line for the question
//   config    settings it fills in under the config's own keys (`tokens`, `validate`, …)
//   seeds     a folder of files that mirrors project paths, written with the default
//             layout (`seeds/design-system/starter.md`); seeded like setup's own seeds,
//             and in place of setup's own seed at the same path
//   figma     its Figma file and that file's sha256 (setup downloads it: UXA-23)
//   stacks    how its components get into code, when it has a choice (`--starter-stack`):
//             `default` and `none`, each with a `summary`, and optionally `config`
//             (settings that take the place of the starter's own), `seeds` (more files,
//             like the starter's), and `react` (a folder with `stack.json`, the component
//             files in `files/`, and `templates/`; see "Starters" in docs/architecture.md)
import fs from 'node:fs';
import path from 'node:path';
import { projectPath } from '../config/load.mjs';
import { PKG_ROOT, VERSION, listFiles } from './reference.mjs';

export const STARTERS_DIR = path.join(PKG_ROOT, 'starters');
export const NO_STARTER = 'none';
export const STACK_NAMES = ['default', 'none'];

export class StarterError extends Error {}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// Every starter in `dir`, sorted by name. A starter.json that is not as described above is
// an error in the package, so it throws rather than leaving the starter out quietly.
export function listStarters(dir = STARTERS_DIR) {
  if (!fs.existsSync(dir)) return [];
  const starters = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const folder = path.join(dir, entry.name);
    const file = path.join(folder, 'starter.json');
    if (!fs.existsSync(file)) continue;
    let manifest;
    try {
      manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      throw new StarterError(`starters/${entry.name}/starter.json is not valid JSON: ${err.message}`);
    }
    const problem = checkManifest(manifest, entry.name, folder);
    if (problem) throw new StarterError(`starters/${entry.name}/starter.json: ${problem}`);
    starters.push({ ...manifest, config: manifest.config ?? {}, dir: folder });
  }
  return starters.sort((a, b) => a.name.localeCompare(b.name));
}

function checkManifest(manifest, folderName, folder) {
  if (!isObject(manifest)) return 'must hold a JSON object.';
  if (manifest.name !== folderName) return `\`name\` must be \`${folderName}\`, the starter's folder.`;
  if (!/^[a-z][a-z0-9-]*$/.test(manifest.name) || manifest.name === NO_STARTER) return `\`name\` must be lowercase letters, digits, and dashes, and not \`${NO_STARTER}\`.`;
  for (const key of ['title', 'summary']) {
    if (typeof manifest[key] !== 'string' || !manifest[key].trim()) return `\`${key}\` must be text.`;
  }
  if (manifest.config !== undefined && !isObject(manifest.config)) return '`config` must be an object.';
  if (manifest.config?.starter !== undefined) return '`config` must not set `starter`: setup records that itself.';
  if (manifest.seeds !== undefined) {
    if (typeof manifest.seeds !== 'string') return '`seeds` must be a folder in the starter, for example "seeds/".';
    const seeds = path.resolve(folder, manifest.seeds);
    if (!seeds.startsWith(`${folder}${path.sep}`) || !fs.existsSync(seeds) || !fs.statSync(seeds).isDirectory()) return `\`seeds\` names \`${manifest.seeds}\`, which is not a folder in the starter.`;
  }
  if (manifest.stacks !== undefined) {
    if (!isObject(manifest.stacks)) return '`stacks` must be an object.';
    for (const [name, stack] of Object.entries(manifest.stacks)) {
      if (!STACK_NAMES.includes(name)) return `\`stacks\` has \`${name}\`. The stacks are ${STACK_NAMES.map((n) => `\`${n}\``).join(' and ')}.`;
      if (!isObject(stack) || typeof stack.summary !== 'string' || !stack.summary.trim()) return `\`stacks.${name}\` needs a \`summary\`.`;
      if (stack.config !== undefined && !isObject(stack.config)) return `\`stacks.${name}.config\` must be an object.`;
      for (const key of ['seeds', 'react']) {
        if (stack[key] === undefined) continue;
        const dir = path.resolve(folder, stack[key]);
        if (!dir.startsWith(`${folder}${path.sep}`) || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return `\`stacks.${name}.${key}\` names \`${stack[key]}\`, which is not a folder in the starter.`;
      }
      if (stack.react !== undefined && !fs.existsSync(path.resolve(folder, stack.react, 'stack.json'))) return `\`stacks.${name}.react\` has no stack.json.`;
    }
  }
  return null;
}

// The starter `--starter` names, or null for `none`. Throws a StarterError naming the
// starters there are.
export function findStarter(name, starters) {
  if (name === NO_STARTER) return null;
  const starter = starters.find((s) => s.name === name);
  if (!starter) throw new StarterError(`\`--starter\` takes ${[...starters.map((s) => `\`${s.name}\``), `\`${NO_STARTER}\``].join(', ')}, not \`${name}\`.`);
  return starter;
}

// The choices of the starter question.
export const starterChoices = (starters) => [
  ...starters.map((s) => ({ value: s.name, label: `${s.title}: ${s.summary}` })),
  { value: NO_STARTER, label: 'No starter. Use your own design system, or start one later.' },
];

// The starter's files, as project path -> absolute source.
export function starterSeeds(starter, paths) {
  const seeds = new Map();
  if (!starter?.seeds) return seeds;
  const from = path.resolve(starter.dir, starter.seeds);
  for (const rel of listFiles(from)) seeds.set(projectPath(paths, rel), path.join(from, rel));
  return seeds;
}

// Why a starter can't be applied to this project any more, or null when it can. A starter
// is for a project with no design system: once one is recorded, or tokens are here, it
// would only write over the project's own choices.
export function starterRefusal(config) {
  const why = 'A starter is only applied to a project that has none, and only once.';
  if (config.raw.starter) return `This project already has a design system: it was started from the \`${config.raw.starter.name}\` starter. ${why}`;
  const tokens = config.abs(config.paths.tokens);
  const exported = fs.existsSync(tokens) && fs.readdirSync(tokens).some((name) => name.toLowerCase().endsWith('.zip'));
  if (exported || fs.existsSync(config.abs(config.tokens.css))) return `This project already has a design system: it has tokens in ${config.paths.tokens}/. ${why}`;
  return null;
}

// `over` on top of `base`, key by key: a value in `over` wins, null included.
function overlay(base, over) {
  const out = structuredClone(base);
  for (const [key, value] of Object.entries(over)) out[key] = isObject(value) && isObject(out[key]) ? overlay(out[key], value) : structuredClone(value);
  return out;
}

// A value the project has not set: what a new config holds until somebody decides.
const unset = (value) => value === undefined || value === null || (Array.isArray(value) && !value.length);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Fills the starter's settings into a raw config and records the starter. The project's
// own settings win: a value it has set is kept, and listed in what this returns, as
// `{ key, kept, starter }`. A list the project has started is added to, not replaced.
// `raw` is changed in place.
// `stack` is the stack chosen (`--starter-stack`), when the starter has a choice: its
// settings take the place of the starter's own, and it is recorded too.
export function applyStarterConfig(raw, starter, stack = null) {
  const kept = [];
  const fill = (target, wanted, where) => {
    for (const [key, value] of Object.entries(wanted)) {
      const at = where ? `${where}.${key}` : key;
      const current = target[key];
      if (isObject(value)) {
        if (current === undefined || current === null) target[key] = structuredClone(value);
        else if (isObject(current)) fill(current, value, at);
        else kept.push({ key: at, kept: current, starter: value });
      } else if (unset(current)) {
        target[key] = structuredClone(value);
      } else if (Array.isArray(value) && Array.isArray(current)) {
        for (const item of value) if (!current.some((c) => same(c, item))) current.push(structuredClone(item));
      } else if (!same(current, value)) {
        kept.push({ key: at, kept: current, starter: value });
      }
    }
  };
  fill(raw, overlay(starter.config, stack ? starter.stacks[stack].config ?? {} : {}), '');
  raw.starter = { name: starter.name, version: VERSION, ...(stack ? { stack } : {}) };
  return kept;
}

// What setup says about a starter it applied.
export function starterLines(starter, kept) {
  const lines = [`Started the design system from the ${starter.title} starter. Its files are this project's now: change them as you like. Setup never applies a starter again.`];
  for (const k of kept) {
    lines.push(`  Kept this project's \`${k.key}\` (${JSON.stringify(k.kept)}). The starter would set ${JSON.stringify(k.starter)}.`);
  }
  return lines;
}

// ---- the stack --------------------------------------------------------------------------

// The choices of the stack question, or none when the starter has no choice to make.
export const stackChoices = (starter) => STACK_NAMES
  .filter((name) => starter.stacks?.[name])
  .map((name) => ({ value: name, label: starter.stacks[name].summary }));

// A template of a starter's stack: `{{name}}` is replaced, and
// `/* if:flag */ … /* else */ … /* endif */` keeps one side. stack-setup renders the same
// templates with its own copy of this.
export function renderTemplate(text, vars = {}, flags = {}) {
  return text
    .replace(/^\/\* if:(\w+) \*\/\n([\s\S]*?)(?:^\/\* else \*\/\n([\s\S]*?))?^\/\* endif \*\/\n/gm, (_, flag, yes, no = '') => (flags[flag] ? yes : no))
    .replace(/\{\{(\w+)\}\}/g, (match, name) => vars[name] ?? match);
}

// The stack folder of a starter's `default` stack: its stack.json, with where it is.
export function reactStack(starter) {
  const rel = starter.stacks?.default?.react;
  if (!rel) return null;
  const dir = path.resolve(starter.dir, rel);
  return { ...JSON.parse(fs.readFileSync(path.join(dir, 'stack.json'), 'utf8')), dir };
}

const posixRel = (from, to) => path.posix.relative(from, to) || '.';
const pascal = (name) => name.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join('');

// The registry, `design-system/guidelines/components.md`, with a row for every component
// of the starter in place of the template's placeholder row. `code` names each one's file,
// or nothing when there is no code yet; `described` says whether a generic description is
// in `design-system/components/`.
function registry(components, { code, described }) {
  const template = fs.readFileSync(path.join(PKG_ROOT, 'templates/design-system/guidelines/components.md'), 'utf8');
  const rows = components.map((name) => `| ${[pascal(name), '', code ? `\`${code(name)}\`` : '', '', '', described ? `Described in \`design-system/components/${name}.md\`` : ''].join(' | ')} |`.replace(/ {2,}/g, ' '));
  return template.replace(/^\| <Name> \|.*\n/m, `${rows.join('\n')}\n`);
}

// The files a starter's stack adds, as project path -> absolute source, or { bytes } for a
// file rendered here. On the run that applies the starter only, like its other files.
//   none      its seeds (a description of each component), and a registry row for each
//   default   in Production mode, the component files, helpers, components.json, and the
//             global stylesheet, in the app; and a registry row for each, with its file.
//             In Prototype mode, only the registry: `stack-setup` puts the components in
//             each React prototype it adds.
export function stackSeeds(starter, stack, config) {
  const seeds = new Map();
  if (!stack || !starter.stacks?.[stack]) return seeds;
  const { paths } = config;
  const chosen = starter.stacks[stack];
  if (chosen.seeds) {
    const from = path.resolve(starter.dir, chosen.seeds);
    for (const rel of listFiles(from)) seeds.set(projectPath(paths, rel), path.join(from, rel));
  }
  const react = reactStack(starter);
  const components = react?.components ?? [];
  const registryPath = projectPath(paths, 'design-system/guidelines/components.md');
  if (stack === 'none') {
    seeds.set(registryPath, { bytes: Buffer.from(registry(components, { described: Boolean(chosen.seeds) })) });
    return seeds;
  }
  if (config.mode !== 'production' || !react) {
    seeds.set(registryPath, { bytes: Buffer.from(registry(components, {})) });
    return seeds;
  }
  // In Production mode the app is the codebase: its `path` holds what shadcn keeps in
  // `src/`, and the folder above it what shadcn keeps at the root (components.json).
  const app = config.apps[0].path;
  const appRoot = path.posix.dirname(app);
  const place = (rel) => (rel.startsWith('src/') ? `${app}/${rel.slice(4)}` : path.posix.join(appRoot, rel));
  for (const rel of listFiles(path.join(react.dir, 'files'))) seeds.set(place(rel), path.join(react.dir, 'files', rel));
  const css = `${app}/index.css`;
  const vars = { css: posixRel(appRoot, css), theme: posixRel(path.posix.dirname(css), config.tokens.css) };
  const flags = { theme: fs.existsSync(config.abs(config.tokens.css)) };
  const render = (name) => ({ bytes: Buffer.from(renderTemplate(fs.readFileSync(path.join(react.dir, 'templates', name), 'utf8'), vars, flags)) });
  seeds.set(path.posix.join(appRoot, 'components.json'), render('components.json'));
  seeds.set(css, render('index.css'));
  seeds.set(registryPath, { bytes: Buffer.from(registry(components, { code: (name) => `${app}/components/ui/${name}.tsx` })) });
  return seeds;
}

// The settings a stack needs that depend on the project: in Production mode, the default
// stack's global stylesheet is the app's, and the app is TypeScript styled with Tailwind.
// `raw` is changed in place, filling only what is unset.
export function applyStackPaths(raw, starter, stack) {
  if (stack !== 'default' || raw.mode !== 'production' || !reactStack(starter) || !raw.apps?.[0]) return;
  const app = raw.apps[0];
  raw.validate ??= {};
  raw.validate.globalStylesheets ??= [];
  const css = `${app.path}/index.css`;
  if (!raw.validate.globalStylesheets.includes(css)) raw.validate.globalStylesheets.push(css);
  app.stack ??= {};
  app.stack.language ??= 'typescript';
  app.stack.styling ??= 'tailwind';
}

// The command that adds the default stack's packages, for setup to print in Production
// mode. It doesn't run it: the app's framework isn't there yet in a bare folder.
export function stackPackages(starter) {
  const react = reactStack(starter);
  return react ? Object.entries(react.dependencies).map(([name, version]) => `${name}@${version}`) : [];
}

// Applies a starter, and the stack chosen for it, to a raw config. Returns the settings the
// project kept over the starter's.
export function applyStarter(raw, starter, stack) {
  if (!starter) return [];
  const kept = applyStarterConfig(raw, starter, stack);
  applyStackPaths(raw, starter, stack);
  return kept;
}

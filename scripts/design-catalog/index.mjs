// `npx uxagent design-catalog`: the component inventory the catalog skill works from.
// Reads the component registry and each app's folder, and reports which components are
// registered, which have a story, which do not, and which are not registered at all. It
// changes nothing. Setting up Storybook and writing stories stay with the agent (the
// design-catalog skill).
//
// Script contract: exports `cli(argv)` and returns an exit code. Imports only `node:`
// built-ins, files in this folder, `uxagent/config`, and `uxagent/registry`.
//   0  done
//   1  --check, and a registered component has no story
//   2  the command could not run: bad options, no project
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ConfigError, findRoot, loadConfig } from 'uxagent/config';
import { readRegistry } from 'uxagent/registry';

const HELP = `Usage: npx uxagent design-catalog [--app <name>] [--check]

The component inventory: reads the component registry
(design-system/guidelines/components.md) and each app's folder, and lists

  - registered components with a story file next to them, and whether the registry
    records the story id;
  - registered components with no story yet;
  - component files that are not in the registry;
  - registry rows whose code path does not exist, and rows with no code path.

It also says whether the app's workbench commands (\`stories\`, \`stories-build\`) are
wired. It changes nothing.

A registered component is a registry row whose code path exists, whatever the file is
called (button.tsx counts as much as Button.tsx). A file that is not in the registry is
taken for a component when it is a .svelte, .vue, or .astro file (plus any extension in
\`validate.componentExtensions\`), or a .jsx or .tsx file, named in PascalCase; an
index file takes its folder's name. A story is <Name>.stories.<ext> next to the file,
named after the component or after the file (button.stories.tsx).

  --app <name>   Only this app's folder.
  --check        Exit 1 when a registered component with code has no story.
  -h, --help     Show this help.`;

const DEFAULT_COMPONENT_EXTENSIONS = ['.svelte', '.vue', '.astro'];
const JSX_EXTENSIONS = ['.jsx', '.tsx'];
const SKIP_DIRS = new Set(['node_modules']);
const STORY = /\.stories\.[A-Za-z0-9]+$/;
const posix = (p) => p.split(path.sep).join('/');
const inFolder = (rel, folder) => folder === '.' || rel === folder || rel.startsWith(`${folder}/`);

function componentExtensions(validate) {
  const extra = Object.keys(validate?.componentExtensions ?? {}).map((e) => `.${e.replace(/^\./, '')}`.toLowerCase());
  return new Set([...DEFAULT_COMPONENT_EXTENSIONS, ...JSX_EXTENSIONS, ...extra]);
}

// The component's name, or undefined when the file is not a component file.
export function componentName(file, extensions) {
  const ext = path.extname(file).toLowerCase();
  if (!extensions.has(ext) || STORY.test(file) || /\.figma\.[a-z]+$/i.test(file)) return undefined;
  let name = path.basename(file, path.extname(file));
  if (name === 'index') name = path.basename(path.dirname(file));
  return /^[A-Z][A-Za-z0-9]*$/.test(name) ? name : undefined;
}

// Every file under `folder` (root-relative), as root-relative paths, honouring the ignore globs.
function listFiles(root, folder, ignore) {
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
      const rel = posix(path.relative(root, abs));
      if (ignore.some((g) => path.matchesGlob(rel, g) || path.matchesGlob(`${rel}/`, g))) continue;
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) walk(abs);
      } else if (e.isFile()) out.push(rel);
    }
  };
  walk(path.resolve(root, folder));
  return out;
}

const pascal = (s) => s.split(/[^A-Za-z0-9]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('');

// The story file for a component, or null. It is beside the component's file (or in the
// component's folder, when the registry names a folder), and named after the component,
// after the file (button.stories.tsx), after the file in PascalCase
// (AlertDialog.stories.tsx beside alert-dialog.tsx), or, for an index file, after its
// folder. The folder is read as it is, so a story is found wherever the registry points.
function storyFor(root, rel, name, isFolder = false) {
  const dir = isFolder ? rel : path.posix.dirname(rel);
  const base = isFolder ? 'index' : path.posix.basename(rel).replace(/\.[^.]+$/, '');
  const own = base === 'index' ? path.posix.basename(dir) : base;
  const stems = new Set([name, base, own, pascal(own)]);
  let entries;
  try {
    entries = fs.readdirSync(path.resolve(root, dir)).sort();
  } catch {
    return null;
  }
  const story = entries.find((f) => STORY.test(f) && stems.has(f.replace(STORY, '')));
  return story ? path.posix.join(dir, story) : null;
}

// What a path in a Code cell names: { file } for a file, or for a folder its index file
// when it has one and { file, isFolder } when it has none. Null when nothing is there.
function codeTarget(root, cell, extensions) {
  const rel = path.posix.normalize(cell).replace(/\/$/, '');
  let stat;
  try {
    stat = fs.statSync(path.resolve(root, rel));
  } catch {
    return null;
  }
  if (!stat.isDirectory()) return { file: rel };
  const index = fs.readdirSync(path.resolve(root, rel)).sort().find((f) => /^index\.[^.]+$/.test(f) && extensions.has(path.extname(f).toLowerCase()));
  return index ? { file: `${rel}/${index}` } : { file: rel, isFolder: true };
}

// The inventory for the selected apps.
export function inventory(config, apps) {
  const registry = readRegistry(config.abs(config.paths.registry));
  const rows = registry?.rows ?? [];
  const extensions = componentExtensions(config.validate);
  const ignore = Array.isArray(config.validate.ignore) ? config.validate.ignore : config.validate.ignore ? [config.validate.ignore] : [];
  const files = [...new Set(apps.flatMap((a) => listFiles(config.root, a.path, ignore)))].sort();

  // A code path is this run's when it is in a selected app's folder. With every app
  // selected, so is a path outside them all (a shared folder beside the apps), so that no
  // row goes unlisted.
  const all = apps.length === config.apps.length;
  const mine = (rel) => all || apps.some((a) => inFolder(rel, a.path));

  // By file, so a file the registry names and the folder scan finds is listed once.
  const byFile = new Map();
  // Registered: the registry says what a component is, so its file's name and extension
  // are not checked (the shadcn starter's files are button.tsx, alert-dialog.tsx).
  for (const row of rows) {
    for (const cell of row.code.filter(mine)) {
      const target = codeTarget(config.root, cell, extensions);
      if (target && !byFile.has(target.file)) byFile.set(target.file, { name: row.name, file: target.file, row, story: storyFor(config.root, target.file, row.name, target.isFolder) });
    }
  }
  // The rest of the apps' files: only a name can say which of them are components.
  for (const rel of files) {
    const name = componentName(rel, extensions);
    if (!name || byFile.has(rel)) continue;
    const row = rows.find((r) => r.name.toLowerCase() === name.toLowerCase());
    byFile.set(rel, { name, file: rel, row: row ?? null, story: storyFor(config.root, rel, name) });
  }
  const components = [...byFile.values()].sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
  const listed = new Set(components.filter((c) => c.row).map((c) => c.row));
  const missingCode = rows.filter((r) => r.code.some(mine) && !listed.has(r) && !r.code.some((c) => fs.existsSync(config.abs(c))));
  const noCode = all ? rows.filter((r) => !r.code.length) : [];
  return { registryFound: Boolean(registry), components, missingCode, noCode };
}

export async function cli(argv = [], io = {}) {
  const say = io.out ?? ((s) => console.log(s));
  const warn = io.err ?? ((s) => console.error(s));
  let args;
  try {
    args = parseArgs({ args: argv, options: { app: { type: 'string' }, check: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
  } catch (err) {
    warn(`design-catalog: ${err.message}\nRun \`npx uxagent design-catalog --help\` for the options.`);
    return 2;
  }
  const v = args.values;
  if (v.help) {
    say(HELP);
    return 0;
  }
  let config;
  let apps;
  try {
    const root = findRoot(path.resolve(io.cwd ?? process.cwd()));
    if (!root) throw new ConfigError('No .uxagent/config.json found here or in a parent folder. Run `npx uxagent setup` first.');
    config = loadConfig({ root });
    apps = config.selectApps(v.app);
  } catch (err) {
    if (!(err instanceof ConfigError)) throw err;
    warn(`design-catalog: ${err.message}`);
    return 2;
  }
  if (!apps.length) {
    say(config.mode === 'prototype'
      ? 'This workspace has no prototype yet, so there is no code to inventory. Create one with `npx uxagent stack-setup`.'
      : 'No app is recorded yet (`apps` in .uxagent/config.json is empty), so there is no code to inventory.');
    return 0;
  }

  const registryRel = config.paths.registry;
  const inv = inventory(config, apps);
  const many = config.apps.length > 1;

  for (const a of apps) {
    const s = a.commands.stories;
    const b = a.commands['stories-build'];
    const wired = (c) => c && c !== 'n/a';
    const label = many ? ` for the app \`${a.name}\`` : '';
    if (wired(s) && wired(b)) say(`Workbench${label}: \`stories\` runs \`${s}\`; \`stories-build\` runs \`${b}\`.`);
    else if (s === 'n/a') say(`Workbench${label}: not used (\`stories\` is "n/a").`);
    else say(`Workbench${label}: not set up yet (${[!wired(s) && '`stories`', !wired(b) && '`stories-build`'].filter(Boolean).join(' and ')} not wired).`);
  }
  if (!inv.registryFound) say(`There is no component registry at ${registryRel} yet; \`npx uxagent setup\` seeds it.`);
  say('');

  const registered = inv.components.filter((c) => c.row);
  const withStory = registered.filter((c) => c.story);
  const noStory = registered.filter((c) => !c.story);
  const unregistered = inv.components.filter((c) => !c.row);
  const show = (title, list, fmt) => {
    if (!list.length) return;
    say(`${title} (${list.length}):`);
    for (const x of list) say(`  ${fmt(x)}`);
  };
  if (!inv.components.length) say(`No component files in ${apps.map((a) => `${a.path}/`).join(', ')}.`);
  show('Registered, with a story', withStory, (c) => `${c.name}  ${c.story}${c.row.story ? '' : '  (no story id in the registry yet)'}`);
  show('Registered, no story yet', noStory, (c) => `${c.name}  ${c.file}`);
  show('Not in the registry', unregistered, (c) => `${c.name}  ${c.file}${c.story ? `  (story: ${c.story})` : ''}`);
  show('In the registry, but the code path does not exist', inv.missingCode, (r) => `${r.name}  ${r.code.join(', ')}  (${registryRel}:${r.line})`);
  show('In the registry with no code path (in Figma only, or not built yet)', inv.noCode, (r) => r.name);

  say('');
  say('Next:');
  const steps = [];
  if (unregistered.length) steps.push(`Add a registry row for each component not in the registry (${registryRel}).`);
  if (inv.missingCode.length) steps.push('Fix the code paths that do not exist.');
  if (noStory.length) steps.push('Write a story for each registered component with none (the design-catalog skill).');
  if (withStory.some((c) => !c.row.story)) steps.push('Fill in the Story column for components whose story exists.');
  if (!steps.length) steps.push('Nothing is missing. For Figma links on these components, run `npx uxagent figma-connect`.');
  steps.forEach((s, i) => say(`  ${i + 1}. ${s}`));
  return v.check && noStory.length ? 1 : 0;
}

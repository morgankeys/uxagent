// `npx uxagent design-catalog`: the component inventory the catalog skill works from.
// Reads the component registry and each app's folder, and reports which components are
// registered, which have a story, which do not, and which are not registered at all. It
// changes nothing. Setting up Storybook and writing stories stay with the agent (the
// design-catalog skill).
//
// Script contract: exports `cli(argv)` and returns an exit code. Imports only `node:`
// built-ins, files in this folder, and `uxagent/config`.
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

A component file is a .svelte, .vue, or .astro file (plus any extension in
\`validate.componentExtensions\`), or a .jsx or .tsx file, named in PascalCase; an
index file takes its folder's name. A story is <Name>.stories.<ext> next to it.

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

// The story file for a component file, or null.
function storyFor(rel, name, files) {
  const dir = path.posix.dirname(rel);
  const base = path.posix.basename(rel).replace(/\.[^.]+$/, '');
  const stems = new Set([name, base]);
  return files.find((f) => path.posix.dirname(f) === dir && STORY.test(f) && stems.has(path.posix.basename(f).replace(STORY, ''))) ?? null;
}

// The inventory for the selected apps.
export function inventory(config, apps) {
  const registry = readRegistry(config.abs(config.paths.registry));
  const rows = registry?.rows ?? [];
  const extensions = componentExtensions(config.validate);
  const ignore = Array.isArray(config.validate.ignore) ? config.validate.ignore : config.validate.ignore ? [config.validate.ignore] : [];
  const files = [...new Set(apps.flatMap((a) => listFiles(config.root, a.path, ignore)))].sort();

  const components = [];
  for (const rel of files) {
    const name = componentName(rel, extensions);
    if (!name) continue;
    const row = rows.find((r) => r.code.includes(rel)) ?? rows.find((r) => r.name.toLowerCase() === name.toLowerCase());
    components.push({ name, file: rel, row: row ?? null, story: storyFor(rel, name, files) });
  }
  const inApps = (rel) => apps.some((a) => inFolder(rel, a.path));
  const listed = new Set(components.filter((c) => c.row).map((c) => c.row));
  const missingCode = rows.filter((r) => r.code.length && r.code.some(inApps) && !listed.has(r) && !r.code.some((c) => fs.existsSync(config.abs(c))));
  const noCode = apps.length === config.apps.length ? rows.filter((r) => !r.code.length) : [];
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

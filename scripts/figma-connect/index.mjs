// `npx uxagent figma-connect [component]`: the scripted part of Figma Code Connect.
// It checks the setup, lists which registered components have a Code Connect file and
// which could have one, scaffolds the file for one component from its registry row, and
// with --connect runs the app's `connect` command. It never publishes, never installs a
// package, and never overwrites a file. Writing the property mappings by reading the Figma
// component stays with the agent (the figma-connect skill).
//
// Script contract: exports `cli(argv)` and returns an exit code. Imports only `node:`
// built-ins, files in this folder, `uxagent/config`, and `uxagent/registry`.
//   0  done (a report, a scaffold, a `connect` run that passed, or `connect` is "n/a")
//   1  the component asked for cannot be scaffolded yet, or `connect` failed
//   2  the command could not run: bad options, no project, an unknown component, or a
//      component whose code path is outside the project
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { ConfigError, findRoot, loadConfig } from 'uxagent/config';
import { isFigmaNodeLink, readRegistry } from 'uxagent/registry';
import { MAPPING_EXTENSIONS, codeStem, mappingPath, scaffold } from './scaffold.mjs';

const HELP = `Usage: npx uxagent figma-connect [component] [--app <name>] [--connect]

Figma Code Connect, for one component or all of them. Reads the component registry
(design-system/guidelines/components.md) and the project's Code Connect setup.

With no component: checks the setup and lists every registered component with a Code
Connect file, the ones ready for one (a code path and a Figma node link, but no file), and
the ones that cannot have one yet.

With a component (its name in the registry): checks the setup, and writes a starting
Code Connect file next to the component's code when it has none, named after the code
file (Button.figma.ts beside Button.tsx) and filled in from its registry row and property
mapping. Then lists the other components that could be connected. An existing file is
never changed.

  --app <name>   Only the components whose code is in this app's folder; also picks
                 whose \`connect\` command runs. Needed only with more than one app.
  --connect      Run the app's \`connect\` command (it validates; it does not publish)
                 and report the result.
  -h, --help     Show this help.

Publishing is a person's step: \`npx figma connect publish\` with FIGMA_ACCESS_TOKEN set.`;

const posix = (p) => p.split(path.sep).join('/');

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return undefined;
  }
}

// A registry name as one word of a command line: in quotes when it holds a space.
const commandWord = (name) => (/^[\w.-]+$/.test(name) ? name : `"${name}"`);

const inFolder = (rel, folder) => folder === '.' || rel === folder || rel.startsWith(`${folder}/`);
// True when a path from the registry points out of the project (`../x`, `/x`, `C:\x`).
const leavesProject = (rel) => path.isAbsolute(rel) || path.win32.isAbsolute(rel) || path.posix.normalize(rel).split('/')[0] === '..';

// The Code Connect setup, checked where an app can have it: the app's folder, then the
// project root. Returns [{ ok, text }] and the config file found.
export function checkSetup(config, app) {
  const places = [...new Set([app.path, '.'])];
  const found = (name) => places.map((p) => posix(path.join(p, name))).find((rel) => fs.existsSync(config.abs(rel)));
  const checks = [];

  const pkgs = places.map((p) => posix(path.join(p, 'package.json'))).filter((rel) => fs.existsSync(config.abs(rel)));
  let version;
  for (const rel of pkgs) {
    const pkg = readJson(config.abs(rel)) ?? {};
    version ??= pkg.devDependencies?.['@figma/code-connect'] ?? pkg.dependencies?.['@figma/code-connect'];
  }
  if (!version) checks.push({ ok: false, text: '`@figma/code-connect` is not a dev dependency.' });
  else if (/^[\^~><=*]|^latest$/.test(version)) checks.push({ ok: false, text: `\`@figma/code-connect\` is ${version}; pin it to an exact version.` });
  else checks.push({ ok: true, text: `\`@figma/code-connect\` ${version} is a dev dependency.` });

  const configRel = found('figma.config.json');
  let include = null;
  if (!configRel) checks.push({ ok: false, text: 'No figma.config.json in the app\'s folder or at the project root.' });
  else {
    const json = readJson(config.abs(configRel));
    include = json?.codeConnect?.include;
    if (!Array.isArray(include) || !include.length) checks.push({ ok: false, text: `${configRel} has no \`codeConnect.include\` list.` });
    else checks.push({ ok: true, text: `${configRel} includes ${include.map((g) => `\`${g}\``).join(', ')}.` });
  }

  const connect = app.commands.connect;
  if (connect === 'n/a') checks.push({ ok: true, text: `\`connect\` is "n/a" for the app \`${app.name}\`.` });
  else if (!connect) checks.push({ ok: false, text: `\`connect\` has no command yet in the app \`${app.name}\` (\`apps\` in .uxagent/config.json).` });
  else checks.push({ ok: true, text: `\`connect\` runs \`${connect}\`.` });

  const env = fs.existsSync(config.abs('.env.example')) ? fs.readFileSync(config.abs('.env.example'), 'utf8') : '';
  checks.push(/^\s*#?\s*FIGMA_ACCESS_TOKEN\s*=/m.test(env)
    ? { ok: true, text: '.env.example names FIGMA_ACCESS_TOKEN.' }
    : { ok: false, text: '.env.example at the project root does not name FIGMA_ACCESS_TOKEN.' });

  return { checks, configRel, include };
}

// Each registry row with what it has: { row, codePath, app, mapping (rel path or null), state }.
// state: 'connected' | 'ready' | 'no-figma' | 'no-code'.
export function inventory(config, registry, apps) {
  const out = [];
  // A path counts as in an app by where it leads, so `src/../../x` is in no app.
  const appOf = (rel) => (leavesProject(rel) ? undefined : apps.find((a) => inFolder(path.posix.normalize(rel), a.path)));
  for (const row of registry.rows) {
    // A Code cell can hold a path per app (one per prototype): the first in a selected app.
    const codePath = row.code.find(appOf) ?? row.code[0];
    const app = codePath ? appOf(codePath) : undefined;
    if (codePath && !app) continue; // code in another app's folder, outside every app, or outside the project
    let mapping = null;
    if (codePath) {
      const dir = path.posix.dirname(codePath);
      const base = path.posix.basename(codePath).replace(/\.[^.]+$/, '');
      // The file's own name first, then the names an older file can have. The registry's
      // name is tried only when it is a plain file name: it is a label, not a path.
      const label = /[\\/]/.test(row.name) ? [] : [row.name];
      for (const stem of [...new Set([codeStem(codePath), base, ...label])]) {
        for (const ext of MAPPING_EXTENSIONS) {
          const rel = path.posix.join(dir, `${stem}${ext}`);
          if (!mapping && fs.existsSync(config.abs(rel))) mapping = rel;
        }
      }
    }
    const state = mapping ? 'connected' : !codePath ? 'no-code' : !isFigmaNodeLink(row.figma) ? 'no-figma' : 'ready';
    if (!codePath && apps.length !== config.apps.length) continue; // --app: rows with no code belong to no app
    out.push({ row, codePath, app, mapping, state });
  }
  return out;
}

const usesTypeScript = (config, app) =>
  /typescript|^ts$/i.test(app.stack.language ?? '') || [app.path, '.'].some((p) => fs.existsSync(config.abs(path.join(p, 'tsconfig.json'))));

export async function cli(argv = [], io = {}) {
  const say = io.out ?? ((s) => console.log(s));
  const warn = io.err ?? ((s) => console.error(s));
  let args;
  try {
    args = parseArgs({ args: argv, allowPositionals: true, options: { app: { type: 'string' }, connect: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
  } catch (err) {
    warn(`figma-connect: ${err.message}\nRun \`npx uxagent figma-connect --help\` for the options.`);
    return 2;
  }
  const { values: v, positionals } = args;
  if (v.help) {
    say(HELP);
    return 0;
  }
  if (positionals.length > 1) {
    warn(`figma-connect: name one component at a time (got ${positionals.join(', ')}).`);
    return 2;
  }
  const wanted = positionals[0];

  let config;
  try {
    const root = findRoot(path.resolve(io.cwd ?? process.cwd()));
    if (!root) throw new ConfigError('No .uxagent/config.json found here or in a parent folder. Run `npx uxagent setup` first.');
    config = loadConfig({ root });
  } catch (err) {
    if (!(err instanceof ConfigError)) throw err;
    warn(`figma-connect: ${err.message}`);
    return 2;
  }
  if (config.figma === false) {
    say('This project does not use Figma (`figma` is false in .uxagent/config.json), so Code Connect does not apply. Nothing to do.');
    return 0;
  }
  if (!config.apps.length) {
    warn(config.mode === 'prototype'
      ? 'figma-connect: this workspace has no prototype yet, so there are no components to connect. Create one with `npx uxagent stack-setup`.'
      : 'figma-connect: no app is recorded yet (`apps` in .uxagent/config.json is empty), so there are no components to connect.');
    return 2;
  }

  let apps;
  try {
    apps = config.selectApps(v.app);
  } catch (err) {
    if (!(err instanceof ConfigError)) throw err;
    warn(`figma-connect: ${err.message}`);
    return 2;
  }

  const registryRel = config.paths.registry;
  const registry = readRegistry(config.abs(registryRel));
  if (!registry) {
    warn(`figma-connect: there is no component registry at ${registryRel}. Run \`npx uxagent setup\` to seed it, then add the components.`);
    return 2;
  }
  const items = inventory(config, registry, apps);

  let target;
  if (wanted) {
    target = items.find((i) => i.row.name.toLowerCase() === wanted.toLowerCase());
    if (!target) {
      const any = registry.rows.find((r) => r.name.toLowerCase() === wanted.toLowerCase());
      const outside = any?.code.find(leavesProject);
      warn(outside
        ? `figma-connect: ${any.name}'s code path in the registry, ${outside}, is outside this project, so no Code Connect file was written. A component's code and its Code Connect file are in the project: fix its Code column (${registryRel}:${any.line}).`
        : any
          ? `figma-connect: \`${any.name}\` is in the registry, but its code is not in ${v.app ? `the app \`${v.app}\`` : 'any app\'s folder'}.`
          : `figma-connect: \`${wanted}\` is not in the component registry (${registryRel}). Registered: ${registry.rows.map((r) => r.name).join(', ') || 'none yet'}. Add its row first.`);
      return 2;
    }
  }

  // The app whose setup and `connect` command apply.
  let app = target?.app;
  if (!app) {
    if (apps.length === 1) app = apps[0];
    else if (v.connect) {
      warn(`figma-connect: this project has more than one app. Say whose \`connect\` to run with --app <name>: ${apps.map((a) => a.name).join(', ')}.`);
      return 2;
    }
  }
  if (target && !target.app) {
    say(`${target.row.name} has no code path in the registry (${registryRel}:${target.row.line}). Build it, or fill in its Code column, then run this again.`);
    return 1;
  }

  const figmaFiles = [config.figma.library, config.figma.site].filter(Boolean);
  if (!figmaFiles.length) say('Note: no Figma file is recorded yet (`figma.library` and `figma.site` in .uxagent/config.json are null).\n');

  // Setup.
  let setupOk = true;
  for (const a of app ? [app] : apps) {
    const { checks } = checkSetup(config, a);
    say(`Code Connect setup${apps.length > 1 || config.apps.length > 1 ? ` for the app \`${a.name}\`` : ''}:`);
    for (const c of checks) say(`  ${c.ok ? 'ok  ' : 'todo'}  ${c.text}`);
    if (checks.some((c) => !c.ok)) setupOk = false;
  }
  say('');

  let code = 0;
  if (target) {
    code = doOne(config, target, registry, { say });
  } else {
    report(items, { say, registryRel, app: v.app });
  }

  const ready = items.filter((i) => i.state === 'ready' && i !== target);
  if (target && ready.length) {
    say('');
    say(`Also ready to connect (${ready.length}), if the user wants them: ${ready.map((i) => i.row.name).join(', ')}.`);
    say('  Run `npx uxagent figma-connect <name>` for each one.');
  }

  let passed = false;
  if (v.connect) {
    const cmd = app.commands.connect;
    say('');
    if (cmd === 'n/a') {
      // The same answer as the setup check above: "n/a" is a decision, not a gap.
      say(`\`connect\` is "n/a" in the app \`${app.name}\`: Code Connect's check is not used in this project, so there was nothing to run.`);
    } else if (!cmd) {
      say(`\`connect\` has no command in the app \`${app.name}\`, so nothing was run. Wire it first (the figma-connect skill says how).`);
      code = code || 1;
    } else {
      say(`Running \`${cmd}\` …`);
      const r = spawnSync(cmd, { cwd: config.root, shell: true, encoding: 'utf8', env: process.env });
      for (const line of `${r.stdout ?? ''}${r.stderr ?? ''}`.trimEnd().split('\n')) if (line) say(`  ${line}`);
      if (r.status === 0) {
        say('`connect` passed.');
        passed = true;
      } else {
        say(`\`connect\` failed (exit ${r.status ?? r.signal}). Fix the files it names, then run this again with --connect.`);
        code = 1;
      }
    }
  }

  say('');
  say('Next:');
  const steps = [];
  if (!setupOk) steps.push('Finish the setup items marked todo above (the figma-connect skill has the steps).');
  if (target && target.state === 'ready') steps.push(`Complete ${target.row.name}'s Code Connect file: check each property against the Figma component, then run \`npx uxagent figma-connect ${commandWord(target.row.name)} --connect\`.`);
  if (!target && items.some((i) => i.state === 'ready')) steps.push('Connect a component with `npx uxagent figma-connect <name>`.');
  if (code === 0 && passed) steps.push(`Mark each component whose file passes with ✓ under Code Connect in ${registryRel}.`);
  steps.push('Publishing is the owner\'s step: `npx figma connect publish` on their machine, with FIGMA_ACCESS_TOKEN in the project\'s .env.');
  steps.forEach((s, i) => say(`  ${i + 1}. ${s}`));
  return code;
}

function doOne(config, target, registry, { say }) {
  const { row, codePath, app, mapping, state } = target;
  if (state === 'connected') {
    say(`${row.name} already has a Code Connect file: ${mapping}. It was left as it is.`);
    return 0;
  }
  if (state === 'no-figma') {
    say(`${row.name} has no Figma node link in the registry (${config.paths.registry}:${row.line}), so there is nothing to connect it to.`);
    say('  Add the link to its main component (in Figma: right-click it, Copy link to selection), then run this again.');
    return 1;
  }
  if (!fs.existsSync(config.abs(codePath))) {
    say(`${row.name}'s code path, ${codePath}, does not exist. Fix its Code column in ${config.paths.registry}, then run this again.`);
    return 1;
  }
  const ext = usesTypeScript(config, app) ? '.figma.ts' : '.figma.js';
  const rel = mappingPath(codePath, ext);
  const props = registry.mappings[row.name.toLowerCase()] ?? [];
  fs.writeFileSync(config.abs(rel), scaffold({ row, mapping: props, codePath, source: fs.readFileSync(config.abs(codePath), 'utf8') }));
  say(`Wrote ${rel}: a starting Code Connect file for ${row.name}, with ${props.length} ${props.length === 1 ? 'property' : 'properties'} from the registry's property mapping.`);
  const { include } = checkSetup(config, app);
  if (Array.isArray(include) && include.length) {
    const matched = include.some((g) => path.matchesGlob(rel, g) || path.matchesGlob(path.posix.relative(app.path, rel), g));
    if (!matched) say(`  Note: ${rel} does not match \`codeConnect.include\` in figma.config.json, so Code Connect will not read it. Widen the include.`);
  }
  return 0;
}

function report(items, { say, registryRel, app }) {
  const by = (s) => items.filter((i) => i.state === s);
  if (!items.length) {
    say(app ? `No component in the registry (${registryRel}) has its code in the app \`${app}\`.` : `The component registry (${registryRel}) has no components yet.`);
    return;
  }
  const show = (title, list, fmt) => {
    if (!list.length) return;
    say(`${title} (${list.length}):`);
    for (const i of list) say(`  ${fmt(i)}`);
  };
  show('Connected', by('connected'), (i) => `${i.row.name}  ${i.mapping}${i.row.codeConnect === '✓' ? '' : '  (not yet ✓ in the registry)'}`);
  show('Ready to connect: code and a Figma node link, no Code Connect file', by('ready'), (i) => `${i.row.name}  ${i.codePath}`);
  show('No Figma node link in the registry', by('no-figma'), (i) => `${i.row.name}  ${i.row.figma ? `(\`${i.row.figma}\` is not a link to a node)` : ''}`.trimEnd());
  show('No code path in the registry', by('no-code'), (i) => i.row.name);
}

// `npx uxagent stack-setup`: creates a prototype's codebase in a prototype workspace and
// records it as an app. Run it again to add another prototype.
//
// It asks for a name and a stack, then:
//   1. scaffolds the codebase with the stack's own scaffolding tool (stacks.mjs), in a
//      temporary folder, and replaces the tool's demo page with a blank starter page; in a
//      workspace started from a starter design system, adds the starter (starter.mjs);
//   2. moves it to its folder under the prototypes folder (`Code/<name>/`);
//   3. records it under `apps` in the config, with its stack and commands, and tells the
//      validator which stylesheet is its global one and where its build output goes; the
//      starter's components it copied get their files recorded in the component registry
//      (registry.mjs);
//   4. installs its packages;
//   5. runs `uxagent setup`, so AGENTS.md and the editor rules name the new folder.
// Steps 1 and 4 need the network. If step 1 fails, nothing is left in the workspace. After
// step 2 the prototype is complete and recorded; a later failure is reported with the one
// command that finishes the job.
//
// Script contract: exports `cli(argv)` and returns an exit code. Imports only `node:`
// built-ins, files in this folder, `uxagent/ask`, `uxagent/config`, and (in registry.mjs)
// `uxagent/registry`. It runs `uxagent setup` as a command, from the same installed
// package it imports those from.
//   0  done
//   1  a step failed: scaffolding, installing the packages, or the setup run
//   2  the command could not run: bad options, no prototype workspace here, or no npm
//   3  a question is open; nothing was changed
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { AnswerError, EXIT_NEEDS_ANSWER, createAsker } from 'uxagent/ask';
import { ConfigError, findRoot, initialApp, loadConfig, updateConfig } from 'uxagent/config';
import { BUILD_OUTPUT, DEFAULT_STACK, SCAFFOLDER, STACKS, scaffoldCommand } from './stacks.mjs';
import { forgetCode, recordCode } from './registry.mjs';
import { addStarter, componentFiles, starterStack, starterSupplemental } from './starter.mjs';

const CONFIG = '.uxagent/config.json';

const HELP = `Usage: npx uxagent stack-setup [--name <name>] [--stack <${STACKS.map((s) => s.id).join('|')}>]
       npx uxagent stack-setup --remove <name> [--yes]

Creates a prototype in this workspace: its code, in its own folder under Code/, set up
and ready to run. Run it again to add another prototype; they share the design system.

It asks for what is not given:
  --name <name>     What to call the prototype. It becomes its folder (Code/<name>/) and
                    the name that \`--app <name>\` takes. Lowercase letters, digits, and
                    dashes.
  --stack <stack>   What to build it with:
${STACKS.map((s) => `                      ${s.id.padEnd(6)} ${s.name}, styled with ${s.styling}${s.id === DEFAULT_STACK ? ' (the default)' : ''}`).join('\n')}
  -h, --help        Show this help.

Then it scaffolds the code with ${SCAFFOLDER.name} ${SCAFFOLDER.version}, replaces the scaffolder's demo page
with a blank starter page (the demo is styled without the design system, so it fails the
design check; the starter passes it), installs the prototype's packages, records the prototype under
\`apps\` in ${CONFIG} (its stack, and its dev, build, and check commands), and loads
the design tokens in its global stylesheet. It needs npm and an internet connection.

--remove <name> throws a prototype away: it deletes Code/<name>/ and takes the prototype
out of ${CONFIG} (its entry under \`apps\`, and its lines under \`validate\`) and
out of the component registry's Code column (the starter's components it had). It asks
first; --yes answers. The rest of the design system and the other prototypes are not
touched. What was committed can be brought back with git; what was not is gone.

In a workspace started from a starter design system with its default stack, every
prototype also gets Tailwind v4 and the starter's fonts, because the starter's theme is
built on Tailwind, and its starter page is styled with Tailwind classes. A React
prototype gets the starter's components too, and the component registry
(design-system/guidelines/components.md) gets each one's file in its Code column.

It works in a prototype workspace, which \`npx uxagent create-prototype <name>\` makes.`;

const uxagentBin = () => path.join(path.dirname(fileURLToPath(import.meta.resolve('uxagent/package.json'))), 'bin/uxagent.mjs');
const lastLines = (text, n = 12) => String(text ?? '').trim().split('\n').slice(-n).map((line) => `    ${line}`);
const sentence = (items) => (items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`);
const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// How to start an outside command: [command, args, options]. On Windows npm and npx are
// batch files (npm.cmd), which cannot be started without a shell. A shell takes the
// command as one line of text, so an argument that holds a space or a character the shell
// reads is put in quotes. Everything else (node, git) is a program and starts as it is.
const BATCH_FILES = new Set(['npm', 'npx']);
const shellWord = (arg) => (/^[\w@+=:,./\\-]+$/.test(arg) ? arg : `"${arg.replace(/"/g, '""')}"`);
export function commandLine(command, args, platform = process.platform) {
  if (platform !== 'win32' || !BATCH_FILES.has(command)) return [command, args, {}];
  return [[command, ...args.map(shellWord)].join(' '), [], { shell: true }];
}

// A prototype's copies of the starter's components, with each file from the project root:
// what the registry's Code column holds for it.
const starterFiles = (starter, appPath) => (starter ? componentFiles(starter).map((c) => ({ ...c, file: `${appPath}/${c.copy}` })) : []);

// The registry is the project's own file. When it cannot be read or written, the prototype
// is created or removed all the same, and the result carries the reason as `problem`.
const registryStep = (step, nothing) => {
  try {
    return step();
  } catch (err) {
    return { ...nothing, problem: err.message };
  }
};

// The part of a scaffold's `build` script that checks types, when it has one
// (`tsc -b && vite build`), so the prototype gets a `check` command of its own.
function typeCheck(build) {
  const steps = String(build ?? '').split('&&').map((step) => step.trim());
  return steps.length > 1 && /^vite build\b/.test(steps.at(-1)) ? steps.slice(0, -1).join(' && ') : null;
}

// Turns a fresh scaffold into a blank prototype: the scaffolder's demo page goes, and the
// stack's starter files take its place. `tailwind` says the prototype is styled with
// Tailwind (a starter's), so the starter page is too. Returns the app's commands, as run
// from the root.
function prepare(dir, stack, name, appPath, tokens, tailwind) {
  for (const rel of stack.remove) fs.rmSync(path.join(dir, rel), { recursive: true, force: true });
  for (const [rel, text] of Object.entries(stack.files(name, tokens, { tailwind }))) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  }
  const manifest = path.join(dir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
  const scripts = pkg.scripts ?? {};
  const check = scripts.check ?? typeCheck(scripts.build);
  if (check && !scripts.check) {
    pkg.scripts = { ...scripts, check };
    fs.writeFileSync(manifest, `${JSON.stringify(pkg, null, 2)}\n`);
  }
  const command = (script) => `npm --prefix ${appPath} run ${script}`;
  return { dev: scripts.dev ? command('dev') : null, build: scripts.build ? command('build') : null, check: check ? command('check') : null };
}

// Throws a prototype away: its folder, its app, and the two `validate` lines stack-setup
// wrote for it. Asks first, because what was not committed cannot be brought back.
async function remove(name, { root, config, argv, yes, io, say, warn, stop, run }) {
  const code = config.paths.prototypes;
  const app = config.apps.find((a) => a.name === name);
  const names = config.apps.map((a) => a.name);
  if (!app) {
    return stop(
      `this workspace has no prototype called \`${name}\`.`,
      names.length ? `Its prototypes: ${sentence(names)}.` : 'It has no prototype yet.',
    );
  }
  // Only a folder directly under the prototypes folder is this command's to delete.
  if (app.path !== `${code}/${name}`) {
    return stop(
      `the app \`${name}\` is at ${app.path}/, not ${code}/${name}/, so this command did not create it and will not delete it.`,
      `To remove it by hand: delete the folder, and its entry under \`apps\` in ${CONFIG}.`,
    );
  }
  const target = path.join(root, app.path);
  const exists = fs.existsSync(target);
  // Every file, one per line: without --untracked-files=all a folder that was never
  // committed is one line, however many files it holds.
  const status = exists ? run('git', ['status', '--porcelain', '--untracked-files=all', '--', app.path], { cwd: root }) : { ok: true, output: '' };
  const unsaved = status.ok ? status.output.split('\n').filter(Boolean).length : null;
  const tracked = unsaved ? run('git', ['ls-files', '--', app.path], { cwd: root }).output.trim() : '';
  const registry = config.paths.registry;
  const recorded = starterFiles(starterStack(config), app.path).map((c) => c.file);
  const inRegistry = registryStep(() => forgetCode(config.abs(registry), recorded, { write: false }), { removed: 0 }).removed;
  const detail = [
    exists ? `It deletes ${app.path}/ and everything in it, and takes the prototype out of ${CONFIG}.` : `${app.path}/ is already gone. This takes the prototype out of ${CONFIG}.`,
    unsaved === null
      ? 'This workspace is not in git, so the folder cannot be brought back.'
      : unsaved
        ? tracked
          ? `It has ${count(unsaved, 'file')} with changes that are not committed. Those cannot be brought back; what was committed can, with git.`
          : `None of it is committed (${count(unsaved, 'file')}), so it cannot be brought back.`
        : exists ? 'Everything in it is committed, so git can bring it back.' : null,
    inRegistry ? `It also takes the prototype's ${count(inRegistry, 'component file')} out of the Code column of ${registry}.` : null,
    inRegistry ? 'The rest of the design system and the other prototypes are not touched.' : 'The design system and the other prototypes are not touched.',
  ].filter(Boolean);

  const asker = createAsker({ command: 'npx uxagent stack-setup', args: argv, input: io.input, output: io.output, interactive: io.interactive });
  let go;
  try {
    go = await asker.ask({ id: 'remove', question: `Remove the prototype \`${name}\`?`, detail, flag: '--yes', confirm: true, answer: yes });
  } catch (err) {
    if (!(err instanceof AnswerError)) throw err;
    return stop(err.message);
  } finally {
    asker.close();
  }
  if (asker.pending.length) {
    asker.report(say);
    return EXIT_NEEDS_ANSWER;
  }
  if (!go) {
    say(`Nothing was removed. The prototype \`${name}\` is as it was.`);
    return 0;
  }

  if (exists) fs.rmSync(target, { recursive: true, force: true });
  const inApp = (entry) => entry === app.path || String(entry).startsWith(`${app.path}/`);
  updateConfig(root, (raw) => {
    raw.apps = (raw.apps ?? []).filter((a) => a.name !== name);
    if (raw.validate) {
      for (const key of ['globalStylesheets', 'ignore']) {
        if (Array.isArray(raw.validate[key])) raw.validate[key] = raw.validate[key].filter((entry) => !inApp(entry));
      }
    }
  });
  const forgot = registryStep(() => forgetCode(config.abs(registry), recorded), { removed: 0, left: [] });
  const refreshed = run(process.execPath, [uxagentBin(), 'setup', '--packages', 'skip'], { cwd: root });

  const left = names.filter((n) => n !== name);
  say(`uxagent stack-setup: removed the prototype \`${name}\`.`);
  say('');
  say('What it did:');
  if (exists) say(`  Deleted ${app.path}/`);
  say(`  Took it out of ${CONFIG}: its entry under \`apps\`, and its lines under \`validate\``);
  if (forgot.removed) say(`  Took its ${count(forgot.removed, 'component file')} out of the Code column of ${registry}`);
  if (forgot.problem) say(`  Did not take its component files out of the Code column of ${registry}, which could not be changed (${forgot.problem}). Take them out by hand`);
  if (forgot.left.length) say(`  Left ${count(forgot.left.length, 'row')} of ${registry} naming its files, because ${forgot.left.length === 1 ? 'its Code cell is' : 'their Code cells are'} not a plain list of paths: ${sentence(forgot.left)}. Take the path out by hand`);
  if (refreshed.ok) say('  Ran `npx uxagent setup`, so AGENTS.md and the editor rules no longer name it');
  say('');
  say(left.length ? `Still in this workspace: ${sentence(left)}.` : 'This workspace has no prototype now. `npx uxagent stack-setup` creates one.');
  say('The deviations backlog still lists its files until the validator runs again: npx uxagent design-validator');
  say(`To save this step in git: git add -A && git commit -m "Remove the prototype ${name}"`);
  if (!refreshed.ok) {
    warn('');
    warn('uxagent stack-setup: AGENTS.md and the editor rules still name it, because `npx uxagent setup` did not finish.');
    warn('  Run it yourself: npx uxagent setup');
    warn('  What it printed:');
    for (const line of lastLines(refreshed.output)) warn(line);
    return 1;
  }
  return 0;
}

// `io` is for tests: { cwd, out(line), err(line), run, input, output, interactive,
// platform }. `run` stands in for every outside command: the scaffolder, npm, git, and
// `uxagent setup`. `platform` stands in for `process.platform`.
export async function cli(argv = [], io = {}) {
  const say = io.out ?? ((line) => console.log(line));
  const warn = io.err ?? ((line) => console.error(line));
  const cwd = path.resolve(io.cwd ?? process.cwd());
  const exec = io.run ?? spawnSync;
  const run = (command, args, options) => {
    const [program, programArgs, how] = commandLine(command, args, io.platform);
    const result = exec(program, programArgs, { encoding: 'utf8', stdio: 'pipe', ...options, ...how });
    return { ok: result.status === 0, output: `${result.stdout ?? ''}${result.stderr ?? ''}` };
  };
  const stop = (...lines) => {
    lines.forEach((line, i) => warn(i ? `  ${line}` : `uxagent stack-setup: ${line}`));
    return 2;
  };

  let args;
  try {
    args = parseArgs({ args: argv, options: { name: { type: 'string' }, stack: { type: 'string' }, remove: { type: 'string' }, yes: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
  } catch (err) {
    return stop(err.message, 'Run `npx uxagent stack-setup --help` for the options.');
  }
  if (args.values.help) {
    say(HELP);
    return 0;
  }

  // Where this is, and whether it can work here.
  const root = findRoot(cwd);
  if (!root) {
    return stop(
      'this folder is not a uxagent project, so there is no workspace to put a prototype in.',
      'To make a prototype workspace: `npx uxagent create-prototype <name>`, then run this inside it.',
    );
  }
  let config;
  try {
    config = loadConfig({ root });
  } catch (err) {
    if (!(err instanceof ConfigError)) throw err;
    return stop(err.message);
  }
  if (config.mode !== 'prototype') {
    return stop(
      `this project is set up in Production mode: uxagent is installed around a codebase that is already here. This command creates prototypes in a prototype workspace.`,
      'To record what this codebase is built with, ask your agent to run /uxagent-setup, or fill in `stack` under `apps` in .uxagent/config.json.',
      'For a place to prototype, make a workspace outside this project: `npx uxagent create-prototype <name>`.',
    );
  }
  if (args.values.remove !== undefined) {
    if (args.values.name !== undefined || args.values.stack !== undefined) return stop('--remove takes the name of the prototype to remove, and no --name or --stack.');
    return remove(args.values.remove, { root, config, argv, yes: args.values.yes, io, say, warn, stop, run });
  }
  if (!run('npm', ['--version']).ok) {
    return stop('npm was not found. It comes with Node.js and is what creates the prototype and installs its packages. Install Node.js from https://nodejs.org, then run this again.');
  }

  const code = config.paths.prototypes;
  const taken = (name) => {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return `\`${name}\` cannot be a prototype's name. It becomes a folder and a package name, so use lowercase letters, digits, and dashes: for example \`checkout\`.`;
    if (config.apps.some((app) => app.name === name)) return `This workspace already has a prototype called \`${name}\`. Choose another name.`;
    if (fs.existsSync(path.join(root, code, name))) return `${code}/${name}/ already exists. Choose another name, or move that folder away first.`;
    return null;
  };

  // Everything is asked before anything is changed.
  const asker = createAsker({ command: 'npx uxagent stack-setup', args: argv, input: io.input, output: io.output, interactive: io.interactive });
  let name;
  let stackId;
  try {
    name = await asker.ask({
      id: 'name',
      question: `What should the prototype be called? The name becomes its folder (${code}/<name>/). Use lowercase letters, digits, and dashes, for example \`checkout\`.`,
      detail: config.apps.length ? [`Already in this workspace: ${sentence(config.apps.map((app) => app.name))}.`] : [],
      flag: '--name',
      placeholder: '<name>',
      answer: args.values.name,
      check: taken,
    });
    stackId = await asker.ask({
      id: 'stack',
      question: `What should it be built with? All three work with the design system as they are. If you are not sure, take ${DEFAULT_STACK}.`,
      detail: STACKS.flatMap((s) => [`${s.id}`, `    Good: ${s.good}`, `    Less good: ${s.lessGood}`]),
      flag: '--stack',
      choices: STACKS.map((s) => ({ value: s.id, label: `${s.name}, styled with ${s.styling}.${s.id === DEFAULT_STACK ? ' The default: the best fit for most prototypes.' : ''}` })),
      answer: args.values.stack,
      fallback: DEFAULT_STACK,
    });
  } catch (err) {
    if (!(err instanceof AnswerError)) throw err;
    return stop(err.message);
  } finally {
    asker.close();
  }
  if (asker.pending.length) {
    asker.report(say);
    return EXIT_NEEDS_ANSWER;
  }

  const stack = STACKS.find((s) => s.id === stackId);
  const starter = starterStack(config);
  const appPath = `${code}/${name}`;
  const target = path.join(root, appPath);
  const stylesheet = `${appPath}/${stack.globalStylesheet}`;
  const output = `${appPath}/${BUILD_OUTPUT}`;
  const tokens = {
    tokens: path.posix.relative(path.posix.dirname(stylesheet), config.tokens.css),
    ready: fs.existsSync(config.abs(config.tokens.css)),
    // A starter's styles that don't come from Figma (design-system/supplemental/), when the
    // project still has them.
    supplemental: starterSupplemental(config, path.posix.dirname(stylesheet)),
  };

  // 1 and 2. Scaffold beside where the prototype will go, so that a failure leaves
  // nothing behind and the finished folder appears in one move.
  say(`Creating the prototype \`${name}\` (${stack.name}). This downloads the scaffolding tool, so it can take a minute.`);
  fs.mkdirSync(path.join(root, code), { recursive: true });
  const work = fs.mkdtempSync(path.join(root, code, '.new-'));
  // Ctrl+C stops the scaffolding tool, which then counts as failed, and the temporary
  // folder is still cleaned up. Without a listener the script would die where it stands.
  const hold = () => {};
  process.on('SIGINT', hold);
  let commands;
  let starterDid = [];
  let inRegistry = { recorded: 0, left: [] };
  try {
    const [command, ...commandArgs] = scaffoldCommand(stack, name);
    const scaffold = run(command, commandArgs, { cwd: work });
    if (!scaffold.ok || !fs.existsSync(path.join(work, name, 'package.json'))) {
      warn(`uxagent stack-setup: the prototype was not created. Nothing was changed in this workspace.`);
      warn(`  The scaffolding tool did not finish: ${[command, ...commandArgs].join(' ')}`);
      warn('  It is downloaded from npm, so check the internet connection, then run this again. What it printed:');
      for (const line of lastLines(scaffold.output)) warn(line);
      return 1;
    }
    commands = prepare(path.join(work, name), stack, name, appPath, tokens, Boolean(starter));
    if (starter) starterDid = addStarter(path.join(work, name), stack, starter, tokens);
    fs.renameSync(path.join(work, name), target);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
    process.removeListener('SIGINT', hold);
  }

  // 3. The record. The config is the one place the stack and the commands are written.
  updateConfig(root, (raw) => {
    const app = initialApp({ name, path: appPath });
    raw.apps = [...(raw.apps ?? []), { ...app, stack: { ...stack.stack, ...(starter ? { styling: 'tailwind' } : {}) }, commands: { ...app.commands, ...commands } }];
    raw.validate = {
      ...raw.validate,
      globalStylesheets: [...new Set([...(raw.validate?.globalStylesheets ?? []), stylesheet])],
      // `config.validate.ignore` is what is in effect now, defaults included.
      ignore: [...new Set([...config.validate.ignore, `${output}/**`])],
    };
  });

  // The starter's rows in the registry have no code until a prototype holds the
  // components. Now one does.
  if (starter && stack.id === 'react') {
    inRegistry = registryStep(() => recordCode(config.abs(config.paths.registry), starterFiles(starter, appPath)), inRegistry);
  }

  // 4 and 5. From here the prototype exists and is recorded: a failure is one command to rerun.
  say('Installing its packages.');
  const installed = run('npm', ['install', '--no-audit', '--no-fund'], { cwd: target });
  const refreshed = run(process.execPath, [uxagentBin(), 'setup', '--packages', 'skip'], { cwd: root });

  say('');
  say(`uxagent stack-setup: created the prototype \`${name}\` in ${appPath}/. It is built with ${stack.name}, styled with ${starter ? 'Tailwind' : stack.styling}.`);
  say('');
  say('What it did:');
  say(`  Scaffolded ${appPath}/ with ${SCAFFOLDER.name} ${SCAFFOLDER.version} (template ${stack.template})`);
  say(`  Replaced the scaffolder's demo page with a blank starter page. The demo is styled without the design system, so it fails the design check; the starter passes it`);
  for (const line of starterDid) say(`  ${line}`);
  if (inRegistry.recorded) say(`  Recorded ${count(inRegistry.recorded, 'component file')} in the Code column of ${config.paths.registry}, so the catalog and Code Connect find them`);
  if (inRegistry.problem) say(`  Did not record the components' files in the Code column of ${config.paths.registry}, which could not be changed (${inRegistry.problem}). Add them by hand`);
  if (inRegistry.left.length) {
    const [is, was] = inRegistry.left.length === 1 ? ['it is', 'it was'] : ['they are', 'they were'];
    say(`  Left ${count(inRegistry.left.length, 'row')} of ${config.paths.registry} as ${is}, because ${was} changed in this workspace and it is not certain ${is} the starter's: ${sentence(inRegistry.left)}. Add the new file to the Code column of the ones it belongs in`);
  }
  if (installed.ok) say(`  Installed its packages into ${appPath}/node_modules/`);
  const wired = Object.entries(commands).filter(([, command]) => command).map(([role]) => role);
  say(`  Recorded it under \`apps\` in ${CONFIG}: its stack, and its ${sentence(wired)} command${wired.length === 1 ? '' : 's'}`);
  say(`  Told the design check about it, under \`validate\` in ${CONFIG}: ${stylesheet} is its global stylesheet, and ${output}/ is build output to skip`);
  if (tokens.ready) say(`  Loaded the design tokens (${config.tokens.css}) in that stylesheet`);
  if (refreshed.ok) say(`  Ran \`npx uxagent setup\`, so AGENTS.md and the editor rules name ${appPath}/`);

  if (!tokens.ready) {
    say('');
    say(`Design tokens: not loaded yet, because ${config.tokens.css} does not exist until \`npx uxagent design-tokens\` has run.`);
    say(starter
      ? `  Once it has, open ${stylesheet} and remove the comment marks around the theme's @import line and the base layer, as its comments say.`
      : `  Once it has, open ${stylesheet} and remove the comment marks around its @import line. That one line loads the tokens.`);
  }
  if (!installed.ok) {
    warn('');
    warn(`uxagent stack-setup: the prototype is created and recorded, but its packages were not installed, so it will not start yet.`);
    warn(`  Check the internet connection, then run: npm --prefix ${appPath} install`);
    warn('  What npm printed:');
    for (const line of lastLines(installed.output)) warn(line);
  }
  if (!refreshed.ok) {
    warn('');
    warn(`uxagent stack-setup: AGENTS.md and the editor rules do not name ${appPath}/ yet, because \`npx uxagent setup\` did not finish.`);
    warn('  Run it yourself: npx uxagent setup');
    warn('  What it printed:');
    for (const line of lastLines(refreshed.output)) warn(line);
  }

  if (installed.ok && commands.dev) {
    say('');
    say('Start it, from this workspace\'s root:');
    say(`  ${commands.dev}`);
    say('  Then open the address it prints (usually http://localhost:5173). Stop it with Ctrl+C.');
  }
  say('');
  say(`To save this step in git: git add -A && git commit -m "Add the prototype ${name}"`);
  say(config.apps.length
    ? `Commands that work on one prototype now need to be told which: \`--app ${name}\`.`
    : 'Next: ask your agent to run /uxagent-setup. It brings in your design system and sets up the checks. Without an agent, `npx uxagent setup --status` shows what is left.');
  return installed.ok && refreshed.ok ? 0 : 1;
}

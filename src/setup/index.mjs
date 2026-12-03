// `npx uxagent setup`: the only installer. It always runs from the package.
//
// A bare run detects the situation, asks what it must (ask.mjs), then installs or updates:
// it writes the package's skills and docs into `.uxagent/.library/`, writes the stubs,
// rules, and sections that point agents at them, seeds the starter files, and records all
// of it in the lock. Everything is asked and planned before anything is written.
//
// An update rewrites the library and asks nothing. Scripts are not part of it: they run
// from the installed package. What the project made its own is in
// `.uxagent/customizations/`, which setup never writes.
import fs from 'node:fs';
import path from 'node:path';
import { AnswerError, EXIT_NEEDS_ANSWER, createAsker } from '../cli/ask.mjs';
import { AGENT_TOOLS, CONFIG_REL, CUSTOM_DIR, MODES, initialApp, initialConfig } from '../config/defaults.mjs';
import { ConfigError, findRoot, loadConfig, resolveConfig } from '../config/load.mjs';
import { detect } from './detect.mjs';
import { KIT_STEPS, firstPrototypeRun } from './prototype.mjs';
import { addCommand, addPackages, findPackage, missingPackages, versionNotes } from './packages.mjs';
import { apply, describe, describeEdited, describeLeftAlone, pending, plan, planReset } from './plan.mjs';
import { LIBRARY, PKG_NAME, VERSION, posix, sentence } from './reference.mjs';
import { ChecklistError, PROJECT_CHECKLIST, status } from './status.mjs';

const HELP = `Usage: npx uxagent setup [options]

Sets uxagent up in this folder, or updates a project that already has it. Run it again
at any time: it only changes what is out of date.

  (no options)          Install here, or update. Writes uxagent's skills and docs into
                        ${LIBRARY}/, and points your agent tools at them.
  --check               Report what a run would change. Changes nothing. Exits 1 if
                        anything would change or a file in ${LIBRARY}/ was edited
                        here; 0 if the project is up to date.
  --status              Show setup progress against the checklist. Changes nothing.
  --reset <file>...     Put a file setup wrote, or a folder of them, back as uxagent
                        writes it.
  --reset               Put every skill, doc, and stub back. Your config, setup status,
                        ${CUSTOM_DIR}/, ux/, and design-system/ are not touched.
                        Lists what it will overwrite and asks first.

What is whose:
  ${LIBRARY}/        uxagent's skills and docs. Setup rewrites them on every
                             update. Do not edit them: setup stops on an edited one.
  ${CUSTOM_DIR}/   This project's own versions of uxagent's scripts and
                             skills, and the docs it adds. Setup never writes there.
                             \`npx uxagent customize\` makes and manages them.
  Scripts run from the installed uxagent package, so installing a new uxagent updates
  them. Run setup afterwards to bring the skills and docs along.

Answers, for when setup has a question and cannot ask (it then exits with code 3):
  --mode <prototype|production>   What a new folder is for.
  --packages <add|skip>           Add the packages the scripts need as dev dependencies.
  --design-system <folder>        Where the design-system sources go, when design-system/
                                  is already taken.
  --kit <migrate|keep>            What to do in an old prototyping-kit workspace.
  --yes                           Go ahead with --reset.

Paths are relative to the project root.

To try a version of uxagent that is not on npm, set UXAGENT_PACKAGE to where it is (a
tarball, a folder, or a git URL). Setup then installs uxagent itself from there.`;

class UsageError extends Error {}

const MODE_LABELS = { prototype: 'Prototype', production: 'Production' };
const TOOL_NAMES = { claude: 'Claude Code', cursor: 'Cursor', copilot: 'Copilot', gemini: 'Gemini', antigravity: 'Antigravity' };

function parse(argv) {
  const opts = { action: null, targets: [], answers: [] };
  const setAction = (name) => {
    if (opts.action && opts.action !== name) throw new UsageError('Use one of --check, --status, and --reset at a time.');
    opts.action = name;
  };
  for (let i = 0; i < argv.length; i++) {
    const [arg, inline] = argv[i].startsWith('--') && argv[i].includes('=') ? argv[i].split(/=(.*)/s) : [argv[i]];
    const value = () => {
      const v = inline ?? argv[++i];
      if (v === undefined || v.startsWith('--')) throw new UsageError(`${arg} needs a value.`);
      opts.answers.push(arg, v);
      return v;
    };
    const files = () => {
      while (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) opts.targets.push(argv[++i]);
    };
    if (arg === '--help' || arg === '-h') setAction('help');
    else if (arg === '--check') setAction('check');
    else if (arg === '--status') setAction('status');
    else if (arg === '--reset') { setAction('reset'); files(); }
    else if (arg === '--mode') opts.mode = value();
    else if (arg === '--packages') opts.packages = value();
    else if (arg === '--design-system') opts.designSystem = value();
    else if (arg === '--kit') opts.kit = value();
    else if (arg === '--yes') { opts.yes = true; opts.answers.push(arg); }
    else throw new UsageError(`Unknown option \`${argv[i]}\`.`);
  }
  return opts;
}

// A path the user typed, as a path relative to the project root with forward slashes.
function projectRelative(root, cwd, given) {
  const fromCwd = path.resolve(cwd, given);
  const file = !fs.existsSync(fromCwd) && fs.existsSync(path.resolve(root, given)) ? path.resolve(root, given) : fromCwd;
  return posix(path.relative(root, file)).replace(/\/+$/, '');
}

// `$schema` in a new config: the schema inside the installed package, wherever that is.
function schemaPath(root) {
  const dir = findPackage(root, PKG_NAME);
  return `../${dir ? posix(path.relative(root, dir)) : `node_modules/${PKG_NAME}`}/schema/config.schema.json`;
}

// ---------------------------------------------------------------------------------------
// A first run: no config yet. Asks what the folder is for, and returns the config to
// write, or an exit code when there is nothing to install. Nothing is written here.

async function firstRun(root, opts, asker, log) {
  const found = detect(root);
  let situation = found.situation;

  if (situation === 'kit') {
    const kit = await asker.ask({
      id: 'kit',
      question: 'This looks like a workspace made from the old prototyping-kit template (it has Agents/ and Docs/Design system/). uxagent replaces that template. What should setup do?',
      flag: '--kit',
      choices: [
        { value: 'migrate', label: 'Start a new prototype workspace and move the kit\'s content into it by hand. Setup prints the steps and changes nothing here.' },
        { value: 'keep', label: 'Leave the kit\'s files alone and set uxagent up beside them, as in any existing codebase.' },
      ],
      answer: opts.kit,
    });
    if (kit === 'migrate') {
      for (const line of KIT_STEPS) log(line);
      return { code: 1 };
    }
    situation = 'codebase';
  }

  // An existing codebase is installed around, in Production mode. A bare folder could be
  // either, so that is asked.
  let mode = opts.mode;
  if (situation === 'bare') {
    mode = await asker.ask({
      id: 'mode',
      question: 'This folder has no code in it yet. What is it for?',
      flag: '--mode',
      choices: [
        { value: 'prototype', label: 'A new workspace for prototypes. uxagent sets up everything, including git workflow, linting, and CI.' },
        { value: 'production', label: 'A codebase that will have its own conventions. uxagent adds the design system and leaves git, linting, and CI alone.' },
      ],
      answer: opts.mode,
    });
  } else if (mode !== undefined && !Object.hasOwn(MODES, mode)) {
    throw new AnswerError(`\`--mode\` takes \`prototype\` or \`production\`, not \`${mode}\`.`);
  }
  if (mode === 'prototype') return firstPrototypeRun(root, opts, { bare: situation === 'bare', schema: schemaPath(root), tools: TOOL_NAMES, log });
  mode ??= 'production'; // Also what the rest of the plan assumes while the mode question is open.

  // The design-system folder. Its starter files never go into a folder that is in use.
  const taken = (folder) => {
    const dir = path.join(root, folder);
    return fs.existsSync(dir) && fs.readdirSync(dir).length > 0;
  };
  const clean = (folder) => posix(path.normalize(folder)).replace(/\/+$/, '');
  let designSystem = 'design-system';
  if (opts.designSystem !== undefined || taken(designSystem)) {
    designSystem = await asker.ask({
      id: 'design-system',
      question: 'design-system/ already exists and has files in it. Which folder should hold the design-system sources (tokens, guidelines, the component registry)?',
      flag: '--design-system',
      placeholder: '<folder>',
      answer: opts.designSystem,
      check: (folder) => {
        const rel = clean(folder);
        if (path.isAbsolute(folder) || rel === '.' || rel.split('/').includes('..')) return `\`--design-system\` must be a folder inside the project, relative to its root, not \`${folder}\`.`;
        return taken(rel) ? `${rel}/ already exists and has files in it. Choose another folder with \`--design-system <folder>\`, for example ux/design-system.` : null;
      },
    }) ?? designSystem;
    designSystem = clean(designSystem);
  }

  // In a new repo, wire every agent tool. In an existing one, only the tools it already uses.
  const agents = situation === 'codebase' && found.agents.length ? found.agents : AGENT_TOOLS;
  const raw = initialConfig({ mode, agents, paths: { designSystem }, apps: [initialApp({ path: found.source })] });
  raw.$schema = schemaPath(root);
  const config = resolveConfig(raw, root); // Stops here, before anything is written, if this made a bad config.

  const lines = [
    `uxagent setup: setting up uxagent ${VERSION} in ${MODE_LABELS[mode]} mode, for ${sentence(agents.map((a) => TOOL_NAMES[a]))}.`,
    `  The app's code is taken to be under ${found.source}/. If it is somewhere else, change \`path\` under \`apps\` in ${CONFIG_REL} and run \`npx uxagent setup\` again.`,
  ];
  if (!fs.existsSync(path.join(root, '.git'))) lines.push('  Note: this folder is not a git repository yet. Run `git init` so changes can be reviewed and undone.');
  return { config, lines, configWrite: { path: CONFIG_REL, kind: 'config', action: 'create', bytes: `${JSON.stringify(raw, null, 2)}\n` } };
}

// ---------------------------------------------------------------------------------------
// The bare run, and `--reset` with no file.

async function run(opts, { cwd, log, input, output, interactive, spawn }) {
  const resetAll = opts.action === 'reset';
  const asker = createAsker({ command: 'npx uxagent setup', args: [...(resetAll ? ['--reset'] : []), ...opts.answers], input, output, interactive });
  try {
    const found = findRoot(cwd);
    const root = found ?? path.resolve(cwd);
    let config;
    let first = null;
    if (found) {
      config = loadConfig({ root });
    } else {
      if (resetAll) throw new ConfigError(`No ${CONFIG_REL} found here or in a parent folder, so there is nothing to reset. Run \`npx uxagent setup\` first.`);
      first = await firstRun(root, opts, asker, log);
      if (first.code !== undefined) return first.code;
      config = first.config;
    }

    const result = plan(config, { reset: resetAll ? 'all' : null });
    if (first) result.writes.unshift(first.configWrite);

    // A library file that was edited here stops the run, before any question: setup does
    // not overwrite it, and does not leave the library half updated around it.
    if (result.edited.length) {
      log('uxagent setup: stopped before changing anything.');
      for (const line of describeEdited(result)) log(`  ${line}`);
      log('  Then run `npx uxagent setup` again.');
      return 1;
    }

    // A full reset says what it will overwrite, and asks.
    const overwrite = resetAll ? result.writes.filter((w) => w.action === 'restore') : [];
    if (overwrite.length) {
      const go = await asker.ask({
        id: 'reset',
        question: `--reset will replace ${overwrite.length === 1 ? 'this file' : `these ${overwrite.length} files`}, which ${overwrite.length === 1 ? 'was' : 'were'} changed in this project, with uxagent's version${overwrite.length === 1 ? '' : 's'}. The changes are lost unless they are committed in git.`,
        detail: overwrite.map((w) => w.path),
        flag: '--yes',
        confirm: true,
        answer: opts.yes,
      });
      if (go === false) {
        log('uxagent setup --reset: nothing was changed.');
        return 0;
      }
    }

    // The packages the scripts import. The project owns them, so adding is asked.
    const missing = missingPackages(root, result.scripts);
    let packages = 'none';
    if (missing.length) {
      packages = await asker.ask({
        id: 'packages',
        question: `${missing.length === 1 ? 'A package' : `${missing.length} packages`} that uxagent's scripts need ${missing.length === 1 ? 'is' : 'are'} not installed in this project. Add ${missing.length === 1 ? 'it as a dev dependency' : 'them as dev dependencies'}?`,
        detail: missing.map((p) => `${p.name}@${p.version}  (${p.name === PKG_NAME ? 'uxagent itself: every command runs from it' : `for ${sentence(p.for)}`})`),
        flag: '--packages',
        choices: [
          { value: 'add', label: `Add them now: ${addCommand(root, missing).join(' ')}` },
          { value: 'skip', label: 'Leave them out. The commands that need them will say so until they are added.' },
        ],
        answer: opts.packages,
        fallback: 'add',
      });
    } else if (opts.packages !== undefined && !['add', 'skip'].includes(opts.packages)) {
      throw new AnswerError(`\`--packages\` takes \`add\` or \`skip\`, not \`${opts.packages}\`.`);
    }

    if (asker.pending.length) {
      asker.report(log);
      return EXIT_NEEDS_ANSWER;
    }

    // Everything is answered. From here on, things change.
    const changes = pending(result);
    apply(result);

    if (first) {
      for (const line of first.lines) log(line);
    } else if (resetAll) {
      log(overwrite.length ? 'uxagent setup --reset: done.' : 'uxagent setup --reset: no file was changed in this project, so there was nothing to put back.');
    } else if (!changes) {
      log(`uxagent setup: up to date (uxagent ${VERSION}, ${MODE_LABELS[config.mode]} mode). Nothing to change.`);
    } else if (!result.previousVersion) {
      // A config with no lock: somebody wrote the config by hand, or the lock was lost.
      log(`uxagent setup: set up uxagent ${VERSION} from the config that was already here.`);
    } else {
      log(`uxagent setup: updated${result.previousVersion !== VERSION ? ` from uxagent ${result.previousVersion} to ${VERSION}` : ''}.`);
    }
    if (!first && opts.mode !== undefined && opts.mode !== config.mode) {
      log(`  Note: this project is already set up in ${MODE_LABELS[config.mode]} mode, so \`--mode\` was not used. To change the mode, edit \`mode\` in ${CONFIG_REL} and run \`npx uxagent setup\` again.`);
    }
    const did = describe(result, { applied: true });
    if (did.length) log(first ? '\nWhat it did:' : 'What it did:');
    for (const line of did) log(line);
    for (const line of describeLeftAlone(result)) log(line);
    for (const note of [...result.notes, ...versionNotes(root, result.scripts)]) log(`Note: ${note}`);

    let code = 0;
    if (packages === 'add') {
      log(`Adding ${missing.length === 1 ? 'a package' : `${missing.length} packages`}: ${addCommand(root, missing).join(' ')}`);
      const added = addPackages(root, missing, { ...(spawn ? { run: spawn } : {}), stdio: asker.interactive ? 'inherit' : 'pipe' });
      const still = missingPackages(root, result.scripts);
      if (added.ok && !still.length) {
        log(`  Added ${sentence(missing.map((p) => p.name))} as dev dependencies${added.createdManifest ? ', and created package.json to record them' : ''}.`);
      } else {
        log(`  That did not work${still.length ? `: ${sentence(still.map((p) => p.name))} ${still.length === 1 ? 'is' : 'are'} still not installed` : ''}. Run it yourself and read what it prints:`);
        log(`    ${added.command}`);
        code = 1;
      }
    } else if (packages === 'skip') {
      log(`Not installed: ${sentence(missing.map((p) => `${p.name}@${p.version}`))}.`);
      log(`  ${sentence([...new Set(missing.flatMap((p) => p.for))].map((name) => `\`npx uxagent ${result.scripts.find((s) => s.name === name)?.command ?? name}\``))} will not run until they are added: \`npx uxagent setup --packages add\`, or \`${addCommand(root, missing).join(' ')}\`.`);
    }

    // A prototype workspace ends its own first run: the first commit, and its next steps.
    if (first?.finish) {
      for (const line of first.finish(result, spawn)) log(line);
      return code;
    }
    if (first) {
      if (config.mode === 'production') {
        log('\nIn Production mode this repo\'s own git workflow, linters, and CI stay in charge, so uxagent\'s `workflow`, `lint`, and `ci` modules are off.');
        log(`  /uxagent-setup offers them. To turn one on yourself, set it to true under \`modules\` in ${CONFIG_REL} and run \`npx uxagent setup\` again.`);
      }
      log('\nNext: ask your agent to run /uxagent-setup. It checks what this repo has and walks you through the rest.');
      log(`  Without an agent: \`npx uxagent setup --status\` shows what is left, and ${PROJECT_CHECKLIST} says how to do each item.`);
    }
    return code;
  } finally {
    asker.close();
  }
}

// ---------------------------------------------------------------------------------------
// The other invocations.

function check({ cwd, log }) {
  if (!findRoot(cwd)) {
    log('uxagent setup --check: uxagent is not set up here. `npx uxagent setup` would install it.');
    return 1;
  }
  const config = loadConfig({ cwd });
  const result = plan(config);
  const changes = pending(result);
  const stopped = result.edited.length > 0;
  log(stopped ? 'uxagent setup --check: `npx uxagent setup` would stop, having changed nothing.'
    : changes ? 'uxagent setup --check: out of date. `npx uxagent setup` would make these changes:'
      : `uxagent setup --check: up to date (uxagent ${VERSION}).`);
  for (const line of describeEdited(result)) log(`  ${line}`);
  if (stopped && changes) log('After that, it would make these changes:');
  const would = describe(result, { applied: false });
  for (const line of would) log(line);
  if (changes && !would.length) log(`  Would update ${config.paths.lock}`);
  for (const line of describeLeftAlone(result)) log(line);
  const missing = missingPackages(config.root, result.scripts);
  if (missing.length) log(`Not installed: ${sentence(missing.map((p) => `${p.name}@${p.version}`))}. \`npx uxagent setup --packages add\` adds them.`);
  for (const note of [...result.notes, ...versionNotes(config.root, result.scripts)]) log(`Note: ${note}`);
  return changes || stopped ? 1 : 0;
}

function reset(opts, { cwd, log }) {
  const config = loadConfig({ cwd });
  const targets = opts.targets.map((t) => projectRelative(config.root, cwd, t));
  const result = planReset(config, targets);
  if (result.problems.length) {
    log('uxagent setup --reset: nothing was changed.');
    for (const problem of result.problems) log(`  ${problem}`);
    return 2;
  }
  apply(result);
  log(`uxagent setup --reset: ${result.writes.length ? 'done.' : 'nothing to put back.'}`);
  for (const w of result.writes) log(`  ${w.action === 'restore' ? 'Restored' : 'Created'} ${w.path}`);
  for (const rel of result.unchanged) log(`  Already uxagent's version: ${rel}`);
  for (const rel of result.skipped) log(`  Left alone: ${rel} was not written by uxagent.`);
  return 0;
}

// `io` is for tests: the folder to run in, where to print, and how to ask and install.
export async function cli(argv, io = {}) {
  const ctx = { cwd: process.cwd(), log: console.log, error: console.error, ...io };
  try {
    const opts = parse(argv);
    if (opts.action === 'help') {
      ctx.log(HELP);
      return 0;
    }
    if (opts.action === 'status') return status(loadConfig({ cwd: ctx.cwd }), { log: ctx.log });
    if (opts.action === 'check') return check(ctx);
    if (opts.targets.length) return reset(opts, ctx);
    return await run(opts, ctx);
  } catch (err) {
    if (err instanceof UsageError) {
      ctx.error(`uxagent setup: ${err.message} See \`npx uxagent setup --help\`.`);
      return 2;
    }
    if (err instanceof AnswerError || err instanceof ChecklistError) {
      ctx.error(`uxagent setup: ${err.message}`);
      return 2;
    }
    throw err;
  }
}

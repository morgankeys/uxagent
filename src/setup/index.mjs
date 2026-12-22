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
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { AnswerError, EXIT_NEEDS_ANSWER, createAsker } from '../cli/ask.mjs';
import { AGENT_TOOLS, CONFIG_REL, CUSTOM_DIR, DEFAULT_PATHS, MODES, STATE_DIR, initialApp, initialConfig } from '../config/defaults.mjs';
import { ConfigError, findRoot, loadConfig, resolveConfig } from '../config/load.mjs';
import { changedSince } from './customize.mjs';
import { detect } from './detect.mjs';
import { isRepo, notIgnored } from './git.mjs';
import { KIT_STEPS, firstPrototypeRun } from './prototype.mjs';
import { addCommand, addPackages, findPackage, installedSelf, installedVersion, missingPackages, packageManager, plugAndPlay, plugAndPlayLines, versionNotes } from './packages.mjs';
import { apply, describe, describeEdited, describeLeftAlone, describeUnpaired, pending, plan, planReset } from './plan.mjs';
import { LIBRARY, PKG_NAME, VERSION, posix, sentence } from './reference.mjs';
import { ChecklistError, PROJECT_CHECKLIST, status } from './status.mjs';
import { missingFiles, starterCheckLines, starterChecks, writeMissing } from './starter-checks.mjs';
import { StarterError, applyStarter, buildStarterTheme, downloadFigma, figmaPath, findStarter, listStarters, stackChoices, stackPackages, starterChoices, starterLines, starterRefusal } from './starters.mjs';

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
  --packages <add|skip>           Add the packages the scripts need as dev dependencies,
                                  and uxagent itself when it is not installed in the
                                  project (without it, setup stops). A prototype
                                  workspace gets them without being asked.
  --git <init|skip>               Start a git repository, when setting up around a
                                  codebase in a folder that is not one.
  --design-system <folder>        Where the design-system sources go, when design-system/
                                  is already taken.
  --kit <migrate|keep>            What to do in an old prototyping-kit workspace.
  --starter <name|none>           Start the design system from a starter (asked on the
                                  first run in a folder with no code). \`none\` brings
                                  your own. A starter is applied once, to a project with
                                  no design system: its files are the project's after.
  --starter-stack <default|none>  How the starter's components get into code: its own
                                  stack, or a description of each to build in any stack.
  --starter-config add            Write the files around a starter's default stack that
                                  are missing (components.json, the global stylesheet,
                                  src/lib/utils.ts, tsconfig.json, Vite's config).
                                  Never changes a file that exists. \`--check\` lists them.
  --yes                           Go ahead with --reset.

Paths are relative to the project root.

To try a version of uxagent that is not on npm, set UXAGENT_PACKAGE to where it is (a
tarball, a folder, or a git URL). Setup then installs uxagent itself from there.`;

class UsageError extends Error {}

// After uxagent was updated: the project's customizations that uxagent changed its own
// version of since the version the project was set up with. A report, and no more: the
// project's versions are not touched, and nothing here makes `--check` fail.
function customizationReport(root, since, { applied }) {
  if (!since || since === VERSION) return [];
  const changed = changedSince(root, since);
  if (!changed.length) return [];
  const lines = [`Since ${since}, uxagent changed its own version of ${changed.length === 1 ? 'a script or skill' : `${changed.length} scripts or skills`} this project has customized. ${applied ? (changed.length === 1 ? 'This project\'s version was not touched' : 'This project\'s versions were not touched') : 'An update does not touch this project\'s versions'}. To see what changed:`];
  for (const item of changed) lines.push(`  ${item.command}  (changed in ${sentence(item.versions)})`);
  lines.push('  Bring across what you want by hand. Nothing has to be: a customization that works can stay as it is.');
  return lines;
}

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
    // `--reset=<file>` names the first file; without it, `--reset` would put everything back.
    const files = () => {
      if (inline === '') throw new UsageError('`--reset=` names no file. To put one file back: `--reset <file>`. To put everything back: `--reset` alone.');
      if (inline !== undefined) opts.targets.push(inline);
      while (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) opts.targets.push(argv[++i]);
    };
    // `--yes=false` is not a no: a flag that takes no value refuses one, so it is never
    // read as the plain flag.
    if (inline !== undefined && ['--help', '--check', '--status', '--yes'].includes(arg)) {
      throw new UsageError(`\`${arg}\` takes no value, so \`${argv[i]}\` is not an option.`);
    }
    if (arg === '--help' || arg === '-h') setAction('help');
    else if (arg === '--check') setAction('check');
    else if (arg === '--status') setAction('status');
    else if (arg === '--reset') { setAction('reset'); files(); }
    else if (arg === '--mode') opts.mode = value();
    else if (arg === '--packages') opts.packages = value();
    else if (arg === '--design-system') opts.designSystem = value();
    else if (arg === '--kit') opts.kit = value();
    else if (arg === '--git') opts.git = value();
    else if (arg === '--starter') opts.starter = value();
    else if (arg === '--starter-stack') opts.starterStack = value();
    else if (arg === '--starter-config') opts.starterConfig = value();
    else if (arg === '--yes') { opts.yes = true; opts.answers.push(arg); }
    else throw new UsageError(`Unknown option \`${argv[i]}\`.`);
  }
  if (opts.starterConfig !== undefined && opts.starterConfig !== 'add') throw new UsageError(`\`--starter-config\` takes \`add\`, not \`${opts.starterConfig}\`.`);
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
  const dir = installedSelf(root);
  return `../${dir ? posix(path.relative(root, dir)) : `node_modules/${PKG_NAME}`}/schema/config.schema.json`;
}

// The stack question, once a starter is chosen and it has stacks to choose from.
async function askStack(starter, opts, asker) {
  const choices = starter ? stackChoices(starter) : [];
  if (!choices.length) return null;
  return await asker.ask({
    id: 'starter-stack',
    question: `How do you want the ${starter.title} starter's components in code?`,
    flag: '--starter-stack',
    choices,
    answer: opts.starterStack,
  }) ?? null;
}

// ---------------------------------------------------------------------------------------
// A first run: no config yet. Asks what the folder is for, and returns the config to
// write, or an exit code when there is nothing to install. Nothing is written here.

async function firstRun(root, opts, asker, log, starters) {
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
  // Where to start the design system from. Asked only in a bare folder: an existing
  // codebase may have a design system already (building one from its code is another
  // story). `--starter` given there still works, and still never writes over a file.
  let starter = null;
  if (situation === 'bare' && starters.length) {
    const name = await asker.ask({
      id: 'starter',
      question: 'Do you want to start from a starter design system? uxagent can set one up for you to build on: its tokens, a Figma file to copy, and its docs. Choose one, or none to bring your own.',
      flag: '--starter',
      choices: starterChoices(starters),
      answer: opts.starter,
    });
    if (name !== undefined) starter = findStarter(name, starters);
  } else if (opts.starter !== undefined) {
    starter = findStarter(opts.starter, starters);
  }
  const stack = await askStack(starter, opts, asker);

  if (mode === 'prototype') return firstPrototypeRun(root, opts, { bare: situation === 'bare', schema: schemaPath(root), tools: TOOL_NAMES, log, starter, stack });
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
        // What the config loader refuses (see `contentFoldersProblem()`), said of the flag.
        const within = (outer, inner) => inner === outer || inner.startsWith(`${outer}/`);
        if (within(STATE_DIR, rel)) return `\`--design-system\` cannot be ${STATE_DIR}/ or a folder inside it, not \`${folder}\`: ${STATE_DIR}/ is uxagent's own folder, where setup writes and removes files. Choose another folder, for example docs/design-system.`;
        if (rel === DEFAULT_PATHS.ux) return `\`--design-system\` cannot be the UX folder (${DEFAULT_PATHS.ux}/): the two are two folders. Choose another folder, for example docs/design-system.`;
        return taken(rel) ? `${rel}/ already exists and has files in it. Choose another folder with \`--design-system <folder>\`, for example docs/design-system.` : null;
      },
    }) ?? designSystem;
    designSystem = clean(designSystem);
  }

  // In a new repo, wire every agent tool. In an existing one, only the tools it already uses.
  const agents = situation === 'codebase' && found.agents.length ? found.agents : AGENT_TOOLS;
  const raw = initialConfig({ mode, agents, paths: { designSystem }, apps: [initialApp({ path: found.source })] });
  raw.$schema = schemaPath(root);
  const kept = applyStarter(raw, starter, stack);
  const config = resolveConfig(raw, root); // Stops here, before anything is written, if this made a bad config.

  const lines = [
    `uxagent setup: setting up uxagent ${VERSION} in ${MODE_LABELS[mode]} mode, for ${sentence(agents.map((a) => TOOL_NAMES[a]))}.`,
    `  The app's code is taken to be under ${found.source}/. If it is somewhere else, change \`path\` under \`apps\` in ${CONFIG_REL} and run \`npx uxagent setup\` again.`,
  ];
  return { config, lines, starter, stack, starterKept: kept, configWrite: { path: CONFIG_REL, kind: 'config', action: 'create', bytes: `${JSON.stringify(raw, null, 2)}\n` } };
}

// `--starter` on a later run: applied to a project that has no design system yet, and
// refused once it has one. Returns the starter and the config to write, or null.
async function laterStarter(config, opts, starters, asker) {
  if (opts.starter === undefined) return null;
  const starter = findStarter(opts.starter, starters);
  if (!starter) return null;
  const refusal = starterRefusal(config);
  if (refusal) throw new AnswerError(`${refusal} Nothing was changed.`);
  const stack = await askStack(starter, opts, asker);
  const raw = structuredClone(config.raw);
  const kept = applyStarter(raw, starter, stack);
  return {
    starter,
    stack,
    kept,
    config: resolveConfig(raw, config.root),
    configWrite: { path: CONFIG_REL, kind: 'config', action: 'update', bytes: `${JSON.stringify(raw, null, 2)}\n` },
  };
}

// ---------------------------------------------------------------------------------------
// The bare run, and `--reset` with no file.

// The command a person runs again with the answers, when setup has a question and cannot
// ask. It is `npx uxagent setup` with the answers already given, unless setup was run by
// another uxagent command that has to be run again in its place. That command says so in
// UXAGENT_RERUN_AS, an internal environment variable that holds its own words, for example
// `npx uxagent create-prototype my-idea`. The mode is then that command's own answer, so
// `--mode` is left out. Nobody sets the variable by hand.
function rerunCommand(opts, resetAll) {
  const args = [...(resetAll ? ['--reset'] : []), ...opts.answers];
  const as = (process.env.UXAGENT_RERUN_AS ?? '').trim();
  if (!as) return { command: 'npx uxagent setup', args };
  const mode = args.indexOf('--mode');
  if (mode >= 0) args.splice(mode, 2);
  return { command: as, label: as.replace(/^npx /, '').split(/\s+/).slice(0, 2).join(' '), args };
}

async function run(opts, { cwd, log, input, output, interactive, spawn, platform, starters: startersDir, fetch: fetchFile = globalThis.fetch, designTokens }) {
  const resetAll = opts.action === 'reset';
  const asker = createAsker({ ...rerunCommand(opts, resetAll), input, output, interactive });
  try {
    const found = findRoot(cwd);
    const root = found ?? path.resolve(cwd);
    const starters = listStarters(startersDir);
    let config;
    let first = null;
    let later = null;
    if (found) {
      config = loadConfig({ root });
      later = resetAll ? null : await laterStarter(config, opts, starters, asker);
      if (later) config = later.config;
    } else {
      if (resetAll) throw new ConfigError(`No ${CONFIG_REL} found here or in a parent folder, so there is nothing to reset. Run \`npx uxagent setup\` first.`);
      first = await firstRun(root, opts, asker, log, starters);
      if (first.code !== undefined) return first.code;
      config = first.config;
    }
    const applying = first ? { starter: first.starter, stack: first.stack ?? null, kept: first.starterKept ?? [] } : later;

    const result = plan(config, { reset: resetAll ? 'all' : null, starter: applying?.starter ?? null, stack: applying?.stack ?? null });
    if (first) result.writes.unshift(first.configWrite);
    if (later) result.writes.unshift(later.configWrite);

    // A library file that was edited here stops the run, before any question: setup does
    // not overwrite it, and does not leave the library half updated around it. So does a
    // file whose uxagent markers are not a pair: setup cannot tell which text is its own.
    if (result.edited.length || result.unpaired.length) {
      log('uxagent setup: stopped before changing anything.');
      for (const line of [...describeEdited(result), ...describeUnpaired(result)]) log(`  ${line}`);
      log('  Then run `npx uxagent setup` again.');
      return 1;
    }

    // The packages the scripts import, and uxagent itself. With Yarn Plug'n'Play there is
    // no node_modules for them to be found in, now or after adding them, so there is
    // nothing to ask: setup stops, and says what to change.
    const missing = missingPackages(root, result.scripts);
    const pnp = missing.length ? plugAndPlay(root) : null;
    if (pnp) {
      log('uxagent setup: stopped before changing anything.');
      for (const line of plugAndPlayLines(pnp)) log(`  ${line}`);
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

    // The project owns its packages. A prototype workspace is uxagent's to set up, so
    // there the missing ones are added without a question. Around a codebase, adding to
    // its dependencies is asked.
    // Not in the project: this run comes from somewhere else (a bare `npx uxagent`, or a
    // global install). A project needs its own uxagent, so that its commands run the
    // version that wrote its skills and docs.
    const self = missing.some((p) => p.name === PKG_NAME);
    const others = missing.filter((p) => p.name !== PKG_NAME);
    const stray = self ? findPackage(root, PKG_NAME) : null;
    const other = stray && (installedVersion(stray) ?? 'another version');
    const choices = ['add', 'skip'];
    let packages = 'none';
    if (opts.packages !== undefined && !choices.includes(opts.packages)) {
      throw new AnswerError(`\`--packages\` takes \`add\` or \`skip\`, not \`${opts.packages}\`.`);
    }
    if (missing.length && config.mode === 'prototype') {
      packages = opts.packages ?? 'add';
    } else if (self) {
      packages = await asker.ask({
        id: 'packages',
        question: `${other ? `The uxagent this project would use is ${other}, and this run is ${VERSION}, from` : 'uxagent is not installed in this project: this run comes from'} somewhere else (a bare \`npx uxagent\`, or a global install). A project needs its own, so that every command runs the version its skills and docs were written by. Setup will add uxagent as a dev dependency${others.length ? `, with the ${others.length === 1 ? 'package' : `${others.length} packages`} its scripts need` : ''}:`,
        detail: [addCommand(root, missing).join(' '), ...others.map((p) => `${p.name}@${p.version}  (for ${sentence(p.for)})`)],
        flag: '--packages',
        choices: [
          { value: 'add', label: 'Add it now, and set the project up.' },
          { value: 'skip', label: 'Stop here. Nothing is changed.' },
        ],
        answer: opts.packages,
        fallback: 'add',
      });
    } else if (missing.length) {
      packages = await asker.ask({
        id: 'packages',
        question: `${missing.length === 1 ? 'A package' : `${missing.length} packages`} that uxagent's scripts need ${missing.length === 1 ? 'is' : 'are'} not installed in this project. Add ${missing.length === 1 ? 'it as a dev dependency' : 'them as dev dependencies'}?`,
        detail: missing.map((p) => `${p.name}@${p.version}  (for ${sentence(p.for)})`),
        flag: '--packages',
        choices: [
          { value: 'add', label: `Add them now: ${addCommand(root, missing).join(' ')}` },
          { value: 'skip', label: 'Leave them out. The commands that need them will say so until they are added.' },
        ],
        answer: opts.packages,
        fallback: 'add',
      });
    }

    // Around a codebase that is not in git yet, on a first run: offer to start a
    // repository. A prototype workspace gets one without asking (see prototype.mjs).
    let startGit = 'none';
    if (opts.git !== undefined && !['init', 'skip'].includes(opts.git)) {
      throw new AnswerError(`\`--git\` takes \`init\` or \`skip\`, not \`${opts.git}\`.`);
    }
    if (first && config.mode === 'production' && !isRepo(root)) {
      startGit = await asker.ask({
        id: 'git',
        question: 'This folder is not a git repository. Start one here?',
        detail: [
          'With git, every change an agent makes can be reviewed before it is kept, and undone after.',
          'Setup only runs `git init`: it commits nothing. /uxagent-setup can then manage branches and commits for you (the `workflow` module), if you want that.',
        ],
        flag: '--git',
        choices: [
          { value: 'init', label: 'Start a repository here: git init' },
          { value: 'skip', label: 'Not now.' },
        ],
        answer: opts.git,
        fallback: 'init',
      });
    }

    if (asker.pending.length) {
      asker.report(log);
      return EXIT_NEEDS_ANSWER;
    }

    // uxagent itself is not in the project, and adding it was declined: there is nothing
    // to set up with.
    if (self && packages === 'skip') {
      log('uxagent setup: stopped. Nothing was changed.');
      log(`  uxagent has to be installed in this project before it can be set up. To add it yourself${others.length ? ', with the packages its scripts need' : ''}:`);
      log(`    ${addCommand(root, missing).join(' ')}`);
      log('  Then run `npx uxagent setup` again.');
      return 1;
    }

    // Everything is answered. From here on, things change. What this run writes after the
    // plan is looked at with it, so a link that leads outside the project stops the run
    // before anything is written: the starter's Figma file, and the files of
    // `--starter-config add` (the ones missing now; the plan itself writes some of them).
    const changes = pending(result);
    const also = [];
    if (applying?.starter?.figma?.file && !fs.existsSync(config.abs(figmaPath(config, applying.starter)))) also.push(figmaPath(config, applying.starter));
    if (opts.starterConfig === 'add') also.push(...missingFiles(config, starters));
    apply(result, { also });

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
    // The other answers to questions only a first run asks. Given later, they change
    // nothing, and saying so beats leaving somebody to think they did.
    if (!first && opts.git !== undefined) {
      log('  Note: this project is already set up, so `--git` was not used: setup offers to start a git repository only on its first run. To start one yourself: `git init`.');
    }
    if (!first && opts.designSystem !== undefined && posix(path.normalize(opts.designSystem)).replace(/\/+$/, '') !== config.paths.designSystem) {
      log(`  Note: this project is already set up, so \`--design-system\` was not used. Its design-system folder is ${config.paths.designSystem}/. ${config.mode === 'prototype' ? 'A prototype workspace keeps it at its root, where it is easy to find.' : `To move it, move the folder, change \`paths.designSystem\` in ${CONFIG_REL} to match, and run \`npx uxagent setup\` again.`}`);
    }
    if (!first && opts.kit !== undefined) {
      log('  Note: this project is already set up, so `--kit` was not used: it answers a question setup asks only on its first run, in a workspace made from the old prototyping-kit template.');
    }
    const did = describe(result, { applied: true });
    if (did.length) log(first ? '\nWhat it did:' : 'What it did:');
    for (const line of did) log(line);
    if (applying?.starter) {
      for (const line of starterLines(applying.starter, applying.kept)) log(line);
      // The theme, built from the tokens the starter just seeded, and its Figma file.
      const now = loadConfig({ cwd: root });
      const written = new Set(result.writes.filter((w) => w.kind === 'seed').map((w) => w.path));
      for (const line of await buildStarterTheme(now, applying.starter, written, { run: designTokens })) log(`  ${line}`);
      for (const line of await downloadFigma(now, applying.starter, { fetch: fetchFile })) log(`  ${line}`);
      // In Production mode the default stack's components need their packages in the app.
      // Setup doesn't add them: in a bare folder the app's framework isn't there yet.
      if (applying.stack === 'default' && config.mode === 'production' && stackPackages(applying.starter).length) {
        const add = packageManager(root).add.filter((word) => !['-D', '-d', '--dev'].includes(word));
        log(`  The components import these packages. Add them to the app once it has its framework (for example Vite or Next.js):`);
        log(`    ${[...add, ...stackPackages(applying.starter)].join(' ')}`);
        log('  `npx uxagent setup --check` then checks the config around them (components.json, the global stylesheet, the theme, the `@` alias, Vite\'s config, and the packages) and says what is missing.');
      }
    }
    for (const line of describeLeftAlone(result)) log(line);
    for (const line of customizationReport(root, result.previousVersion, { applied: true })) log(line);
    for (const note of [...result.notes, ...versionNotes(root, result.scripts)]) log(`Note: ${note}`);

    // The files around a starter's default stack: written only when asked, and only the
    // missing ones. Otherwise offered.
    if (config.starter?.stack === 'default' || applying?.stack === 'default') {
      const now = loadConfig({ cwd: root });
      const starters = listStarters(startersDir);
      if (opts.starterConfig === 'add') {
        const written = writeMissing(now, starters);
        log(written.length ? `Wrote the missing files around the starter's components: ${sentence(written)}. They are this project's now.` : 'No file around the starter\'s components is missing, so `--starter-config add` wrote nothing.');
      } else {
        const writable = starterChecks(now, starters).gaps.filter((g) => g.write !== undefined).map((g) => g.file);
        if (writable.length) log(`Optional: \`npx uxagent setup --starter-config add\` writes the missing ${writable.length === 1 ? 'file' : 'files'} around the starter's components (${writable.join(', ')}), and changes nothing else.`);
      }
    }

    let code = 0;
    let addedPackages = false;
    if (packages === 'add') {
      log(`Adding ${missing.length === 1 ? 'a package' : `${missing.length} packages`}: ${addCommand(root, missing).join(' ')}`);
      const added = addPackages(root, missing, { ...(spawn ? { run: spawn } : {}), ...(platform ? { platform } : {}), stdio: asker.interactive ? 'inherit' : 'pipe' });
      const still = missingPackages(root, result.scripts);
      if (added.ok && !still.length) {
        log(`  Added ${sentence(missing.map((p) => p.name))} as dev dependencies${added.createdManifest ? ', and created package.json to record them' : ''}.`);
        addedPackages = true;
      } else {
        log(`  That did not work${still.length ? `: ${sentence(still.map((p) => p.name))} ${still.length === 1 ? 'is' : 'are'} still not installed` : ''}. Run it yourself and read what it prints:`);
        log(`    ${added.command}`);
        if (added.said.length) {
          log(`  The last lines ${added.command.split(' ')[0]} printed:`);
          for (const line of added.said) log(`    ${line}`);
        }
        code = 1;
      }
    } else if (packages === 'skip') {
      log(`Not installed: ${sentence(missing.map((p) => `${p.name}@${p.version}`))}.`);
      log(`  ${sentence([...new Set(missing.flatMap((p) => p.for))].map((name) => `\`npx uxagent ${result.scripts.find((s) => s.name === name)?.command ?? name}\``))} will not run until they are added: \`npx uxagent setup --packages add\`, or \`${addCommand(root, missing).join(' ')}\`.`);
    }

    if (startGit === 'init') {
      const made = (spawn ?? spawnSync)('git', ['init'], { cwd: root, stdio: 'pipe' });
      if (made.status === 0) log('Started a git repository here (`git init`). Nothing is committed yet: review what setup wrote with `git status`, then make the first commit.');
      else log('Could not start a git repository: `git init` did not work. If git is not installed, get it from https://git-scm.com/downloads, then run `git init` here.');
    } else if (startGit === 'skip') {
      log('Not a git repository. To start one later: `git init`.');
    }

    // The packages are in node_modules/ now. Setup does not add that folder to the ignore
    // rules of a codebase, which stay the repository's own, so it says when git would
    // take the folder for work to commit. (A prototype workspace's section ignores it.)
    if (addedPackages && fs.existsSync(path.join(root, 'node_modules')) && notIgnored(root, 'node_modules')) {
      log('Note: git does not ignore node_modules/ in this repository, so the packages that were just installed show up as files to commit. Add this line to .gitignore:');
      log('    node_modules/');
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

function check({ cwd, log, starters: dir }) {
  if (!findRoot(cwd)) {
    log('uxagent setup --check: uxagent is not set up here. `npx uxagent setup` would install it.');
    return 1;
  }
  const config = loadConfig({ cwd });
  const starters = config.starter ? listStarters(dir) : [];
  const result = plan(config);
  const changes = pending(result);
  const stopped = result.edited.length > 0 || result.unpaired.length > 0;
  log(stopped ? 'uxagent setup --check: `npx uxagent setup` would stop, having changed nothing.'
    : changes ? 'uxagent setup --check: out of date. `npx uxagent setup` would make these changes:'
      : `uxagent setup --check: up to date (uxagent ${VERSION}).`);
  for (const line of [...describeEdited(result), ...describeUnpaired(result)]) log(`  ${line}`);
  if (stopped && changes) log('After that, it would make these changes:');
  const would = describe(result, { applied: false });
  for (const line of would) log(line);
  if (changes && !would.length) log(`  Would update ${config.paths.lock}`);
  for (const line of describeLeftAlone(result)) log(line);
  for (const line of customizationReport(config.root, result.previousVersion, { applied: false })) log(line);
  const missing = missingPackages(config.root, result.scripts);
  const pnp = missing.length ? plugAndPlay(config.root) : null;
  if (pnp) {
    log(`Not installed: ${sentence(missing.map((p) => `${p.name}@${p.version}`))}.`);
    for (const line of plugAndPlayLines(pnp)) log(`  ${line}`);
  } else if (missing.length) log(`Not installed: ${sentence(missing.map((p) => `${p.name}@${p.version}`))}. \`npx uxagent setup --packages add\` adds them.`);
  for (const note of [...result.notes, ...versionNotes(config.root, result.scripts)]) log(`Note: ${note}`);
  // The config around a starter's default stack is the project's, so a gap there is
  // reported and never fails the check: setup would not change it.
  for (const line of starterCheckLines(config, starters)) log(line);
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
    if (err instanceof AnswerError || err instanceof ChecklistError || err instanceof StarterError) {
      ctx.error(`uxagent setup: ${err.message}`);
      return 2;
    }
    throw err;
  }
}

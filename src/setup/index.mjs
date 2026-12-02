// `npx uxagent setup`: the only installer. It always runs from the package, never from a
// project copy.
//
// A bare run detects the situation, asks what it must (ask.mjs), then installs or updates:
// it copies the package's skills, docs, and scripts into `.uxagent/`, writes the stubs,
// rules, and sections that point agents at them, seeds the starter files, and records all
// of it in the lock. Everything is asked and planned before anything is written.
//
// An update goes through git. It replaces the copied files nobody touched, merges uxagent's
// changes into the ones the project edited, and shows what changed for the ones the project
// rewrote. The user reviews the result as an ordinary diff, and git can undo it.
import fs from 'node:fs';
import path from 'node:path';
import { AnswerError, EXIT_NEEDS_ANSWER, createAsker } from '../cli/ask.mjs';
import { AGENT_TOOLS, CONFIG_REL, MODES, initialApp, initialConfig } from '../config/defaults.mjs';
import { ConfigError, findRoot, loadConfig, resolveConfig } from '../config/load.mjs';
import { detect } from './detect.mjs';
import { KIT_STEPS, firstPrototypeRun } from './prototype.mjs';
import { addCommand, addPackages, findPackage, missingPackages, versionNotes } from './packages.mjs';
import { apply, conflicted, describe, describeLeftAlone, describeMerges, pending, plan, planAdapted, planMerged, planReset, uncommitted } from './plan.mjs';
import { PKG_NAME, VERSION, posix, sentence } from './reference.mjs';
import { ChecklistError, status } from './status.mjs';

const HELP = `Usage: npx uxagent setup [options]

Sets uxagent up in this folder, or updates a project that already has it. Run it again
at any time: it only changes what is out of date, and never replaces a file you changed.

  (no options)          Install here, or update. Copies uxagent's skills, scripts, and docs
                        into .uxagent/, and points your agent tools at them.
  --check               Report what a run would change, and every file that was modified
                        here ("Modified vs source"). Changes nothing. Exits 1 if anything
                        would change, a modified file is undecided, or a file has conflict
                        markers to settle; 0 if the project is up to date.
  --status              Show setup progress against the checklist. Changes nothing.
  --reset <file>...     Put a copied file, or a folder of them, back as uxagent ships it.
  --reset               Put every skill, script, doc, and stub back. Your config, setup
                        status, learned context, ux/, and design-system/ are not touched.
                        Lists what it will overwrite and asks first.
  --adapted <file>...   Record that you rewrote a copied file for this project, so setup
                        never writes to it.
  --merged <file>...    Record that you brought uxagent's latest changes into a file by
                        hand, so setup stops showing them.

An update, file by file:
  A file you did not touch is replaced with uxagent's new version.
  A file you modified is yours to decide about. Setup lists them and asks once:
    merge      uxagent's changes are merged in with git, and your edits stay. Where both
               changed the same lines, the file gets ordinary conflict markers for you to
               settle, and setup exits 1 until they are gone. A file that cannot be merged
               (rewritten here, or with nothing to merge) is kept as it is.
    keep       Nothing is written. Setup shows what changed in uxagent's version.
    overwrite  uxagent's version replaces yours.
  The answer is remembered until uxagent's version of the file changes again.
  A file marked with --adapted is never written and never asked about.
Setup merges into, or overwrites, only files that are committed in git, so that git diff
shows what it did and git can undo it. If one is not, setup stops and names it, having
changed nothing.

Answers, for when setup has a question and cannot ask (it then exits with code 3):
  --mode <prototype|production>   What a new folder is for.
  --packages <add|skip>           Add the packages the scripts need as dev dependencies.
  --design-system <folder>        Where the design-system sources go, when design-system/
                                  is already taken.
  --kit <migrate|keep>            What to do in an old prototyping-kit workspace.
  --modified <merge|keep|overwrite>
                                  What to do with the copied files that were modified here.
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
    if (opts.action && opts.action !== name) throw new UsageError(`Use one of --check, --status, --reset, --adapted, and --merged at a time.`);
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
    else if (arg === '--adapted') { setAction('adapted'); files(); }
    else if (arg === '--merged') { setAction('merged'); files(); }
    else if (arg === '--mode') opts.mode = value();
    else if (arg === '--packages') opts.packages = value();
    else if (arg === '--design-system') opts.designSystem = value();
    else if (arg === '--kit') opts.kit = value();
    else if (arg === '--modified') opts.modified = value();
    else if (arg === '--yes') { opts.yes = true; opts.answers.push(arg); }
    else throw new UsageError(`Unknown option \`${argv[i]}\`.`);
  }
  if (opts.action === 'adapted' && !opts.targets.length) throw new UsageError('--adapted needs the file you adapted, for example `--adapted .uxagent/scripts/design-tokens/units.mjs`.');
  if (opts.action === 'merged' && !opts.targets.length) throw new UsageError('--merged needs the file you brought uxagent\'s changes into, for example `--merged .uxagent/scripts/design-tokens/units.mjs`.');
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
// An update needs the files it changes to be committed.
//
// What "clean" means here, exactly. Setup looks only at the files this run would change in
// place (replace, merge into, delete, or rewrite its section of), never at the rest of the
// working tree: work in progress elsewhere is no reason to stop, and a config that was
// just edited is how most runs start.
// - A file about to be merged must be in git exactly as it is: tracked, and with nothing
//   modified or staged. A merge writes uxagent's changes into a person's own, and the last
//   commit is the only copy of the file as they had it.
// - When the run moves the project to another uxagent version, every tracked file it
//   changes must be unmodified too, so that `git diff` afterwards shows the upgrade and
//   nothing else.
// A first install is not checked, and neither is a folder that is not a git repository:
// there, no file is ever merged (see `reconcile` in plan.mjs). `--check` never stops.

const GIT_STATE = {
  merge: { modified: 'edited here, and the edits are not committed', new: 'edited here, and never committed', unknown: 'edited here, and git could not say whether it is committed' },
  other: { modified: 'has changes that are not committed' },
};

function reportUncommitted(dirty, log, { stopped }) {
  const inPlace = (d) => d.action === 'merge' || d.action === 'overwrite';
  const merges = dirty.some(inPlace);
  const name = (d) => `    ${d.path}  (${(inPlace(d) ? GIT_STATE.merge : GIT_STATE.other)[d.git]})`;
  if (stopped) {
    log('uxagent setup: stopped before changing anything.');
    log(`  This update would change ${dirty.length === 1 ? 'a file' : `${dirty.length} files`} that git has no committed copy of as ${dirty.length === 1 ? 'it is' : 'they are'} now:`);
  } else {
    log(`Note: \`npx uxagent setup\` will stop until ${dirty.length === 1 ? 'this file is' : `these ${dirty.length} files are`} committed:`);
  }
  for (const d of dirty) log(name(d));
  if (!stopped) return;
  log(`  Commit ${dirty.length === 1 ? 'it' : 'them'} (or stash ${dirty.length === 1 ? 'it' : 'them'}), then run \`npx uxagent setup\` again.`);
  const why = dirty.some((d) => d.action === 'overwrite') ? 'this run overwrites files that were edited here. '
    : merges ? 'the update merges uxagent\'s changes into files that were edited here. ' : '';
  log(`  Why: ${why}With your own changes committed first, \`git diff\` shows exactly what the update did, and git can put every file back as it was.`);
  if (dirty.some((d) => inPlace(d) && d.git === 'new')) {
    log('  If a file is kept out of git on purpose, setup cannot merge into it. `npx uxagent setup --adapted <file>` tells setup to leave it alone and show what changed instead.');
  }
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

    let result = plan(config, { reset: resetAll ? 'all' : null });

    // Copied files that were modified here, and that nothing has been decided about, are
    // the project's to decide: the same list `--check` prints, then one question.
    const choices = ['merge', 'keep', 'overwrite'];
    const undecided = result.changed.filter((c) => c.undecided);
    if (undecided.length) {
      // The list comes first when the question is going to be put; with the answer given
      // up front, the run's own report has it.
      if (opts.modified === undefined) for (const line of describeLeftAlone(result, { applied: false, hints: false })) log(line);
      const mergeable = undecided.filter((c) => c.mergeable).length;
      const modified = await asker.ask({
        id: 'modified',
        question: `${undecided.length === 1 ? 'A copied file was' : `${undecided.length} copied files were`} modified in this project and ${undecided.length === 1 ? 'is' : 'are'} undecided (listed above). What should setup do with ${undecided.length === 1 ? 'it' : 'them'}?`,
        flag: '--modified',
        // With nothing to merge (uxagent's version did not change, or the file was
        // rewritten), the choice is between the other two, and `merge` means keep.
        choices: [
          ...(mergeable ? [{ value: 'merge', label: `Merge uxagent's changes into ${mergeable === undecided.length ? (mergeable === 1 ? 'it' : 'them') : `the ${mergeable} that can be merged`}, with git. Your edits stay; where both changed the same lines, the file gets conflict markers to settle.${mergeable === undecided.length ? '' : ' The rest are kept as they are.'}` }] : []),
          { value: 'keep', label: `Keep ${undecided.length === 1 ? 'it as it is' : 'them as they are'}. Setup shows what changed in uxagent's version, if anything did.` },
          { value: 'overwrite', label: `Overwrite ${undecided.length === 1 ? 'it' : 'them'} with uxagent's version. Your changes go; git can bring back what was committed.` },
        ],
        answer: opts.modified === 'merge' && !mergeable ? 'keep' : opts.modified,
        fallback: mergeable ? 'merge' : 'keep',
      });
      // `merge` as given stays `merge` in the plan, so a file that could not be merged for
      // a reason that can change is tried again on the next run.
      if (modified) result = plan(config, { modified: opts.modified === 'merge' ? 'merge' : modified });
    } else if (opts.modified !== undefined && !choices.includes(opts.modified)) {
      throw new AnswerError(`\`--modified\` takes ${sentence(choices.map((c) => `\`${c}\``))}, not \`${opts.modified}\`.`);
    }
    if (first) result.writes.unshift(first.configWrite);

    // An update stops here, before any question, when a file it would change is not
    // committed. A reset replaces files on purpose and asks first, so it is not held up.
    const dirty = first || resetAll ? [] : uncommitted(result);
    if (dirty.length) {
      reportUncommitted(dirty, log, { stopped: true });
      return 2;
    }

    // A full reset says what it will overwrite, and asks.
    const overwrite = resetAll ? result.writes.filter((w) => w.action === 'restore') : [];
    if (overwrite.length) {
      const go = await asker.ask({
        id: 'reset',
        question: `--reset will replace ${overwrite.length === 1 ? 'this file' : `these ${overwrite.length} files`}, which ${overwrite.length === 1 ? 'was' : 'were'} changed in this project, with uxagent's version${overwrite.length === 1 ? '' : 's'}. The changes are lost unless they are committed in git.`,
        detail: overwrite.map((w) => `${w.path}  (${w.was === 'adapted' ? 'marked as adapted' : 'edited'})`),
        flag: '--yes',
        confirm: true,
        answer: opts.yes,
      });
      if (go === false) {
        log('uxagent setup --reset: nothing was changed.');
        return 0;
      }
    }

    // The packages the copied scripts import. The project owns them, so adding is asked.
    const missing = missingPackages(root, result.scripts);
    let packages = 'none';
    if (missing.length) {
      packages = await asker.ask({
        id: 'packages',
        question: `${missing.length === 1 ? 'A package' : `${missing.length} packages`} that uxagent's scripts need ${missing.length === 1 ? 'is' : 'are'} not installed in this project. Add ${missing.length === 1 ? 'it as a dev dependency' : 'them as dev dependencies'}?`,
        detail: missing.map((p) => `${p.name}@${p.version}  (${p.name === PKG_NAME ? 'uxagent itself: the copied scripts import its config loader' : `for ${sentence(p.for)}`})`),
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
    for (const line of describeMerges(result, { applied: true })) log(line);
    for (const line of describeLeftAlone(result)) log(line);
    for (const note of [...result.notes, ...versionNotes(root, result.scripts)]) log(`Note: ${note}`);
    // After an update that merged, or that has something left for a person: how to review
    // it, how to back out, and the one command that says what is still open.
    const merged = result.writes.some((w) => w.action === 'merge');
    const open = conflicted(result).length > 0 || result.changed.some((c) => c.behind && c.kind === 'copy');
    if (merged) {
      log('Nothing is committed yet. Review the update with `git status` and `git diff`, then commit it.');
      log(`  To back out, discard all of its changes together with git, ${config.paths.lock} included. Putting back one file on its own leaves the lock wrong about it.`);
    }
    if (merged || open) log('When you are done, run `npx uxagent setup --check`. It lists what is still open: files with conflict markers, and changes in uxagent\'s version that were not brought across.');

    // Conflict markers are unfinished work: the run says so in its exit code too.
    let code = conflicted(result).length ? 1 : 0;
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
      log('  Without an agent: `npx uxagent setup --status` shows what is left, and .uxagent/skills/uxagent-setup/checklist.md says how to do each item.');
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
  const undecided = result.changed.filter((c) => c.undecided).length;
  log(changes ? 'uxagent setup --check: out of date. `npx uxagent setup` would make these changes:'
    : undecided ? `uxagent setup --check: ${undecided === 1 ? 'a modified file is' : `${undecided} modified files are`} undecided (uxagent ${VERSION}).`
      : `uxagent setup --check: up to date (uxagent ${VERSION}).`);
  const would = describe(result, { applied: false });
  for (const line of would) log(line);
  if (changes && !would.length && !result.writes.length) log(`  Would update ${config.paths.lock}`);
  for (const line of describeMerges(result, { applied: false })) log(line);
  for (const line of describeLeftAlone(result, { applied: false })) log(line);
  // What would stop a run that merges: the files it would merge into that are not committed.
  const dirty = uncommitted(undecided ? plan(config, { modified: 'merge' }) : result);
  if (dirty.length) reportUncommitted(dirty, log, { stopped: false });
  const missing = missingPackages(config.root, result.scripts);
  if (missing.length) log(`Not installed: ${sentence(missing.map((p) => `${p.name}@${p.version}`))}. \`npx uxagent setup --packages add\` adds them.`);
  for (const note of [...result.notes, ...versionNotes(config.root, result.scripts)]) log(`Note: ${note}`);
  // Conflict markers that are still in a file are an update that is not finished.
  return changes || undecided || conflicted(result).length ? 1 : 0;
}

function scoped(opts, { cwd, log }) {
  const config = loadConfig({ cwd });
  const targets = opts.targets.map((t) => projectRelative(config.root, cwd, t));
  const name = `uxagent setup --${opts.action}`;
  const result = { reset: planReset, adapted: planAdapted, merged: planMerged }[opts.action](config, targets);
  if (result.problems.length) {
    log(`${name}: nothing was changed.`);
    for (const problem of result.problems) log(`  ${problem}`);
    return 2;
  }
  apply(result);
  if (opts.action === 'reset') {
    log(`${name}: ${result.writes.length ? 'done.' : 'nothing to put back.'}`);
    for (const w of result.writes) log(`  ${w.action === 'restore' ? 'Restored' : 'Created'} ${w.path}`);
    for (const rel of result.unchanged) log(`  Already uxagent's version: ${rel}`);
    for (const rel of result.skipped) log(`  Left alone: ${rel} was not written by uxagent.`);
  } else if (opts.action === 'merged') {
    log(`${name}: ${result.recorded.length ? `recorded. Now based on uxagent ${VERSION}'s version:` : 'nothing to record.'}`);
    for (const rel of result.recorded) log(`  ${rel}`);
    for (const rel of result.unchanged) log(`  Already up to date with uxagent ${VERSION}'s version, or not changed here: ${rel}`);
    if (result.recorded.length) log('  Setup took your word for it and did not read the file. From now on it merges or shows only what changes in uxagent after this version.');
  } else {
    log(`${name}: marked as adapted:`);
    for (const rel of result.marked) log(`  ${rel}`);
    log('  Setup will not replace an adapted file. `npx uxagent setup --reset <file>` puts uxagent\'s version back.');
  }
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
    if (opts.targets.length) return scoped(opts, ctx);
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

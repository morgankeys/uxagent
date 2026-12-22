// Prototype mode's own parts of a first run: what a prototype workspace must not collide
// with, the first commit, and what setup says in an old prototyping-kit workspace.
//
// A prototype workspace is a fixed layout that uxagent owns from its first minute:
// `design-system/` and `ux/` at the root, all code under `Code/`, one folder per
// prototype. The skeleton itself is seeded by desired.mjs from templates/prototype/.
// `npx uxagent create-prototype` is a thin wrapper around `setup --mode prototype`, so
// everything here is what both of them do.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { AnswerError } from '../cli/ask.mjs';
import { AGENT_TOOLS, CONFIG_REL, STATE_DIR, initialConfig } from '../config/defaults.mjs';
import { resolveConfig } from '../config/load.mjs';
import { ENTRY_FILES, PROTOTYPE_README, desired } from './desired.mjs';
import { readLock } from './lock.mjs';
import { VERSION, sentence } from './reference.mjs';
import { applyStarter } from './starters.mjs';
import { PROJECT_CHECKLIST } from './status.mjs';

// The Prototype answer on a first run. Returns what the Production path of `firstRun()` in
// index.mjs returns (the config to write and the lines to print), plus `finish`, which
// ends the run; or an exit code when the folder cannot be a prototype workspace. Nothing
// is written here. `bare` is whether the folder has no code, `schema` is the config's
// `$schema` path, and `tools` names each agent tool for the report.
export function firstPrototypeRun(root, opts, { bare, schema, tools, log, starter = null, stack = null }) {
  if (opts.designSystem !== undefined) {
    throw new AnswerError('`--design-system` does not apply in Prototype mode: a prototype workspace keeps design-system/ at its root, where it is easy to find.');
  }
  if (!bare) {
    for (const line of NOT_BARE) log(line);
    return { code: 1 };
  }
  const raw = initialConfig({ mode: 'prototype', agents: AGENT_TOOLS, apps: [] });
  raw.$schema = schema;
  const starterKept = applyStarter(raw, starter, stack);
  const config = resolveConfig(raw, root);
  const found = collisions(config, starter, stack);
  if (found.length) {
    for (const line of collisionLines(found)) log(line);
    return { code: 1 };
  }
  const { designSystem, ux, prototypes } = config.paths;
  return {
    config,
    starter,
    stack,
    starterKept,
    lines: [
      `uxagent setup: setting up a prototype workspace with uxagent ${VERSION}, for ${sentence(AGENT_TOOLS.map((tool) => tools[tool]))}.`,
      `  The design system goes in ${designSystem}/, users and content in ${ux}/, and the prototypes in ${prototypes}/, one folder each. There is no prototype yet.`,
    ],
    configWrite: { path: CONFIG_REL, kind: 'config', action: 'create', bytes: `${JSON.stringify(raw, null, 2)}\n` },
    // The workspace is uxagent's to set up, git included: its setup is the first commit.
    finish: (result, spawn) => [
      '',
      ...firstCommit(root, result.writes.map((w) => w.path), { ...(spawn ? { run: spawn } : {}), folders: [config.paths.state, designSystem, ux, prototypes] }),
      '',
      'Next:',
      '  1. Create the first prototype: `npx uxagent stack-setup`. With an agent, ask it to run /uxagent-stack-setup instead: it helps you choose what to build the prototype with.',
      '  2. Then ask your agent to run /uxagent-setup. It brings in your design system and walks you through the rest.',
      `  Without an agent: \`npx uxagent setup --status\` shows what is left, and ${PROJECT_CHECKLIST} says how to do each item.`,
    ],
  };
}

// Every path a prototype workspace would write that is already here. Setup in Prototype
// mode writes nothing when there is one: it never overwrites, and never merges its
// skeleton into what a folder already holds.
//   - A content folder (`design-system/`, `ux/`, `Code/`, `.uxagent/`) that has anything
//     in it is a collision as a whole.
//   - So is any file setup would write: a copy, a stub, a rule, a starter file, an entry
//     file, or `AGENTS.md`.
// Two files are not collisions. `.gitignore` gets a marked section added, as in any
// project; and the README is only for a folder that has none.
function collisions(config, starter, stack) {
  const { root, paths } = config;
  const exists = (rel) => fs.existsSync(path.join(root, rel));
  const inUse = (rel) => exists(rel) && (!fs.statSync(path.join(root, rel)).isDirectory() || fs.readdirSync(path.join(root, rel)).length > 0);
  const folders = [paths.state, paths.designSystem, paths.ux, paths.prototypes].filter(inUse);
  const want = desired(config, readLock(root), { starter, stack });
  const files = new Set();
  const add = (rel) => {
    if (rel !== PROTOTYPE_README && exists(rel) && !folders.some((dir) => rel.startsWith(`${dir}/`))) files.add(rel);
  };
  for (const rel of [...want.library.keys(), ...want.generated.keys(), ...want.seeds.keys()]) add(rel);
  for (const kept of want.kept) add(kept.path); // a file found where a stub would go
  for (const block of want.blocks) if (block.path !== '.gitignore') add(block.path);
  for (const tool of config.agents) if (ENTRY_FILES[tool]) add(ENTRY_FILES[tool]);
  return [...folders.map((dir) => `${dir}/`), ...[...files].sort()];
}

function collisionLines(found) {
  return [
    `uxagent setup: a prototype workspace needs ${found.length === 1 ? 'this place' : 'these places'} to itself, and ${found.length === 1 ? 'it is' : 'they are'} already in use here:`,
    ...found.map((rel) => `  ${rel}`),
    'Nothing was changed. Setup never overwrites what is in a folder, and never mixes a new workspace into it. Choose one:',
    '  - Make the workspace in a new folder: `npx uxagent create-prototype <name>`.',
    `  - Move or rename ${found.length === 1 ? 'it' : 'them'}, then run this again.`,
    '  - Set uxagent up around what is here instead: `npx uxagent setup --mode production`.',
  ];
}

const NOT_BARE = [
  'uxagent setup: Prototype mode needs a folder with no code in it. A prototype workspace keeps all its code in Code/, one folder per prototype, and this folder already has code of its own.',
  '  Nothing was changed. Choose one:',
  '  - Set uxagent up around the code that is here: `npx uxagent setup --mode production`.',
  '  - Make a prototype workspace in a new folder: `npx uxagent create-prototype <name>`.',
];

// The "migrate" answer in an old prototyping-kit workspace. Setup does not convert one: it
// cannot tell which of the kit's files a person changed, and a wrong guess would lose work.
// It says what goes where, and changes nothing.
export const KIT_STEPS = [
  'uxagent setup: an old prototyping-kit workspace is moved across by hand. Setup changed nothing here. The steps:',
  '  1. Make a new workspace beside this folder. From the folder above this one: `npx uxagent create-prototype <name>`.',
  '  2. Copy your design system into it. From "Docs/Design system/" here: the Figma export zips go in design-system/tokens/, and written guidelines go in design-system/guidelines/, one file per topic.',
  '  3. Copy the code: everything in Code/ here goes into Code/<name>/ in the new workspace, in a folder named after the prototype.',
  '  4. In the new workspace, ask your agent to run /uxagent-setup. It records that code as an app in .uxagent/config.json and walks you through the rest.',
  '  5. Leave Agents/ and Export/ behind. uxagent keeps its skills in .uxagent/ and writes exports to design-system/export/.',
  'To keep working in this folder instead, with uxagent set up beside the kit\'s files: `npx uxagent setup --kit keep`.',
];

const COMMIT_MESSAGE = 'Set up the prototype workspace with uxagent';
const LOCKFILES = ['package.json', 'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'bun.lockb'];

// Leaves the new workspace as a git repository with its setup as the first commit, or says
// exactly why it did not. Only what setup wrote is committed: the files of this run, and
// all of `folders`, the workspace's own folders (each was empty or absent before, or the
// run would have stopped on it: see `collisions()`). They are added whole because setup
// writes more into them after its plan is applied: the tokens a starter's exports are built
// into, and the Figma file it downloads. Anything else that was in the folder is left for
// its owner to decide about. Returns the lines to print.
export function firstCommit(root, written, { run = spawnSync, folders = [STATE_DIR] } = {}) {
  const git = (...args) => {
    const result = run('git', args, { cwd: root, encoding: 'utf8' });
    return { ok: result.status === 0, out: String(result.stdout ?? '').trim(), err: String(result.stderr ?? '').trim() };
  };
  const byHand = (...commands) => commands.map((command) => `    ${command}`);
  const commit = `git commit -m "${COMMIT_MESSAGE}"`;

  if (!git('--version').ok) {
    return [
      'Not saved in git: git is not installed on this computer, so this folder is not a repository yet. Work here is meant to be saved with git, in steps that can be undone.',
      '  Install it (https://git-scm.com/downloads), then run these in this folder:',
      ...byHand('git init', 'git add -A', commit),
    ];
  }

  const top = git('rev-parse', '--show-toplevel');
  let started = false;
  if (top.ok && fs.realpathSync(top.out) !== fs.realpathSync(root)) {
    return [
      `Not saved in git: this folder is inside another git repository (${top.out}), so no repository was started for it and nothing was committed.`,
      '  Commit it as part of that repository, or move this folder out of it and run `git init` here.',
    ];
  }
  if (top.ok && git('rev-parse', '--verify', '--quiet', 'HEAD').ok) {
    return [
      'Not saved in git: this folder was already a git repository with commits of its own, so setup did not add one to it.',
      '  To save this step yourself:',
      ...byHand('git add -A', commit),
    ];
  }
  if (!top.ok) {
    // `-b` needs git 2.28; an older git starts on its own default branch.
    if (!git('init', '-b', 'main').ok && !git('init').ok) {
      return ['Not saved in git: `git init` did not work in this folder. Run it yourself to see why, then:', ...byHand('git add -A', commit)];
    }
    started = true;
  }

  const files = [...new Set([...written, ...folders, ...LOCKFILES])].filter((rel) => fs.existsSync(path.join(root, rel)));
  for (let i = 0; i < files.length; i += 100) {
    const added = git('add', '--', ...files.slice(i, i + 100));
    if (!added.ok) {
      return [`Not saved in git: \`git add\` did not work (${added.err.split('\n').at(-1) || 'no message'}). ${started ? 'A repository was started here. ' : ''}To save this step yourself:`, ...byHand('git add -A', commit)];
    }
  }

  const made = git('commit', '-m', COMMIT_MESSAGE);
  if (!made.ok) {
    const prefix = `Not saved in git yet: ${started ? 'a repository was started here and ' : ''}the files are ready to commit, but `;
    if (!git('config', 'user.name').out || !git('config', 'user.email').out) {
      return [
        `${prefix}git does not know your name and email, which it writes on every commit.`,
        '  Tell it once (this is for every project on this computer), then commit:',
        ...byHand('git config --global user.name "Your Name"', 'git config --global user.email "you@example.com"', commit),
      ];
    }
    return [`${prefix}the commit did not go through (${(made.err || made.out).split('\n').at(-1) || 'no message'}).`, '  Run it yourself to see the whole message:', ...byHand(commit)];
  }

  const lines = [`Saved in git: ${started ? 'started a repository here and made' : 'made'} the first commit, "${COMMIT_MESSAGE}". From here on, work is saved in steps that can be undone.`];
  const left = git('status', '--porcelain').out.split('\n').filter(Boolean).length;
  if (left) lines.push(`  ${left === 1 ? 'One file or folder that was' : `${left} files or folders that were`} already here ${left === 1 ? 'is' : 'are'} not in that commit. \`git status\` lists ${left === 1 ? 'it' : 'them'}.`);
  return lines;
}

// Prototype mode: `npx uxagent setup` in a bare folder with the Prototype answer. What the
// workspace gets, what stops it, and what it leaves in git.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadConfig } from '../../src/config/load.mjs';
import { prototypeSeeds } from '../../src/setup/desired.mjs';
import { installedSelf } from '../../src/setup/packages.mjs';
import { listStarters } from '../../src/setup/starters.mjs';
import { PKG, exists, git, linkPackages, manifest, read, readJson, realGit, setup, snapshot, tempRepo, write } from './helpers.mjs';

const PROTOTYPE = ['--mode', 'prototype'];
const CODEBASE = { 'package.json': JSON.stringify({ name: 'app', dependencies: { react: '^19.0.0' } }), 'src/main.tsx': '' };
const withGit = { spawn: realGit() };

test('a bare folder with the Prototype answer becomes a prototype workspace', async () => {
  const root = tempRepo();
  const { code, out } = await setup(root, PROTOTYPE, withGit);
  assert.equal(code, 0, out);

  // The config: Prototype mode, every agent tool, and no app until a prototype is created.
  const config = loadConfig({ root });
  assert.equal(config.mode, 'prototype');
  assert.deepEqual(config.raw.apps, []);
  assert.deepEqual(config.apps, []);
  assert.deepEqual(config.agents, ['claude', 'cursor', 'copilot', 'gemini', 'antigravity']);
  assert.deepEqual(config.raw.paths, { designSystem: 'design-system', ux: 'ux' });
  for (const [name, on] of Object.entries(config.modules)) assert.equal(on, true, name);

  // The skeleton: the same design-system and ux starter files Production gets, at the
  // root, plus what only a prototype workspace has.
  const fromTemplate = (rel, template) => assert.equal(read(root, rel), fs.readFileSync(path.join(PKG, 'templates', template), 'utf8'), rel);
  fromTemplate('design-system/README.md', 'design-system/README.md');
  fromTemplate('design-system/guidelines/color.md', 'design-system/guidelines/color.md');
  fromTemplate('ux/users/user-list.md', 'ux/users/user-list.md');
  fromTemplate('ARCHITECTURE.md', 'prototype/ARCHITECTURE.md');
  fromTemplate('README.md', 'prototype/README.md');
  fromTemplate('Code/README.md', 'prototype/Code/README.md');
  assert.deepEqual(fs.readdirSync(path.join(root, 'Code')), ['README.md'], 'Code/ holds no prototype yet');
  assert.deepEqual([...prototypeSeeds(config.paths).keys()].sort(), ['ARCHITECTURE.md', 'Code/README.md', 'README.md']);
  const lock = readJson(root, '.uxagent/lock.json');
  for (const rel of ['ARCHITECTURE.md', 'README.md', 'Code/README.md']) assert.ok(lock.seeded.includes(rel), rel);

  // Every module is on: git workflow, the PR skill and template, and the CI skeleton.
  for (const rel of ['.uxagent/.library/skills/uxagent-pr/SKILL.md', '.claude/skills/uxagent-pr/SKILL.md', '.github/pull_request_template.md',
    '.github/workflows/ci.yml', '.cursor/rules/ux-git-workflow.mdc', '.uxagent/.library/skills/uxagent-setup/checklist.md']) {
    assert.ok(exists(root, rel), rel);
  }
  for (const skill of manifest.skills) assert.ok(exists(root, `.claude/skills/${skill.name}/SKILL.md`), skill.name);
  // With no prototype there is no code for a glob to attach to.
  assert.ok(!exists(root, '.cursor/rules/ux-design-system.mdc'));

  // What agents are told: where the code goes, and that there is none yet.
  const block = read(root, 'AGENTS.md');
  assert.match(block, /This is a prototype workspace\. `Code\/` holds the code, one folder per\s+prototype/);
  assert.match(block, /There is no prototype yet\. Before any work in code, create one with\s+`\/uxagent-stack-setup`/);
  assert.doesNotMatch(block, /The code that uses the design system is under/);
  assert.doesNotMatch(block, /\{\{|<!-- (if|endif)/);

  // A new repo must not commit installed packages or secrets.
  assert.equal(read(root, '.gitignore'), [
    '# uxagent:start',
    '# Exports of the design system. Regenerate with `npx uxagent design-export`.',
    'design-system/export/*',
    '!design-system/export/README.md',
    '# Installed packages (`npm install` puts them back), secrets, and system files.',
    'node_modules/',
    '.env',
    '.DS_Store',
    '# uxagent:end',
    '',
  ].join('\n'));

  // What it says.
  assert.match(out, /^uxagent setup: setting up a prototype workspace with uxagent \S+, for Claude Code, Cursor, Copilot, Gemini, and Antigravity\.$/m);
  assert.match(out, /The design system goes in design-system\/, users and content in ux\/, and the prototypes in Code\/, one folder each\. There is no prototype yet\./);
  assert.match(out, /Added \d+ starter files in ux\/, \.uxagent\/, design-system\/, \.github\/, ARCHITECTURE\.md, Code\/, README\.md$/m);
  assert.match(out, /1\. Create the first prototype: `npx uxagent stack-setup`\./);
  assert.match(out, /\/uxagent-stack-setup/);
  assert.match(out, /2\. Then ask your agent to run \/uxagent-setup\./);
  assert.doesNotMatch(out, /Production mode|not built yet/);

  // Git: a repository, with the setup as its first commit and nothing left over.
  assert.match(out, /^Saved in git: started a repository here and made the first commit, "Set up the prototype workspace with uxagent"\./m);
  assert.equal(git(root, 'rev-list', '--count', 'HEAD').out, '1');
  assert.equal(git(root, 'status', '--porcelain').out, '');
  assert.equal(git(root, 'log', '-1', '--format=%s').out, 'Set up the prototype workspace with uxagent');
  const committed = git(root, 'ls-files').out.split('\n');
  for (const rel of ['.uxagent/config.json', '.uxagent/lock.json', '.gitignore', 'AGENTS.md', 'ARCHITECTURE.md', 'Code/README.md', 'design-system/README.md']) {
    assert.ok(committed.includes(rel), rel);
  }
});

test('the same answer typed on a terminal does the same', async () => {
  const flagged = tempRepo();
  await setup(flagged, PROTOTYPE);
  const typed = tempRepo();
  const { code, out } = await setup(typed, [], { typed: ['prototype'] });
  assert.equal(code, 0, out);
  assert.deepEqual(Object.keys(snapshot(typed)), Object.keys(snapshot(flagged)));
  assert.equal(loadConfig({ root: typed }).mode, 'prototype');
});

test('a second run changes nothing, and the mode is reported', async () => {
  const root = tempRepo();
  await setup(root, PROTOTYPE, withGit);
  const before = snapshot(root);
  const { code, out } = await setup(root, [], withGit);
  assert.equal(code, 0);
  assert.match(out, /up to date \(uxagent .*, Prototype mode\)\. Nothing to change\./);
  assert.doesNotMatch(out, /Saved in git|Next:/, 'the first commit and the next steps are for a first run only');
  assert.deepEqual(snapshot(root), before);
  assert.equal(git(root, 'rev-list', '--count', 'HEAD').out, '1');
  assert.equal((await setup(root, ['--check'])).code, 0);

  const status = await setup(root, ['--status']);
  assert.match(status.out, /\(mode: prototype\)\nModules off: none/);
  assert.match(status.out, /^Apps: no prototype yet\. `npx uxagent stack-setup` creates the first one in Code\/\.$/m);
  assert.match(status.out, /open {2}stub-arch-tldr {2}ARCHITECTURE\.md:\d+/);
  assert.match(status.out, /, 0 file gone,/);
});

test('the README is only for a folder that has none', async () => {
  for (const name of ['README.md', 'readme.md', 'Readme.txt', 'README']) {
    const root = tempRepo({ [name]: 'Mine.\n', LICENSE: 'MIT\n' });
    const { code, out } = await setup(root, PROTOTYPE);
    assert.equal(code, 0, `${name}: ${out}`);
    assert.equal(read(root, name), 'Mine.\n', name);
    assert.equal(fs.readdirSync(root).filter((entry) => /^readme/i.test(entry)).length, 1, `${name}: no second README`);
    assert.equal(read(root, 'LICENSE'), 'MIT\n');
    assert.ok(exists(root, 'ARCHITECTURE.md'));
  }
});

test('anything already where the workspace goes stops it: every collision is listed and nothing is written', async () => {
  const root = tempRepo({
    'design-system/notes.md': 'ours',
    'Code/old/index.html': '<p>',
    'AGENTS.md': '# Ours\n',
    'CLAUDE.md': 'See AGENTS.md.\n',
    'ARCHITECTURE.md': '# Ours\n',
    '.claude/skills/design-tokens/SKILL.md': '---\nname: design-tokens\n---\nOurs.\n',
    '.github/workflows/ci.yml': 'name: ours\n',
    // Not collisions: nothing the workspace writes is at these paths.
    'notes.txt': 'ideas',
    '.claude/settings.local.json': '{}',
    '.github/FUNDING.yml': 'x',
    'README.md': 'Mine.\n',
    '.gitignore': 'tmp/\n',
  });
  linkPackages(root, ['uxagent']);
  const before = snapshot(root);
  const { code, out } = await setup(root, PROTOTYPE, withGit);
  assert.equal(code, 1);
  assert.deepEqual(snapshot(root), before);
  assert.ok(!exists(root, '.git'), 'not even a repository is started');
  assert.match(out, /^uxagent setup: a prototype workspace needs these places to itself, and they are already in use here:$/m);
  const listed = out.split('\n').slice(1, out.split('\n').findIndex((line) => line.startsWith('Nothing was changed')));
  assert.deepEqual(listed, ['  design-system/', '  Code/', '  .claude/skills/design-tokens/SKILL.md', '  .github/workflows/ci.yml', '  AGENTS.md', '  ARCHITECTURE.md', '  CLAUDE.md']);
  assert.match(out, /Nothing was changed\. Setup never overwrites what is in a folder, and never mixes a new workspace into it\./);
  assert.match(out, /npx uxagent create-prototype <name>/);
  assert.match(out, /npx uxagent setup --mode production/);

  // One collision reads as one.
  const one = tempRepo({ 'ux/personas.md': 'x' });
  const single = await setup(one, PROTOTYPE);
  assert.equal(single.code, 1);
  assert.match(single.out, /needs this place to itself, and it is already in use here:\n {2}ux\/\n/);
  assert.match(single.out, /Move or rename it, then run this again\./);

  // An empty folder of the same name is in nobody's way.
  const empty = tempRepo();
  fs.mkdirSync(path.join(empty, 'design-system'));
  fs.mkdirSync(path.join(empty, 'Code'));
  assert.equal((await setup(empty, PROTOTYPE)).code, 0);
});

test('files the workspace does not write are left where they are, and .gitignore gains a section', async () => {
  const files = { 'notes.txt': 'ideas', '.claude/settings.local.json': '{}', '.gitignore': 'tmp/\n', LICENSE: 'MIT' };
  const root = tempRepo(files);
  const { code, out } = await setup(root, PROTOTYPE, withGit);
  assert.equal(code, 0, out);
  for (const [rel, text] of Object.entries(files)) if (rel !== '.gitignore') assert.equal(read(root, rel), text, rel);
  assert.match(read(root, '.gitignore'), /^tmp\/\n\n# uxagent:start\n[\s\S]*node_modules\/\n[\s\S]*# uxagent:end\n$/);
  // The first commit holds what setup wrote. What was already here is the owner's call.
  const committed = git(root, 'ls-files').out.split('\n');
  assert.ok(committed.includes('.gitignore') && committed.includes('AGENTS.md'));
  for (const rel of ['notes.txt', 'LICENSE', '.claude/settings.local.json']) assert.ok(!committed.includes(rel), rel);
  assert.match(out, /3 files or folders that were already here are not in that commit\. `git status` lists them\./);
});

test('with a starter, the tokens it builds and the Figma file it downloads are in the first commit too', async () => {
  const shadcn = listStarters().find((s) => s.name === 'shadcn');
  const fig = fs.readFileSync(path.join(shadcn.dir, shadcn.figma.file));
  const fetch = async () => ({ ok: true, status: 200, arrayBuffer: async () => fig.buffer.slice(fig.byteOffset, fig.byteOffset + fig.byteLength) });
  // A file that was here before is still the owner's call, and is the only thing left over.
  const root = tempRepo({ 'notes.txt': 'ideas' });
  const { code, out } = await setup(root, [...PROTOTYPE, '--starter', 'shadcn', '--starter-stack', 'default'], { ...withGit, fetch });
  assert.equal(code, 0, out);
  assert.match(out, /Built design-system\/tokens\/theme\.css from the shadcn\/ui starter's tokens/);
  assert.match(out, /Downloaded the shadcn\/ui starter's Figma file to design-system\/figma\//);
  const committed = git(root, 'ls-files').out.split('\n');
  for (const rel of ['design-system/tokens/theme.css', 'design-system/tokens/manifest.json', `design-system/figma/${path.basename(shadcn.figma.file)}`]) {
    assert.ok(committed.includes(rel), `${rel} is committed`);
  }
  assert.ok(committed.some((rel) => rel.startsWith('design-system/tokens/unpacked/')), 'the unpacked exports are committed');
  assert.equal(git(root, 'status', '--porcelain').out, '?? notes.txt');
  assert.match(out, /One file or folder that was already here is not in that commit\. `git status` lists it\./);

  // With nothing here before, nothing is left over, and nothing is said to be.
  const clean = tempRepo();
  const second = await setup(clean, [...PROTOTYPE, '--starter', 'shadcn', '--starter-stack', 'default'], { ...withGit, fetch });
  assert.equal(second.code, 0, second.out);
  assert.equal(git(clean, 'status', '--porcelain').out, '');
  assert.doesNotMatch(second.out, /already here/);
});

test('Prototype mode needs a folder with no code in it', async () => {
  const root = tempRepo(CODEBASE);
  linkPackages(root, ['uxagent']);
  const before = snapshot(root);
  const { code, out } = await setup(root, PROTOTYPE);
  assert.equal(code, 1);
  assert.deepEqual(snapshot(root), before);
  assert.match(out, /Prototype mode needs a folder with no code in it\. A prototype workspace keeps all its code in Code\/, one folder per prototype/);
  assert.match(out, /npx uxagent setup --mode production/);
  assert.match(out, /npx uxagent create-prototype <name>/);

  // The design-system folder is not a question here: the layout is fixed.
  const bare = tempRepo();
  const moved = await setup(bare, [...PROTOTYPE, '--design-system', 'docs/ds'], { uxagent: false });
  assert.equal(moved.code, 2);
  assert.match(moved.err, /`--design-system` does not apply in Prototype mode/);
  assert.deepEqual(fs.readdirSync(bare), []);
});

test('a prototype workspace gets its packages without a question, uxagent itself among them', async () => {
  const root = tempRepo();
  // Stands in for `npm install`.
  const spawn = (command, args, options) => {
    if (command === 'git') return realGit()(command, args, options);
    for (const spec of args.filter((arg) => arg.includes('@'))) write(root, `node_modules/${spec.slice(0, spec.lastIndexOf('@'))}/package.json`, JSON.stringify({ version: spec.slice(spec.lastIndexOf('@') + 1) }));
    return { status: 0 };
  };
  const { code, out, spawned } = await setup(root, PROTOTYPE, { packages: null, uxagent: false, spawn });
  assert.equal(code, 0, out);
  assert.doesNotMatch(out, /Question:|Answer with:/);
  assert.match(spawned.find((line) => line.startsWith('npm')), /^npm install -D -E uxagent@\S+ stylelint@\S+ postcss-html@\S+ postcss-selector-parser@\S+ postcss-value-parser@\S+$/);
  assert.match(out, /Adding 5 packages: npm install -D -E uxagent@/);
  assert.match(out, /Added uxagent, stylelint, postcss-html, postcss-selector-parser, and postcss-value-parser as dev dependencies/);

  // A later run adds what is missing the same way, and `--packages skip` still leaves them out.
  fs.rmSync(path.join(root, 'node_modules/stylelint'), { recursive: true });
  const later = await setup(root, [], { packages: null, uxagent: false, spawn });
  assert.equal(later.code, 0, later.out);
  assert.match(later.out, /Adding a package: npm install -D -E stylelint@/);
  fs.rmSync(path.join(root, 'node_modules/stylelint'), { recursive: true });
  const skipped = await setup(root, [], { packages: 'skip', uxagent: false, spawn });
  assert.match(skipped.out, /Not installed: stylelint@/);
  assert.ok(!skipped.spawned.some((line) => line.startsWith('npm')));
});

test('adding the packages: package.json and the lockfile are part of the first commit', async () => {
  const root = tempRepo();
  // Stands in for `npm install`: records the packages, as npm would.
  const spawn = (command, args, options) => {
    if (command === 'git') return realGit()(command, args, options);
    write(root, 'package-lock.json', '{}\n');
    for (const spec of args.filter((arg) => arg.includes('@'))) write(root, `node_modules/${spec.slice(0, spec.lastIndexOf('@'))}/package.json`, JSON.stringify({ version: spec.slice(spec.lastIndexOf('@') + 1) }));
    return { status: 0 };
  };
  const { code, out, spawned } = await setup(root, PROTOTYPE, { packages: 'add', uxagent: false, spawn });
  assert.equal(code, 0, out);
  assert.match(spawned.find((line) => line.startsWith('npm')), /^npm install -D -E uxagent@\S+ stylelint@\S+ /);
  assert.match(out, /as dev dependencies, and created package\.json to record them\./);
  const committed = git(root, 'ls-files').out.split('\n');
  assert.ok(committed.includes('package.json') && committed.includes('package-lock.json'));
  assert.ok(!committed.some((rel) => rel.startsWith('node_modules/')), 'installed packages are ignored');
  assert.equal(git(root, 'status', '--porcelain').out, '');
});

test('UXAGENT_PACKAGE says where to install uxagent itself from', async () => {
  const root = tempRepo();
  const tarball = path.join(tempRepo({ 'uxagent-0.0.0.tgz': '' }), 'uxagent-0.0.0.tgz');
  process.env.UXAGENT_PACKAGE = path.relative(process.cwd(), tarball);
  try {
    const { out, spawned } = await setup(root, PROTOTYPE, { packages: 'add', uxagent: false });
    assert.equal(spawned.find((line) => line.startsWith('npm')).split(' ').slice(0, 6).join(' '), `npm install -D -E ${tarball} stylelint@18.0.0`);
    assert.match(out, new RegExp(`Adding 5 packages: npm install -D -E ${tarball.replace(/[.\\/]/g, '\\$&')} `));
  } finally {
    delete process.env.UXAGENT_PACKAGE;
  }
});

test('the first commit: when it is not made, setup says exactly why and what to run', async () => {
  // No git on this computer (the stand-in fails every command).
  const none = tempRepo();
  const noGit = await setup(none, PROTOTYPE);
  assert.equal(noGit.code, 0, 'the workspace is set up all the same');
  assert.match(noGit.out, /^Not saved in git: git is not installed on this computer, so this folder is not a repository yet\./m);
  assert.match(noGit.out, /^ {4}git init\n {4}git add -A\n {4}git commit -m "Set up the prototype workspace with uxagent"$/m);
  assert.ok(exists(none, '.uxagent/config.json') && !exists(none, '.git'));

  // git has never been told who is committing.
  const anonymous = tempRepo();
  const noName = await setup(anonymous, PROTOTYPE, { spawn: realGit({ identity: false }) });
  assert.equal(noName.code, 0);
  assert.match(noName.out, /^Not saved in git yet: a repository was started here and the files are ready to commit, but git does not know your name and email, which it writes on every commit\.$/m);
  assert.match(noName.out, /^ {4}git config --global user\.name "Your Name"\n {4}git config --global user\.email "you@example\.com"\n {4}git commit -m "Set up the prototype workspace with uxagent"$/m);
  assert.ok(exists(anonymous, '.git'));
  assert.ok(!git(anonymous, 'rev-parse', '--verify', '--quiet', 'HEAD').ok, 'no commit was made');
  assert.ok(git(anonymous, 'diff', '--cached', '--name-only').out.split('\n').includes('AGENTS.md'), 'the files are staged');
  // The commit it tells the user to run then works.
  assert.ok(git(anonymous, 'commit', '-q', '-m', 'Set up the prototype workspace with uxagent').ok);
  assert.equal(git(anonymous, 'status', '--porcelain').out, '');

  // A repository that already has commits of its own is not committed to.
  const cloned = tempRepo({ 'README.md': 'Mine.\n' });
  git(cloned, 'init', '-q', '-b', 'main');
  git(cloned, 'add', '-A');
  git(cloned, 'commit', '-q', '-m', 'Initial commit');
  const kept = await setup(cloned, PROTOTYPE, withGit);
  assert.equal(kept.code, 0);
  assert.match(kept.out, /^Not saved in git: this folder was already a git repository with commits of its own, so setup did not add one to it\.$/m);
  assert.equal(git(cloned, 'rev-list', '--count', 'HEAD').out, '1');
  assert.equal(git(cloned, 'diff', '--cached', '--name-only').out, '', 'and nothing is staged');

  // A repository that was started and never committed to gets the first commit.
  const started = tempRepo();
  git(started, 'init', '-q', '-b', 'trunk');
  const first = await setup(started, PROTOTYPE, withGit);
  assert.match(first.out, /^Saved in git: made the first commit, /m);
  assert.equal(git(started, 'rev-list', '--count', 'HEAD').out, '1');
  assert.equal(git(started, 'branch', '--show-current').out, 'trunk', 'their branch name is kept');

  // A folder inside somebody else's repository gets no repository of its own.
  const outer = tempRepo({ 'README.md': 'Outer.\n' });
  git(outer, 'init', '-q', '-b', 'main');
  const inner = path.join(outer, 'idea');
  fs.mkdirSync(inner);
  const nested = await setup(inner, PROTOTYPE, withGit);
  assert.equal(nested.code, 0);
  assert.match(nested.out, new RegExp(`^Not saved in git: this folder is inside another git repository \\(${outer.replace(/[.\\/]/g, '\\$&')}\\), so no repository was started for it and nothing was committed\\.$`, 'm'));
  assert.ok(!exists(inner, '.git'));
  assert.equal(git(outer, 'diff', '--cached', '--name-only').out, '');
});

test('a uxagent of another version in a folder above does not count as the workspace\'s own', async () => {
  // npm's 0.0.0 placeholder, which has no commands, installed in the folder above.
  const above = tempRepo({ 'node_modules/uxagent/package.json': JSON.stringify({ name: 'uxagent', version: '0.0.0' }) });
  const root = path.join(above, 'my-idea');
  fs.mkdirSync(root);
  const { version } = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8'));
  const { code, out, spawned } = await setup(root, PROTOTYPE, { packages: null, uxagent: false, spawn: (command) => {
    if (command === 'npm') linkPackages(root);
    return { status: 0, stdout: '', stderr: '' };
  } });
  assert.equal(code, 0, out);
  assert.match(spawned.join('\n'), new RegExp(`^npm install -D -E uxagent@${version.replaceAll('.', '\\.')} `, 'm'));
  assert.equal(readJson(root, '.uxagent/config.json').$schema, '../node_modules/uxagent/schema/config.schema.json');

  // The same version above does count: a monorepo keeps it at its root.
  const mono = tempRepo({ 'packages/app/src/main.ts': '' });
  linkPackages(mono);
  assert.equal(installedSelf(path.join(mono, 'packages/app')), path.join(mono, 'node_modules/uxagent'));
  assert.equal(installedSelf(root), path.join(root, 'node_modules/uxagent'));
});

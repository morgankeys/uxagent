// The packages a project's scripts need: declared in the manifest, checked by setup, added
// only after a yes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { builtinModules } from 'node:module';
import path from 'node:path';
import { test } from 'node:test';
import { initialApp, loadConfig, updateConfig } from 'uxagent/config';
import { addCommand, addPackages, findPackage, missingMessage, missingPackages, packageManager, requirements, runCommand } from '../../src/setup/packages.mjs';
import { PKG, exists, git, installed, linkPackages, manifest, read, readJson, realGit, setup, snapshot, tempRepo, write } from './helpers.mjs';

const { version } = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8'));

const validator = manifest.skills.find((s) => s.name === 'design-validator');
const LINT = ['stylelint', 'postcss-html', 'postcss-selector-parser', 'postcss-value-parser'];
// What `npm install -D` would do, without the network.
const fakeInstall = (root) => (command, args) => {
  linkPackages(root, args.filter((a) => a.includes('@') && !a.startsWith('-')).map((a) => a.slice(0, a.lastIndexOf('@'))));
  return { status: 0 };
};

test('uxagent depends on nothing at runtime; what its scripts need is in the manifest', () => {
  const pkg = readJson(PKG, 'package.json');
  assert.deepEqual(pkg.dependencies ?? {}, {});
  assert.deepEqual(Object.keys(validator.requires).sort(), [...LINT].sort());
  // Each is pinned to the version this package is tested with.
  for (const skill of manifest.skills) {
    for (const [name, version] of Object.entries(skill.requires ?? {})) {
      assert.equal(pkg.devDependencies[name], version, `${skill.name} requires ${name}`);
      assert.match(version, /^\d+\.\d+\.\d+$/);
    }
  }
  assert.deepEqual(requirements([validator, { name: 'other', requires: { stylelint: '18.0.0' } }])[0], { name: 'stylelint', version: '18.0.0', for: ['design-validator', 'other'] });
});

// Every package a script imports must be declared, or it works only where the package
// manager hoists: under npm the project's copy sits at the top of node_modules and a script
// in node_modules/uxagent/ finds it by walking up, but pnpm with hoisting off shows uxagent
// only what it declares. So a package a script imports is in its skill's `requires` (setup
// adds it to the project) and in uxagent's optional peerDependencies (pnpm links the
// project's copy beside uxagent). The launcher and setup import nothing but Node and uxagent.
const IMPORTS = [
  /^\s*(?:import|export)\s[^;'"`]*?\bfrom\s*(['"])([^'"]+)\1/gm,
  /^\s*import\s*(['"])([^'"]+)\1/gm,
  // Not `:import("…")`, the CSS modules selector, which the validator's comments name.
  /(?<!:)\bimport\s*\(\s*(['"])([^'"]+)\1\s*\)/g,
  /\bimport\.meta\.resolve\s*\(\s*(['"])([^'"]+)\1/g,
  /\brequire(?:\.resolve)?\s*\(\s*(['"])([^'"]+)\1/g,
];
const codeFiles = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const file = path.join(dir, e.name);
  if (e.isDirectory()) return codeFiles(file);
  return /\.[mc]?js$/.test(e.name) ? [file] : [];
});
// The packages a file imports by name: not relative, not Node's own.
const importedPackages = (file) => {
  const text = fs.readFileSync(file, 'utf8');
  const names = new Set();
  for (const re of IMPORTS) {
    for (const [, , spec] of text.matchAll(re)) {
      if (spec.startsWith('.') || spec.startsWith('/') || spec.startsWith('node:') || builtinModules.includes(spec.split('/')[0])) continue;
      names.add(spec.split('/').slice(0, spec.startsWith('@') ? 2 : 1).join('/'));
    }
  }
  return names;
};

test('every package a script imports is declared, so it works without hoisting', () => {
  const pkg = readJson(PKG, 'package.json');
  const optionalPeer = (name) => Boolean(pkg.peerDependencies?.[name]) && pkg.peerDependenciesMeta?.[name]?.optional === true;
  const problems = [];
  for (const area of ['bin', 'src']) {
    for (const file of codeFiles(path.join(PKG, area))) {
      for (const name of importedPackages(file)) {
        if (name !== 'uxagent') problems.push(`${path.relative(PKG, file)} imports ${name}: the launcher and setup import nothing but Node and uxagent`);
      }
    }
  }
  const seen = new Set();
  for (const dir of fs.readdirSync(path.join(PKG, 'scripts'))) {
    const skill = manifest.skills.find((s) => s.name === dir);
    for (const file of codeFiles(path.join(PKG, 'scripts', dir))) {
      for (const name of importedPackages(file)) {
        if (name === 'uxagent') continue;
        seen.add(name);
        const where = `${path.relative(PKG, file)} imports ${name}`;
        if (!skill?.requires?.[name]) problems.push(`${where}, which is not in \`${dir}\`'s requires in agents/manifest.json`);
        if (!optionalPeer(name)) problems.push(`${where}, which is not an optional peer dependency in package.json`);
      }
    }
  }
  // A package a skill requires can be loaded without an import (Stylelint loads a custom
  // syntax from its config), so every one is a peer dependency too.
  for (const skill of manifest.skills) {
    for (const name of Object.keys(skill.requires ?? {})) {
      if (!optionalPeer(name)) problems.push(`${skill.name} requires ${name}, which is not an optional peer dependency in package.json`);
    }
  }
  // And nothing is a peer dependency that no skill requires.
  const required = new Set(manifest.skills.flatMap((s) => Object.keys(s.requires ?? {})));
  for (const name of Object.keys(pkg.peerDependencies ?? {})) {
    if (!required.has(name)) problems.push(`package.json has peer dependency ${name}, which no skill requires`);
  }
  assert.deepEqual(problems, []);
  // The scan sees what the validator imports, so a pass means something.
  assert.ok(['stylelint', 'postcss-selector-parser', 'postcss-value-parser'].every((n) => seen.has(n)), [...seen].join(', '));
});

test('a package is found the way Node finds it: in node_modules here or above', () => {
  const root = tempRepo({ 'node_modules/here/package.json': '{}', 'packages/app/node_modules/near/package.json': '{}', 'packages/app/src/x.js': '' });
  const from = path.join(root, 'packages/app/src');
  assert.equal(findPackage(from, 'near'), path.join(root, 'packages/app/node_modules/near'));
  assert.equal(findPackage(from, 'here'), path.join(root, 'node_modules/here'));
  assert.equal(findPackage(from, 'nowhere-at-all-uxagent-test'), null);
  assert.deepEqual(missingPackages(root, [validator]).map((p) => p.name), ['uxagent', ...LINT]);
  assert.deepEqual(missingPackages(root, [validator], { self: false }).map((p) => p.name), LINT);
  assert.deepEqual(missingPackages(root, []), [], 'no script, nothing needed');
  write(root, 'yarn.lock', '');
  assert.deepEqual(addCommand(root, [{ name: 'stylelint', version: '18.0.0' }]), ['yarn', 'add', '-D', '-E', 'stylelint@18.0.0']);
});

test('the package manager is told by the nearest lockfile, up to the root of the repository', () => {
  const repo = tempRepo({ 'apps/web/package.json': '{}', '.git/HEAD': 'ref: refs/heads/main\n' });
  const web = path.join(repo, 'apps/web');
  assert.equal(packageManager(web).name, 'npm', 'no lockfile anywhere');
  // A workspace keeps its lockfile at its root, above the project.
  write(repo, 'pnpm-lock.yaml', '');
  assert.equal(packageManager(web).name, 'pnpm');
  assert.deepEqual(addCommand(web, [{ name: 'stylelint', version: '18.0.0' }]), ['pnpm', 'add', '-D', '-E', 'stylelint@18.0.0']);
  // The project's own lockfile is nearer.
  write(repo, 'apps/web/package-lock.json', '{}');
  assert.equal(packageManager(web).name, 'npm');
  for (const [file, name] of [['yarn.lock', 'yarn'], ['bun.lock', 'bun'], ['bun.lockb', 'bun'], ['pnpm-workspace.yaml', 'pnpm']]) {
    assert.equal(packageManager(tempRepo({ [file]: '' })).name, name, file);
  }
  // A lockfile above the repository, or above a folder that is in no repository, is some
  // other project's.
  const outer = tempRepo({ 'yarn.lock': '', 'inner/.git/HEAD': '', 'inner/app/package.json': '{}', 'loose/package.json': '{}' });
  assert.equal(packageManager(path.join(outer, 'inner/app')).name, 'npm');
  assert.equal(packageManager(path.join(outer, 'loose')).name, 'npm');
});

test('at the root of a pnpm or Yarn 1 workspace the command says the root is meant', async () => {
  const stylelint = [{ name: 'stylelint', version: '18.0.0' }];
  const YARN_1 = '# THIS IS AN AUTOGENERATED FILE. DO NOT EDIT THIS FILE DIRECTLY.\n# yarn lockfile v1\n\n\n';
  const YARN_4 = '# This file is generated by running "yarn install" inside your project.\n\n__metadata:\n  version: 8\n';
  const workspaces = JSON.stringify({ name: 'root', private: true, workspaces: ['packages/*'] });

  const pnpm = tempRepo({ 'pnpm-workspace.yaml': 'packages:\n  - packages/*\n', 'pnpm-lock.yaml': '', 'packages/app/package.json': '{}', '.git/HEAD': '' });
  assert.deepEqual(addCommand(pnpm, stylelint), ['pnpm', 'add', '-D', '-E', '-w', 'stylelint@18.0.0']);
  assert.deepEqual(addCommand(path.join(pnpm, 'packages/app'), stylelint), ['pnpm', 'add', '-D', '-E', 'stylelint@18.0.0'], 'a package of the workspace needs no flag');
  assert.deepEqual(packageManager(tempRepo({ 'pnpm-lock.yaml': '' })).add, ['pnpm', 'add', '-D', '-E'], 'nor does a project that is no workspace');

  const yarn = tempRepo({ 'yarn.lock': YARN_1, 'package.json': workspaces, 'packages/app/package.json': '{}', '.git/HEAD': '' });
  assert.deepEqual(addCommand(yarn, stylelint), ['yarn', 'add', '-D', '-E', '-W', 'stylelint@18.0.0']);
  assert.deepEqual(addCommand(path.join(yarn, 'packages/app'), stylelint), ['yarn', 'add', '-D', '-E', 'stylelint@18.0.0']);
  assert.deepEqual(packageManager(tempRepo({ 'yarn.lock': YARN_1, 'package.json': '{ "name": "one" }' })).add, ['yarn', 'add', '-D', '-E'], 'Yarn 1 with no workspaces');
  assert.deepEqual(packageManager(tempRepo({ 'yarn.lock': YARN_4, 'package.json': workspaces })).add, ['yarn', 'add', '-D', '-E'], 'a later Yarn adds to the root as it is, and has no -W');
  assert.deepEqual(packageManager(tempRepo({ 'yarn.lock': YARN_1, 'package.json': 'not json' })).add, ['yarn', 'add', '-D', '-E']);

  // Setup shows the command with the flag, and runs it that way.
  write(pnpm, 'src/main.ts', '');
  linkPackages(pnpm, ['uxagent']);
  const asked = await setup(pnpm, [], { packages: null });
  assert.match(asked.out, /^ {2}add {3}Add them now: pnpm add -D -E -w stylelint@/m);
  const added = await setup(pnpm, [], { packages: 'add', spawn: fakeInstall(pnpm) });
  assert.match(added.spawned[0], /^pnpm add -D -E -w stylelint@/);
  assert.match(added.out, /^Adding 4 packages: pnpm add -D -E -w stylelint@/m);
});

test('on Windows a package manager is run through the shell, as one line with its words quoted', () => {
  const calls = [];
  const run = (command, args, options) => {
    calls.push({ command, args, options });
    return { status: 0 };
  };
  runCommand('npm', ['install', '-D', '-E', 'uxagent@1.0.0', 'C:\\My Work\\uxagent.tgz', 'a&b', ''], { cwd: 'x' }, { run, platform: 'win32' });
  assert.deepEqual(calls[0], { command: 'npm install -D -E uxagent@1.0.0 "C:\\My Work\\uxagent.tgz" "a&b" ""', args: [], options: { cwd: 'x', shell: true } });
  // Anywhere else it is started as it always was, with no shell.
  runCommand('npm', ['install', 'a b'], { cwd: 'x' }, { run, platform: 'linux' });
  assert.deepEqual(calls[1], { command: 'npm', args: ['install', 'a b'], options: { cwd: 'x' } });

  // Adding packages goes through it.
  const root = tempRepo({ 'package.json': '{}' });
  const result = addPackages(root, [{ name: 'stylelint', version: '18.0.0' }, { name: 'uxagent', spec: 'C:\\My Work\\uxagent.tgz' }], { run, platform: 'win32', stdio: 'pipe' });
  assert.equal(calls[2].command, 'npm install -D -E stylelint@18.0.0 "C:\\My Work\\uxagent.tgz"');
  assert.deepEqual(calls[2].args, []);
  assert.equal(calls[2].options.shell, true);
  assert.equal(result.command, 'npm install -D -E stylelint@18.0.0 C:\\My Work\\uxagent.tgz');
});

test('with Yarn Plug\'n\'Play there is no node_modules: setup stops and says what to set, and adds nothing', async () => {
  const root = tempRepo({ 'src/main.ts': '', 'yarn.lock': '__metadata:\n  version: 8\n', '.pnp.cjs': '' });
  const before = snapshot(root);
  for (const packages of [null, 'add', 'skip']) {
    const { code, out, spawned } = await setup(root, [], { packages, uxagent: false });
    assert.equal(code, 1, out);
    assert.equal(out, [
      'uxagent setup: stopped before changing anything.',
      '  This project uses Yarn Plug\'n\'Play (it has .pnp.cjs), which keeps no node_modules folder. uxagent\'s scripts are found and run from node_modules, so uxagent and the packages its scripts need cannot be found here, and adding them would not change that.',
      '    Set `nodeLinker: node-modules` in .yarnrc.yml, run `yarn install`, then run `npx uxagent setup` again.',
    ].join('\n'));
    assert.deepEqual(spawned, []);
    assert.deepEqual(snapshot(root), before);
  }
  // With the node-modules linker (the packages are found), setup runs as anywhere.
  fs.rmSync(path.join(root, '.pnp.cjs'));
  linkPackages(root);
  assert.equal((await setup(root, [], { packages: null })).code, 0);
  // A project that is set up and then moved to Plug'n'Play: the check says the same.
  write(root, '.pnp.cjs', '');
  fs.rmSync(path.join(root, 'node_modules'), { recursive: true });
  const check = await setup(root, ['--check'], { uxagent: false });
  assert.match(check.out, /^Not installed: uxagent@\S+, stylelint@.*\.\n {2}This project uses Yarn Plug'n'Play/m);
  assert.doesNotMatch(check.out, /--packages add/);
  // A command whose packages are missing says the same, not "add them".
  assert.equal(missingMessage(root, 'design-validator', [{ name: 'stylelint', version: '18.0.0' }]), [
    'uxagent design-validator: this command needs packages that are not installed in this project:',
    '  stylelint@18.0.0',
    'This project uses Yarn Plug\'n\'Play (it has .pnp.cjs), which keeps no node_modules folder. uxagent\'s scripts are found and run from node_modules, so uxagent and the packages its scripts need cannot be found here, and adding them would not change that.',
    'Set `nodeLinker: node-modules` in .yarnrc.yml, run `yarn install`, then run `npx uxagent setup` again.',
  ].join('\n'));
});

test('after adding packages in a repository that does not ignore node_modules, setup says so', async () => {
  const NOTE = /^Note: git does not ignore node_modules\/ in this repository, so the packages that were just installed show up as files to commit\. Add this line to \.gitignore:\n {4}node_modules\/$/m;
  const root = tempRepo({ 'src/main.ts': '' });
  realGit()('git', ['init', '-q'], { cwd: root });
  linkPackages(root, ['uxagent']);
  const added = await setup(root, [], { packages: 'add', spawn: fakeInstall(root) });
  assert.equal(added.code, 0, added.out);
  assert.match(added.out, NOTE);
  // The section setup keeps in .gitignore is not changed for it: the repo's rules are its own.
  assert.doesNotMatch(read(root, '.gitignore'), /node_modules/);

  // Ignored already: nothing to say.
  write(root, '.gitignore', `node_modules\n${read(root, '.gitignore')}`);
  fs.rmSync(path.join(root, 'node_modules/stylelint'));
  const again = await setup(root, [], { packages: 'add', spawn: fakeInstall(root) });
  assert.match(again.out, /Added stylelint as a dev dependency|Added stylelint as dev dependencies/);
  assert.doesNotMatch(again.out, NOTE);

  // Not a repository, or nothing was added: nothing to say either.
  const loose = tempRepo({ 'src/main.ts': '' });
  linkPackages(loose, ['uxagent']);
  assert.doesNotMatch((await setup(loose, [], { packages: 'add', spawn: fakeInstall(loose) })).out, NOTE);
  const skipped = tempRepo({ 'src/main.ts': '' });
  realGit()('git', ['init', '-q'], { cwd: skipped });
  assert.doesNotMatch((await setup(skipped, [], { packages: 'skip' })).out, NOTE);
});

test('setup asks before adding packages, and adds nothing without a yes', async () => {
  const root = tempRepo({ 'src/main.ts': '' });
  linkPackages(root, ['uxagent']); // as after `npm install -D -E uxagent`
  const asked = await setup(root, [], { packages: null });
  assert.equal(asked.code, 3);
  assert.match(asked.out, /^Question: 4 packages that uxagent's scripts need are not installed in this project\. Add them as dev dependencies\?$/m);
  assert.match(asked.out, /^ {2}add {3}Add them now: npm install -D -E stylelint@/m);
  assert.deepEqual(asked.spawned, []);
  assert.ok(!exists(root, '.uxagent'));

  // Skip: everything else is set up, and the run says what will not work and how to fix it.
  const skipped = await setup(root, ['--packages', 'skip'], { packages: null });
  assert.equal(skipped.code, 0);
  assert.deepEqual(skipped.spawned, []);
  assert.match(skipped.out, /Not installed: stylelint@\S+, postcss-html@\S+, postcss-selector-parser@\S+, and postcss-value-parser@\S+\./);
  assert.match(skipped.out, /`npx uxagent design-validator` will not run until they are added: `npx uxagent setup --packages add`, or `npm install -D -E stylelint@/);
  assert.ok(!exists(root, 'package.json'));
  // --check reports them, and stays green: no file would change.
  const check = await setup(root, ['--check']);
  assert.equal(check.code, 0);
  assert.match(check.out, /Not installed: stylelint@/);

  // Add: one install command, as dev dependencies, pinned; a package.json to record them.
  const added = await setup(root, ['--packages', 'add'], { packages: null, spawn: fakeInstall(root) });
  assert.equal(added.code, 0, added.out);
  assert.deepEqual(added.spawned, [`npm install -D -E ${Object.entries(validator.requires).map(([n, v]) => `${n}@${v}`).join(' ')}`]);
  assert.match(added.out, /Added stylelint, postcss-html, postcss-selector-parser, and postcss-value-parser as dev dependencies, and created package\.json to record them\./);
  assert.deepEqual(Object.keys(readJson(root, 'package.json')).sort(), ['name', 'private']);

  // Once they are there, nothing is asked, with or without a terminal.
  const quiet = await setup(root, [], { packages: null });
  assert.equal(quiet.code, 0);
  assert.doesNotMatch(quiet.out, /packages|Not installed/);
  assert.match((await setup(root, ['--status'])).out, /Packages the scripts need: all installed/);
});

test('on a terminal the packages question takes Enter for yes', async () => {
  const root = tempRepo({ 'src/main.ts': '', 'package.json': '{"name":"x","devDependencies":{"vite":"1"}}' });
  linkPackages(root, ['uxagent']);
  const { code, out, spawned } = await setup(root, [], { packages: null, typed: [''], spawn: fakeInstall(root) });
  assert.equal(code, 0, out);
  assert.equal(spawned.length, 1);
  assert.match(out, /\(Enter for add\)/);
  assert.equal(read(root, 'package.json'), '{"name":"x","devDependencies":{"vite":"1"}}', 'an existing package.json is the package manager\'s to change');
});

test('uxagent itself is not in the project: setup says it will add it, and asks first', async () => {
  // As on a bare `npx uxagent setup`, or with uxagent installed globally.
  const root = tempRepo({ 'src/main.ts': '' });
  const asked = await setup(root, [], { packages: null, uxagent: false });
  assert.equal(asked.code, 3);
  assert.deepEqual(fs.readdirSync(root), ['src'], 'nothing is written before the answer');
  assert.match(asked.out, /^Question: uxagent is not installed in this project: this run comes from somewhere else \(a bare `npx uxagent`, or a global install\)\. A project needs its own, so that every command runs the version its skills and docs were written by\. Setup will add uxagent as a dev dependency, with the 4 packages its scripts need:$/m);
  assert.match(asked.out, new RegExp(`^ {2}npm install -D -E uxagent@${version} stylelint@`, 'm'), 'the command is shown');
  assert.match(asked.out, /^ {2}Answer with: --packages <add\|skip>$/m);

  // No: it stops, having changed nothing, and prints the command.
  const no = await setup(root, [], { packages: 'skip', uxagent: false });
  assert.equal(no.code, 1);
  assert.deepEqual(fs.readdirSync(root), ['src']);
  assert.match(no.out, /^uxagent setup: stopped\. Nothing was changed\.\n {2}uxagent has to be installed in this project before it can be set up\. To add it yourself, with the packages its scripts need:\n {4}npm install -D -E uxagent@\S+ stylelint@\S+ .*\n {2}Then run `npx uxagent setup` again\.$/m);
  assert.deepEqual(no.spawned, []);
  const typedNo = await setup(root, [], { packages: null, uxagent: false, typed: ['skip'] });
  assert.equal(typedNo.code, 1);
  assert.match(typedNo.out, /1\. add {3}Add it now, and set the project up\./);
  assert.deepEqual(fs.readdirSync(root), ['src']);

  // Yes (`--packages add` with no terminal): it is added with the rest, and the project is set up.
  const yes = await setup(root, [], { packages: 'add', uxagent: false, spawn: fakeInstall(root) });
  assert.equal(yes.code, 0, yes.out);
  assert.match(yes.spawned[0], new RegExp(`^npm install -D -E uxagent@${version} stylelint@`));
  assert.match(yes.out, /Added uxagent, stylelint, .* as dev dependencies, and created package\.json to record them\./);
  assert.ok(exists(root, '.uxagent/lock.json') && exists(root, 'node_modules/uxagent'));
  assert.equal((await setup(root, ['--check'], { packages: null, uxagent: false })).code, 0);

  // With no script that needs a package, uxagent is the only thing named.
  const lean = tempRepo({ 'src/main.ts': '', '.uxagent/config.json': JSON.stringify({ version: 2, mode: 'production', skills: { 'design-validator': false } }) });
  const alone = await setup(lean, [], { packages: null, uxagent: false });
  assert.match(alone.out, /Setup will add uxagent as a dev dependency:$/m);
  assert.doesNotMatch(alone.out, /stylelint/);
});

test('around a codebase that is not in git, a first run offers to start a repository', async () => {
  const root = tempRepo({ 'src/main.ts': '' });
  const asked = await setup(root, [], { git: null, starter: null }); // a codebase is never asked about a starter
  assert.equal(asked.code, 3);
  assert.match(asked.out, /^Question: This folder is not a git repository\. Start one here\?$/m);
  assert.match(asked.out, /With git, every change an agent makes can be reviewed before it is kept, and undone after\./);
  assert.match(asked.out, /Setup only runs `git init`: it commits nothing\. \/uxagent-setup can then manage branches and commits for you \(the `workflow` module\), if you want that\./);
  assert.match(asked.out, /^ {2}npx uxagent setup --packages skip --git <init\|skip>$/m);
  assert.ok(!exists(root, '.uxagent'));

  // Yes: `git init`, and nothing is committed.
  const yes = await setup(root, [], { git: 'init', spawn: realGit() });
  assert.equal(yes.code, 0, yes.out);
  assert.match(yes.out, /Started a git repository here \(`git init`\)\. Nothing is committed yet/);
  assert.ok(exists(root, '.git'));
  assert.equal(git(root, 'rev-list', '--all', '--count').out, '0');
  assert.deepEqual(yes.spawned, ['git init']);
  // It is asked once: a later run has nothing to say about git, repository or not.
  const again = await setup(root, [], { git: null });
  assert.equal(again.code, 0);
  assert.doesNotMatch(again.out, /git/i);

  // No: a line that says how, and nothing else.
  const other = tempRepo({ 'src/main.ts': '' });
  const no = await setup(other, [], { git: 'skip' });
  assert.equal(no.code, 0);
  assert.match(no.out, /Not a git repository\. To start one later: `git init`\./);
  assert.ok(!exists(other, '.git'));
  assert.equal((await setup(other, [], { git: null })).code, 0, 'not asked again after the first run');

  // In a repository already (here, a subfolder of one), there is no question.
  const repo = tempRepo({ 'apps/web/src/main.ts': '' });
  realGit()('git', ['init', '-q'], { cwd: repo });
  const inside = await setup(path.join(repo, 'apps/web'), [], { git: null });
  assert.equal(inside.code, 0, inside.out);
  assert.doesNotMatch(inside.out, /git repository/);

  // git that is not there to run: said, and setup is done all the same.
  const noGit = tempRepo({ 'src/main.ts': '' });
  const failed = await setup(noGit, [], { git: 'init', spawn: () => ({ status: 1 }) });
  assert.equal(failed.code, 0);
  assert.match(failed.out, /Could not start a git repository: `git init` did not work\./);
  assert.ok(exists(noGit, '.uxagent/lock.json'));
});

test('an install that fails is reported with the command to run, and the exit code says so', async () => {
  const root = tempRepo({ 'src/main.ts': '' });
  const { code, out, spawned } = await setup(root, ['--packages', 'add'], { packages: null, uxagent: false });
  assert.equal(code, 1);
  assert.equal(spawned.length, 1);
  assert.match(out, /That did not work: uxagent, stylelint, .* are still not installed\. Run it yourself and read what it prints:\n {4}npm install -D -E uxagent@/);
  assert.doesNotMatch(out, /The last lines/, 'the stand-in printed nothing');
  // The rest of setup is done all the same.
  assert.ok(exists(root, '.uxagent/.library/skills/design-validator/SKILL.md'));

  // What the package manager said is shown: its last lines, so the reason is on the page.
  const said = Array.from({ length: 12 }, (_, i) => `npm error line ${i + 1}`).join('\n');
  const other = tempRepo({ 'src/main.ts': '' });
  const failed = await setup(other, ['--packages', 'add'], { packages: null, uxagent: false, spawn: () => ({ status: 1, stdout: 'ignored', stderr: `${said}\nnpm error 404 Not Found - GET https://registry.npmjs.org/uxagent\n\n` }) });
  assert.equal(failed.code, 1);
  assert.match(failed.out, /\n {4}npm install -D -E uxagent@\S+ .*\n {2}The last lines npm printed:\n {4}npm error line 6\n/);
  assert.match(failed.out, /\n {4}npm error line 12\n {4}npm error 404 Not Found - GET https:\/\/registry\.npmjs\.org\/uxagent$/m);
  assert.doesNotMatch(failed.out, /npm error line 5\n|ignored/);
});

test('a package installed at another major version is noted', async () => {
  const root = await installed();
  linkPackages(root, ['uxagent', 'postcss-html', 'postcss-selector-parser', 'postcss-value-parser']);
  write(root, 'node_modules/stylelint/package.json', '{"name":"stylelint","version":"16.2.1"}');
  const { code, out } = await setup(root, [], { packages: null });
  assert.equal(code, 0);
  assert.match(out, /Note: stylelint 16\.2\.1 is installed; design-validator is tested with 18\.0\.0\./);
});

test('a script records an app through uxagent/config, and the next setup run picks it up', async () => {
  const root = await installed();
  updateConfig(root, (raw) => { raw.apps.push({ ...initialApp({ name: 'docs', path: 'Code/docs' }), stack: { framework: 'astro', language: 'typescript', styling: 'astro style blocks' } }); });
  const config = loadConfig({ root });
  assert.deepEqual(config.apps.map((app) => app.name), ['app', 'docs']);
  assert.equal(config.app('docs').stack.framework, 'astro');
  assert.equal(config.app('docs').commands.dev, null);
  await setup(root);
  assert.match(read(root, 'AGENTS.md'), /under `src\/` and `Code\/docs\/`\./);
  assert.ok(fs.existsSync(path.join(root, '.cursor/rules/ux-design-system.mdc')));
});

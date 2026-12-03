// The packages a project's scripts need: declared in the manifest, checked by setup, added
// only after a yes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { initialApp, loadConfig, updateConfig } from 'uxagent/config';
import { addCommand, findPackage, missingPackages, packageManager, requirements } from '../../src/setup/packages.mjs';
import { PKG, exists, installed, linkPackages, manifest, read, readJson, setup, tempRepo, write } from './helpers.mjs';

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

test('an install that fails is reported with the command to run, and the exit code says so', async () => {
  const root = tempRepo({ 'src/main.ts': '' });
  const { code, out, spawned } = await setup(root, ['--packages', 'add'], { packages: null });
  assert.equal(code, 1);
  assert.equal(spawned.length, 1);
  assert.match(out, /That did not work: uxagent, stylelint, .* are still not installed\. Run it yourself and read what it prints:\n {4}npm install -D -E uxagent@/);
  // The rest of setup is done all the same.
  assert.ok(exists(root, '.uxagent/.library/skills/design-validator/SKILL.md'));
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

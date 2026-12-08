// The launcher: which commands there are, and which version of a script runs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { commands, locateScript } from '../../src/cli/index.mjs';
import { BIN, PKG, exists, installCopy, installed, linkPackages, manifest, read, tempRepo, write } from '../setup/helpers.mjs';

const run = (cwd, ...args) => {
  const result = spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8' });
  return { code: result.status, out: result.stdout, err: result.stderr };
};
const runBin = (bin, cwd, ...args) => {
  const result = spawnSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8' });
  return { code: result.status, out: result.stdout, err: result.stderr };
};
const CUSTOM = '.uxagent/customizations/scripts/design-validator';
const VALIDATOR = `${CUSTOM}/index.mjs`;
const PACKAGED = path.join(PKG, 'scripts/design-validator/index.mjs');

test('the commands are the package\'s own and one per skill with a script, each with a line of help', () => {
  const list = commands();
  assert.deepEqual(list.map((c) => c.name), ['setup', 'update', 'customize', 'create-prototype', 'stack-setup', 'design-tokens', 'design-validator', 'design-add-components', 'design-catalog', 'design-export', 'figma-connect', 'editor-setup']);
  for (const command of list) assert.ok(command.summary.length > 20, command.name);
  for (const gone of ['init', 'sync', 'doctor', 'eject', 'restore']) assert.ok(!list.some((c) => c.name === gone), gone);
  // `setup`, `update`, and `customize` are part of the package: a module in src/setup/, and no script
  // a project could have its own version of.
  const builtIn = list.filter((c) => c.module);
  assert.deepEqual(builtIn.map((c) => c.name), ['setup', 'update', 'customize']);
  for (const { name, module } of builtIn) {
    assert.ok(fs.existsSync(path.join(PKG, 'src/cli', module)), name);
    assert.ok(manifest.skills.some((s) => s.command === name && !fs.existsSync(path.join(PKG, 'scripts', s.name))), name);
  }
  // Every other command is a skill's script: scripts/<skill name>/index.mjs.
  for (const { name, skill } of list.filter((c) => !c.module)) {
    assert.equal(skill.command, name);
    assert.ok(fs.existsSync(path.join(PKG, 'scripts', skill.name, 'index.mjs')), skill.name);
  }

  const help = run(PKG, '--help');
  assert.equal(help.code, 0);
  for (const { name } of list) assert.match(help.out, new RegExp(`^ {2}${name} `, 'm'));
  assert.equal(run(PKG, '--version').out.trim(), JSON.parse(read(PKG, 'package.json')).version);
  const unknown = run(PKG, 'sync');
  assert.equal(unknown.code, 1);
  assert.match(unknown.err, /unknown command `sync`/);
});

test('in a project, the script runs from the package, and setup copies none', async () => {
  const root = await installed({ 'src/Card.module.css': '.a { color: red; }\n' });
  linkPackages(root);
  assert.ok(!exists(root, '.uxagent/scripts'), 'setup copies no script into the project');
  assert.deepEqual(locateScript('design-validator', path.join(root, 'src')), { file: PACKAGED, root, own: false });

  const stock = run(path.join(root, 'src'), 'design-validator');
  assert.equal(stock.code, 0, stock.err);
  assert.match(stock.out, /design-validator: \d+ deviation/);
  assert.equal(stock.err, '');
  assert.ok(fs.existsSync(path.join(root, 'design-system/deviations-backlog.md')));

  // Outside any project the package's script runs the same way.
  const outside = run(tempRepo(), 'design-export', '--list');
  assert.equal(outside.code, 0, outside.err);
  assert.equal(outside.err, '');
  assert.match(outside.out, /lovable/);
});

test('a script the project customized runs from .uxagent/customizations/scripts/ instead', async () => {
  const root = await installed({ 'src/Card.module.css': '.a { color: red; }\n' });
  linkPackages(root);
  fs.cpSync(path.join(PKG, 'scripts/design-validator'), path.join(root, CUSTOM), { recursive: true });
  assert.deepEqual(locateScript('design-validator', path.join(root, 'src')), { file: path.join(root, VALIDATOR), root, own: true });

  // Unchanged, the project's version runs like the package's, with nothing on stderr.
  const same = run(root, 'design-validator');
  assert.equal(same.code, 0, same.err);
  assert.match(same.out, /design-validator: \d+ deviation/);
  assert.equal(same.err, '');

  // Change it, and the change is what runs.
  write(root, VALIDATOR, `${read(root, VALIDATOR)}\nconsole.log('this is the project version');\n`);
  assert.match(run(path.join(root, 'src'), 'design-validator').out, /this is the project version/);
  write(root, VALIDATOR, "export async function cli(argv) { console.log(`ours: ${argv.join(' ')}`); return 7; }\n");
  const ours = run(root, 'design-validator', '--strict', '--app', 'app');
  assert.equal(ours.out.trim(), 'ours: --strict --app app');
  assert.equal(ours.code, 7, 'the script\'s exit code is the command\'s');

  // Another script is still the package's.
  assert.equal(locateScript('design-tokens', root).own, false);
});

test('setup, update, and customize always run from the package, whatever the project holds', async () => {
  const root = await installed();
  for (const name of ['uxagent-setup', 'setup', 'uxagent-customize', 'customize', 'uxagent-update', 'update']) {
    write(root, `.uxagent/customizations/scripts/${name}/index.mjs`, "export async function cli() { console.log('hijacked'); return 0; }\n");
  }
  const { out } = run(root, 'setup', '--check');
  assert.doesNotMatch(out, /hijacked/);
  assert.match(out, /uxagent setup --check:/);
  const listing = run(root, 'customize');
  assert.doesNotMatch(listing.out, /hijacked/);
  assert.match(listing.out, /uxagent customize: 6 customizations/);
  // UXAGENT_PACKAGE, so that update asks without asking npm which version is newest.
  const update = spawnSync(process.execPath, [BIN, 'update'], { cwd: root, encoding: 'utf8', env: { ...process.env, UXAGENT_PACKAGE: PKG } });
  update.out = update.stdout;
  assert.doesNotMatch(update.out, /hijacked/);
  assert.match(update.out, /Question: Update uxagent in this project\?/);
});

test('a script whose packages are missing says which and how to add them, with no stack trace', async () => {
  const version = JSON.parse(read(PKG, 'package.json')).version;
  const needs = Object.entries(manifest.skills.find((s) => s.name === 'design-validator').requires).map(([name, v]) => `${name}@${v}`);
  const message = (...packages) => [
    'uxagent design-validator: this command needs packages that are not installed in this project:',
    ...packages.map((p) => `  ${p}`),
    'Add them as dev dependencies:',
    `  npm install -D -E ${packages.join(' ')}`,
    'or run `npx uxagent setup --packages add`, which does the same.',
  ].join('\n');

  // uxagent is installed in the project, and the linting packages are not: the package's
  // script names those.
  const root = await installed();
  const bin = installCopy(root);
  const none = runBin(bin, root, 'design-validator');
  assert.equal(none.code, 2);
  assert.equal(none.out, '');
  assert.equal(none.err.trim(), message(...needs));

  // Some of them, in the project's own package manager.
  linkPackages(root, ['postcss-html']);
  write(root, 'pnpm-lock.yaml', '');
  const some = runBin(bin, root, 'design-validator');
  assert.equal(some.code, 2);
  assert.match(some.err, /^ {2}stylelint@/m);
  assert.doesNotMatch(some.err, /^ {2}(uxagent|postcss-html)@/m);
  assert.match(some.err, /^ {2}pnpm add -D -E stylelint@\S+ postcss-selector-parser@\S+ postcss-value-parser@\S+$/m);
  assert.doesNotMatch(some.err, /ERR_MODULE_NOT_FOUND|node:internal|^\s+at /m);

  // A script with no packages of its own runs.
  assert.equal(runBin(bin, root, 'design-export', '--list').code, 0);

  // uxagent run from somewhere else (a bare `npx`, a global install) in a project that
  // has not installed it: the packages can only reach the script through the project, so
  // uxagent is one of the things to add.
  const bare = await installed();
  fs.rmSync(path.join(bare, 'node_modules'), { recursive: true });
  const elsewhere = installCopy(tempRepo());
  const away = runBin(elsewhere, bare, 'design-validator');
  assert.equal(away.code, 2);
  assert.equal(away.err.trim(), message(`uxagent@${version}`, ...needs));
  assert.equal(runBin(elsewhere, bare, 'design-export', '--list').code, 0);

  // A customized script imports uxagent from the project, so it needs uxagent there.
  fs.cpSync(path.join(PKG, 'scripts/design-export'), path.join(bare, '.uxagent/customizations/scripts/design-export'), { recursive: true });
  const custom = runBin(elsewhere, bare, 'design-export', '--list');
  assert.equal(custom.code, 2);
  assert.match(custom.err, new RegExp(`^ {2}uxagent@${version}$`, 'm'));
});

test('a customized script that cannot load is a plain message too, with the way back', async () => {
  const root = await installed();
  linkPackages(root);
  write(root, VALIDATOR, "import './not-there.mjs';\nexport const cli = () => 0;\n");
  const missing = run(root, 'design-validator');
  assert.equal(missing.code, 2);
  assert.match(missing.err, /uxagent design-validator: the script could not load\. It is this project's customized version, in \.uxagent\/customizations\/scripts\/design-validator\//);
  assert.match(missing.err, /not-there\.mjs/);
  assert.match(missing.err, /npx uxagent customize scripts\/design-validator --remove/);
  assert.doesNotMatch(missing.err, /^\s+at /m);

  write(root, VALIDATOR, 'export const cli = () => {\n');
  const broken = run(root, 'design-validator');
  assert.equal(broken.code, 2);
  assert.match(broken.err, /the script could not load/);
  assert.match(broken.err, /SyntaxError/);
  assert.doesNotMatch(broken.err, /^\s+at /m);
});

// The launcher: which commands there are, and which copy of a script runs.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { commands, locateScript } from '../../src/cli/index.mjs';
import { BIN, PKG, installed, linkPackages, manifest, read, remove, tempRepo, write } from '../setup/helpers.mjs';

const run = (cwd, ...args) => {
  const result = spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8' });
  return { code: result.status, out: result.stdout, err: result.stderr };
};
const VALIDATOR = '.uxagent/scripts/design-validator/index.mjs';

test('the commands are `setup` and one per skill with a script, each with a line of help', () => {
  const list = commands();
  assert.deepEqual(list.map((c) => c.name), ['setup', 'create-prototype', 'stack-setup', 'design-tokens', 'design-validator', 'design-add-components', 'design-catalog', 'design-export', 'figma-connect', 'editor-setup']);
  for (const command of list) assert.ok(command.summary.length > 20, command.name);
  for (const gone of ['init', 'sync', 'doctor', 'eject', 'restore']) assert.ok(!list.some((c) => c.name === gone), gone);
  // A command is a skill's script: scripts/<skill name>/index.mjs.
  for (const { name, skill } of list.slice(1)) {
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

test('in a project, the copy under .uxagent/scripts/ is the one that runs', async () => {
  const root = await installed({ 'src/Card.module.css': '.a { color: red; }\n' });
  linkPackages(root);
  assert.deepEqual(locateScript('design-validator', path.join(root, 'src')), { file: path.join(root, VALIDATOR), root, own: true });

  // The untouched copy runs like the package's own, with nothing on stderr.
  const stock = run(root, 'design-validator');
  assert.equal(stock.code, 0, stock.err);
  assert.match(stock.out, /design-validator: \d+ deviation/);
  assert.equal(stock.err, '');
  assert.ok(fs.existsSync(path.join(root, 'design-system/deviations-backlog.md')));

  // Change the project's copy, and the change is what runs.
  write(root, VALIDATOR, `${read(root, VALIDATOR)}\nconsole.log('this is the project copy');\n`);
  const edited = run(path.join(root, 'src'), 'design-validator');
  assert.match(edited.out, /this is the project copy/);
  write(root, VALIDATOR, "export async function cli(argv) { console.log(`ours: ${argv.join(' ')}`); return 7; }\n");
  const ours = run(root, 'design-validator', '--strict', '--app', 'app');
  assert.equal(ours.out.trim(), 'ours: --strict --app app');
  assert.equal(ours.code, 7, 'the script\'s exit code is the command\'s');
});

test('with no project copy, the package\'s copy runs and says the project copy is missing', async () => {
  const root = await installed({ 'src/Card.module.css': '.a { color: red; }\n' });
  linkPackages(root);
  remove(root, '.uxagent/scripts/design-validator');
  const { code, out, err } = run(root, 'design-validator');
  assert.equal(code, 0, err);
  assert.match(out, /design-validator: \d+ deviation/);
  assert.match(err, /this project has no copy of this script \(\.uxagent\/scripts\/design-validator\/\), so the one inside the uxagent package is running\. `npx uxagent setup` copies it in\./);
  assert.equal(locateScript('design-validator', root).own, false);

  // Outside any project there is nothing missing to mention.
  const outside = run(tempRepo(), 'design-export', '--list');
  assert.equal(outside.code, 0, outside.err);
  assert.equal(outside.err, '');
  assert.match(outside.out, /lovable/);
});

test('setup always runs from the package, whatever the project holds', async () => {
  const root = await installed();
  write(root, '.uxagent/scripts/uxagent-setup/index.mjs', "export async function cli() { console.log('hijacked'); return 0; }\n");
  write(root, '.uxagent/scripts/setup/index.mjs', "export async function cli() { console.log('hijacked'); return 0; }\n");
  const { out } = run(root, 'setup', '--check');
  assert.doesNotMatch(out, /hijacked/);
  assert.match(out, /uxagent setup --check:/);
});

test('a script whose packages are missing says which and how to add them, with no stack trace', async () => {
  const root = await installed();
  const none = run(root, 'design-validator');
  assert.equal(none.code, 2);
  assert.equal(none.out, '');
  const needs = Object.entries(manifest.skills.find((s) => s.name === 'design-validator').requires).map(([name, version]) => `${name}@${version}`);
  assert.equal(none.err.trim(), [
    'uxagent design-validator: this command needs packages that are not installed in this project:',
    `  uxagent@${JSON.parse(read(PKG, 'package.json')).version}`,
    ...needs.map((p) => `  ${p}`),
    'Add them as dev dependencies:',
    `  npm install -D -E uxagent@${JSON.parse(read(PKG, 'package.json')).version} ${needs.join(' ')}`,
    'or run `npx uxagent setup --packages add`, which does the same.',
  ].join('\n'));

  // With uxagent installed but not the linting packages, only those are named, in the
  // project's own package manager.
  linkPackages(root, ['uxagent', 'postcss-html']);
  write(root, 'pnpm-lock.yaml', '');
  const some = run(root, 'design-validator');
  assert.equal(some.code, 2);
  assert.match(some.err, /^ {2}stylelint@/m);
  assert.doesNotMatch(some.err, /^ {2}(uxagent|postcss-html)@/m);
  assert.match(some.err, /^ {2}pnpm add -D -E stylelint@\S+ postcss-selector-parser@\S+ postcss-value-parser@\S+$/m);
  assert.doesNotMatch(some.err, /ERR_MODULE_NOT_FOUND|node:internal|^\s+at /m);

  // A script with no packages of its own needs only uxagent.
  assert.equal(run(root, 'design-export', '--list').code, 0);
});

test('a script that cannot load for another reason is a plain message too', async () => {
  const root = await installed();
  linkPackages(root);
  write(root, VALIDATOR, "import './not-there.mjs';\nexport const cli = () => 0;\n");
  const { code, err } = run(root, 'design-validator');
  assert.equal(code, 2);
  assert.match(err, /uxagent design-validator: the script could not load\./);
  assert.match(err, /npx uxagent setup --reset \.uxagent\/scripts\/design-validator/);
  assert.doesNotMatch(err, /^\s+at /m);
});

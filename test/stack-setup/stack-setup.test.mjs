// `npx uxagent stack-setup`: a prototype's codebase in Code/<name>/, recorded as an app.
//
// Nothing here uses the network. `scaffolder()` stands in for the two commands that need
// it: the scaffolding tool (it writes the files create-vite 9.4.0 writes for a template,
// with stand-in content) and `npm install`. `uxagent setup`, the validator, the token
// script, and the export run for real.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import { cli } from '../../scripts/uxagent-stack-setup/index.mjs';
import { DEFAULT_STACK, SCAFFOLDER, STACKS } from '../../scripts/uxagent-stack-setup/stacks.mjs';
import { loadConfig } from '../../src/config/load.mjs';
import { makeZip, sampleExports } from '../design-tokens/helpers.mjs';
import { BIN, exists, git, gitEnv, linkPackages, read, readJson, setConfig, setup, snapshot, tempRepo, write } from '../setup/helpers.mjs';

// What create-vite 9.4.0 writes for each template (see `npm exec create-vite@9.4.0`).
const DEMO_CSS = '.hero { color: #aa3bff; padding: 32px; }\n';
const COMMON = { '.gitignore': 'node_modules\ndist\n', 'index.html': '<div id="app"></div>\n', 'public/favicon.svg': '<svg/>', 'public/icons.svg': '<svg/>', 'src/assets/hero.png': 'png', 'src/assets/vite.svg': '<svg/>', 'tsconfig.json': '{}' };
const SCAFFOLDS = {
  'react-ts': {
    ...COMMON,
    'src/main.tsx': "import './index.css'\nimport App from './App.tsx'\n",
    'src/App.tsx': "import './App.css'\nexport default () => <div className=\"hero\" />\n",
    'src/App.css': DEMO_CSS,
    'src/index.css': `:root { --accent: #aa3bff; }\n${DEMO_CSS}`,
    'src/assets/react.svg': '<svg/>',
    'vite.config.ts': '',
    'package.json': { scripts: { dev: 'vite', build: 'tsc -b && vite build', lint: 'oxlint', preview: 'vite preview' }, dependencies: { react: '^19.3.1' } },
  },
  'vue-ts': {
    ...COMMON,
    'src/main.ts': "import './style.css'\nimport App from './App.vue'\n",
    'src/App.vue': '<template><HelloWorld /></template>\n',
    'src/components/HelloWorld.vue': '<template><div class="hero" /></template>\n',
    'src/style.css': DEMO_CSS,
    'src/assets/vue.svg': '<svg/>',
    'vite.config.ts': '',
    'package.json': { scripts: { dev: 'vite', build: 'vue-tsc -b && vite build', preview: 'vite preview' }, dependencies: { vue: '^3.5.46' } },
  },
  'vanilla-ts': {
    ...COMMON,
    'src/main.ts': "import './style.css'\nimport { setupCounter } from './counter.ts'\n",
    'src/counter.ts': 'export function setupCounter() {}\n',
    'src/style.css': DEMO_CSS,
    'src/assets/typescript.svg': '<svg/>',
    'package.json': { scripts: { dev: 'vite', build: 'tsc && vite build', preview: 'vite preview' } },
  },
};

// A `run` for the script. `fail` names a step to break: 'scaffold', 'install', 'setup',
// or 'npm' (npm is not installed at all).
function scaffolder({ fail = null } = {}) {
  const calls = [];
  const run = (command, args, options) => {
    const line = [command === process.execPath ? 'uxagent' : command, ...(command === process.execPath ? args.slice(1) : args)].join(' ');
    calls.push({ line, cwd: options.cwd });
    if (line === 'npm --version') return fail === 'npm' ? { status: null, error: new Error('ENOENT') } : { status: 0, stdout: '10.9.9\n' };
    if (line.startsWith('npm exec ')) {
      if (fail === 'scaffold') return { status: 1, stdout: '', stderr: 'npm error code ENOTFOUND\nnpm error network request to https://registry.npmjs.org/create-vite failed\n' };
      const name = args[args.indexOf('--') + 1];
      const template = args[args.indexOf('--template') + 1];
      for (const [rel, content] of Object.entries(SCAFFOLDS[template])) {
        write(path.join(options.cwd, name), rel, typeof content === 'string' ? content : `${JSON.stringify({ name, private: true, version: '0.0.0', type: 'module', ...content }, null, 2)}\n`);
      }
      return { status: 0, stdout: 'Done. Now run:\n  npm install\n', stderr: '' };
    }
    if (line.startsWith('npm install')) {
      if (fail === 'install') return { status: 1, stdout: '', stderr: 'npm error code ENOTFOUND\n' };
      write(options.cwd, 'node_modules/.package-lock.json', '{}');
      return { status: 0, stdout: 'added 28 packages\n', stderr: '' };
    }
    if (line.startsWith('uxagent setup')) {
      if (fail === 'setup') return { status: 1, stdout: 'uxagent setup: something is wrong\n', stderr: '' };
      return spawnSync(command, args, { ...options, env: gitEnv() });
    }
    if (command === 'git') return spawnSync(command, args, { ...options, env: gitEnv() });
    throw new Error(`unexpected command: ${line}`);
  };
  return { run, calls };
}

async function stackSetup(cwd, args = [], { typed = null, ...options } = {}) {
  const out = [];
  const err = [];
  const { run, calls } = scaffolder(options);
  const input = new PassThrough();
  const output = new PassThrough();
  output.on('data', (chunk) => out.push(String(chunk).replace(/\n$/, '')));
  if (typed) input.end(typed.map((line) => `${line}\n`).join(''));
  const code = await cli(args, { cwd, out: (line = '') => out.push(line), err: (line = '') => err.push(line), run, input, output, interactive: typed !== null });
  return { code, out: out.join('\n'), err: err.join('\n'), calls: calls.map((call) => call.line), cwds: calls.map((call) => call.cwd) };
}

// A prototype workspace, as `npx uxagent create-prototype` leaves it (without git).
async function workspace(files = {}) {
  const root = tempRepo(files);
  const result = await setup(root, ['--mode', 'prototype']);
  assert.equal(result.code, 0, result.out);
  return root;
}

const uxagent = (root, ...args) => {
  const result = spawnSync(process.execPath, [BIN, ...args], { cwd: root, encoding: 'utf8', env: gitEnv() });
  return { code: result.status, out: result.stdout, err: result.stderr };
};
const stack = (id) => STACKS.find((s) => s.id === id);

test('with no answers and no terminal it asks for a name and a stack, with the pros and cons, and changes nothing', async () => {
  const root = await workspace();
  const before = snapshot(root);
  const { code, out, calls } = await stackSetup(root);
  assert.equal(code, 3);
  assert.deepEqual(snapshot(root), before);
  assert.deepEqual(calls, ['npm --version'], 'nothing is scaffolded before the answers are in');
  assert.match(out, /^uxagent stack-setup: 2 answers are needed before it can go on\. Nothing was changed\.$/m);
  assert.match(out, /^Question: What should the prototype be called\? The name becomes its folder \(Code\/<name>\/\)\./m);
  assert.match(out, /^ {2}Answer with: --name <name>$/m);
  assert.match(out, /^Question: What should it be built with\? All three work with the design system as they are\. If you are not sure, take react\.$/m);
  // Two or three stacks, from the React, Vue, and plain families, each with a good and a less good.
  assert.deepEqual(STACKS.map((s) => s.id), ['react', 'vue', 'plain']);
  for (const s of STACKS) {
    assert.ok(out.includes(`  ${s.id}\n      Good: ${s.good}\n      Less good: ${s.lessGood}\n`), s.id);
  }
  assert.match(out, /^ {2}react {2}React \+ TypeScript, styled with CSS modules\. The default: the best fit for most prototypes\.$/m);
  assert.match(out, /^ {2}vue {4}Vue \+ TypeScript, styled with scoped style blocks\.$/m);
  assert.match(out, /^ {2}plain {2}Plain HTML, CSS, and TypeScript, styled with CSS, scoped with @scope\.$/m);
  assert.match(out, /^ {2}Answer with: --stack <react\|vue\|plain>$/m);
  assert.match(out, /^ {2}npx uxagent stack-setup --name <name> --stack <react\|vue\|plain>$/m);

  // One answer given: the other is still asked, and the rerun line keeps the first.
  const half = await stackSetup(root, ['--stack', 'vue']);
  assert.equal(half.code, 3);
  assert.match(half.out, /^ {2}npx uxagent stack-setup --stack vue --name <name>$/m);
  assert.deepEqual(snapshot(root), before);
});

test('it scaffolds the prototype in Code/<name>/ and records it as an app', async () => {
  const root = await workspace();
  const { code, out, err, calls, cwds } = await stackSetup(root, ['--name', 'shop', '--stack', 'react']);
  assert.equal(code, 0, out + err);
  assert.equal(err, '');

  // The scaffolding command: the stack's own tool, pinned, with no prompts, run beside
  // where the prototype goes and never in the workspace root.
  assert.deepEqual(calls, [
    'npm --version',
    `npm exec --yes create-vite@${SCAFFOLDER.version} -- shop --template react-ts --no-interactive`,
    'npm install --no-audit --no-fund',
    'uxagent setup --packages skip',
  ]);
  assert.match(SCAFFOLDER.version, /^\d+\.\d+\.\d+$/, 'an exact version');
  assert.match(path.relative(root, cwds[1]), /^Code\/\.new-\w+$/);
  assert.equal(cwds[2], path.join(root, 'Code/shop'));
  assert.equal(cwds[3], root);
  assert.deepEqual(fs.readdirSync(path.join(root, 'Code')).sort(), ['README.md', 'shop'], 'the temporary folder is gone');

  // The record: the config is where the stack and the commands are written.
  const config = loadConfig({ root });
  assert.deepEqual(config.raw.apps, [{
    name: 'shop',
    path: 'Code/shop',
    stack: { framework: 'react', language: 'typescript', styling: 'css modules' },
    commands: { dev: 'npm --prefix Code/shop run dev', build: 'npm --prefix Code/shop run build', lint: null, check: 'npm --prefix Code/shop run check', stories: null, 'stories-build': null, connect: null },
  }]);
  assert.deepEqual(config.raw.validate.globalStylesheets, ['Code/shop/src/index.css']);
  assert.deepEqual(config.raw.validate.ignore, ['**/node_modules/**', 'Code/shop/dist/**'], 'build output is generated: the validator skips it');
  assert.match(out, /^ {2}Told the design check about it, under `validate` in \.uxagent\/config\.json: Code\/shop\/src\/index\.css is its global stylesheet, and Code\/shop\/dist\/ is build output to skip$/m);
  assert.equal(readJson(root, 'Code/shop/package.json').scripts.check, 'tsc -b', 'the type check from its build script, as a command of its own');
  assert.equal(readJson(root, 'Code/shop/package.json').scripts.build, 'tsc -b && vite build');

  // The scaffolder's demo page is replaced with a blank starter page.
  for (const rel of ['src/App.css', 'src/assets', 'public/icons.svg']) assert.ok(!exists(root, `Code/shop/${rel}`), rel);
  for (const rel of ['src/main.tsx', 'index.html', 'public/favicon.svg', '.gitignore', 'vite.config.ts', 'node_modules/.package-lock.json']) assert.ok(exists(root, `Code/shop/${rel}`), rel);
  assert.match(read(root, 'Code/shop/src/App.tsx'), /import styles from '\.\/App\.module\.css'[\s\S]*<h1>shop<\/h1>/);
  assert.match(read(root, 'Code/shop/src/App.module.css'), /^\.page \{$/m);
  // The tokens are not built yet, and an import of a missing file would stop the build.
  const global = read(root, 'Code/shop/src/index.css');
  assert.match(global, /^\/\* @import '\.\.\/\.\.\/\.\.\/design-system\/tokens\/tokens\.css'; \*\/$/m);
  assert.doesNotMatch(global, /^@import/m);
  assert.doesNotMatch(global, /#aa3bff/);

  // Setup ran, so agents are told where the code is.
  const block = read(root, 'AGENTS.md');
  assert.match(block, /The code that uses the design system is under `Code\/shop\/`\./);
  assert.doesNotMatch(block, /There is no prototype yet/);
  assert.match(read(root, '.cursor/rules/ux-design-system.mdc'), /^globs: Code\/shop\/\*\*$/m);
  assert.equal(uxagent(root, 'setup', '--check').code, 0);

  // What it says: what it did, what is left, how to start it, and what comes next.
  assert.match(out, /^uxagent stack-setup: created the prototype `shop` in Code\/shop\/\. It is built with React \+ TypeScript, styled with CSS modules\.$/m);
  assert.match(out, new RegExp(`^ {2}Scaffolded Code/shop/ with create-vite ${SCAFFOLDER.version.replace(/\./g, '\\.')} \\(template react-ts\\)$`, 'm'));
  assert.match(out, /^ {2}Recorded it under `apps` in \.uxagent\/config\.json: its stack, and its dev, build, and check commands$/m);
  assert.match(out, /^ {2}Ran `npx uxagent setup`, so AGENTS\.md and the editor rules name Code\/shop\/$/m);
  assert.match(out, /^Design tokens: not loaded yet, because design-system\/tokens\/tokens\.css does not exist until `npx uxagent design-tokens` has run\.$/m);
  assert.match(out, /open Code\/shop\/src\/index\.css and remove the comment marks around its @import line/);
  assert.match(out, /^Start it, from this workspace's root:\n {2}npm --prefix Code\/shop run dev$/m);
  assert.match(out, /^Next: ask your agent to run \/uxagent-setup\./m);
  assert.doesNotMatch(out, /Done\. Now run/, 'the scaffolder\'s own instructions are not passed on');

  // The status scan: the app, its stack, and its commands; the stack questions are closed.
  const status = uxagent(root, 'setup', '--status').out;
  assert.match(status, /App `shop` \(Code\/shop\/\)\n {2}Stack: framework react, language typescript, styling css modules\n {2}Commands wired: dev, build, check; not wired: lint, stories, stories-build, connect; n\/a: none/);
  assert.doesNotMatch(status, /open {2}stub-(stack-\w+|cmd-dev|cmd-build|cmd-check) /);
  assert.match(status, /open {2}stub-cmd-lint {2}config apps\[shop\]\.commands\.lint/);
});

test('on a terminal: a name is typed, and Enter takes the default stack', async () => {
  const root = await workspace();
  const { code, out } = await stackSetup(root, [], { typed: ['My Shop', 'shop', ''] });
  assert.equal(code, 0, out);
  assert.match(out, /`My Shop` cannot be a prototype's name\./, 'a bad name is asked for again');
  assert.match(out, /Type a number or a name \(Enter for react\): /);
  assert.equal(DEFAULT_STACK, 'react');
  assert.deepEqual(loadConfig({ root }).apps.map((app) => [app.name, app.stack.framework]), [['shop', 'react']]);
});

test('every stack: its starter replaces the demo, and the reference validator passes it unchanged', async () => {
  const root = await workspace();
  linkPackages(root);
  for (const s of STACKS) {
    const { code, out, err } = await stackSetup(root, ['--name', s.id, '--stack', s.id]);
    assert.equal(code, 0, out + err);
    const dir = `Code/${s.id}`;
    for (const rel of s.remove) assert.ok(!exists(root, `${dir}/${rel}`), `${dir}/${rel}`);
    for (const rel of Object.keys(s.files(s.id, { tokens: 'x', ready: false }))) assert.ok(exists(root, `${dir}/${rel}`), `${dir}/${rel}`);
    assert.ok(exists(root, `${dir}/${s.globalStylesheet}`));
    const app = loadConfig({ root }).app(s.id);
    assert.deepEqual(app.stack, s.stack);
    assert.equal(app.commands.dev, `npm --prefix ${dir} run dev`);
    assert.equal(app.commands.check, `npm --prefix ${dir} run check`);
  }
  assert.deepEqual(loadConfig({ root }).validate.globalStylesheets, ['Code/react/src/index.css', 'Code/vue/src/style.css', 'Code/plain/src/style.css']);
  assert.deepEqual(STACKS.map((s) => readJson(root, `Code/${s.id}/package.json`).scripts.check), ['tsc -b', 'vue-tsc -b', 'tsc']);

  // The hard constraint: the stacks work with the validator as it ships. A new prototype
  // has no deviation and no scoping error, with each stack's own way of scoping styles.
  // After a build there is generated CSS in each prototype, which is not checked.
  for (const s of STACKS) write(root, `Code/${s.id}/dist/assets/index-C50UyQk6.css`, '._page_1he1z_2{max-width:40rem;margin:0 auto;color:#fff}\n');
  const all = uxagent(root, 'design-validator');
  assert.equal(all.code, 0, all.out + all.err);
  assert.match(all.out, /^design-validator: 0 deviations\.$/m);
  assert.doesNotMatch(all.out + all.err, /scoping error/);
  assert.match(read(root, 'Code/react/src/App.module.css'), /\.page \{/);
  assert.match(read(root, 'Code/vue/src/App.vue'), /<style scoped>/);
  assert.match(read(root, 'Code/plain/src/page.css'), /@scope \(\.page\) \{/);
  // And it still catches what it should in each of them.
  write(root, 'Code/react/src/App.module.css', '.page { color: #ff0000; }\n');
  write(root, 'Code/plain/src/page.css', '.page { margin: 0 auto; }\n');
  const dirty = uxagent(root, 'design-validator');
  assert.equal(dirty.code, 1);
  assert.match(dirty.out + dirty.err, /Code\/plain\/src\/page\.css:1 {2}unscoped-style/);
  assert.match(read(root, 'design-system/deviations-backlog.md'), /Code\/react\/src\/App\.module\.css[\s\S]*hardcoded-color/);
});

test('a second prototype is another app, and the tokens are loaded when they exist', async () => {
  const root = await workspace();
  await stackSetup(root, ['--name', 'shop', '--stack', 'react']);
  write(root, 'design-system/tokens/tokens.css', '/* GENERATED */\n:root { --ds-color-primary: #123456; }\n');
  const { code, out, err } = await stackSetup(root, ['--name', 'admin', '--stack', 'vue']);
  assert.equal(code, 0, out + err);

  const config = loadConfig({ root });
  assert.deepEqual(config.apps.map((app) => [app.name, app.path, app.stack.framework]), [['shop', 'Code/shop', 'react'], ['admin', 'Code/admin', 'vue']]);
  assert.deepEqual(config.raw.validate.globalStylesheets, ['Code/shop/src/index.css', 'Code/admin/src/style.css']);
  assert.deepEqual(config.raw.validate.ignore, ['**/node_modules/**', 'Code/shop/dist/**', 'Code/admin/dist/**']);
  assert.match(read(root, 'Code/admin/src/style.css'), /^@import '\.\.\/\.\.\/\.\.\/design-system\/tokens\/tokens\.css';$/m);
  assert.match(out, /^ {2}Loaded the design tokens \(design-system\/tokens\/tokens\.css\) in that stylesheet$/m);
  assert.doesNotMatch(out, /not loaded yet/);
  assert.match(out, /^Commands that work on one prototype now need to be told which: `--app admin`\.$/m);
  assert.match(read(root, 'AGENTS.md'), /under `Code\/shop\/` and `Code\/admin\/`\./);
  assert.match(read(root, '.cursor/rules/ux-design-system.mdc'), /^globs: Code\/shop\/\*\*, Code\/admin\/\*\*$/m);
  // The first prototype was not touched.
  assert.match(read(root, 'Code/shop/src/index.css'), /^\/\* @import /m);

  // The name question says what is already here, and a name cannot be used twice.
  const asked = await stackSetup(root, ['--stack', 'plain']);
  assert.match(asked.out, /^ {2}Already in this workspace: shop and admin\.$/m);
  const again = await stackSetup(root, ['--name', 'shop', '--stack', 'plain']);
  assert.equal(again.code, 2);
  assert.match(again.err, /This workspace already has a prototype called `shop`\. Choose another name\./);
});

test('zero, one, and two prototypes: the validator, the token script, the export, and the status scan all cope', async () => {
  const root = await workspace();
  linkPackages(root);
  for (const [zip, files] of Object.entries(sampleExports())) fs.writeFileSync(path.join(root, 'design-system/tokens', zip), makeZip(files));
  const run = (...args) => {
    const result = uxagent(root, ...args);
    return { ...result, all: result.out + result.err };
  };

  // None.
  const none = run('design-validator');
  assert.equal(none.code, 0, none.all);
  assert.match(none.all, /This workspace has no prototype yet, so there was no code to check\. Create one with `npx uxagent stack-setup`\./);
  const noneNamed = run('design-validator', '--app', 'shop');
  assert.equal(noneNamed.code, 2);
  assert.match(noneNamed.all, /No app is named `shop`\. This workspace has no prototype yet\. Create one with `npx uxagent stack-setup`\./);
  const built = run('design-tokens');
  assert.equal(built.code, 0, built.all);
  assert.match(built.all, /Alpha check passed/);
  assert.ok(exists(root, 'design-system/tokens/tokens.css'));
  // With no prototype yet, a prefix change still has the design-system and UX docs to cover.
  const renamed = run('design-tokens', 'rename-namespace', '--from', 'ds', '--to', 'acme', '--dry-run');
  assert.equal(renamed.code, 0, renamed.all);
  assert.match(renamed.all, /Would change \d+ names? from --ds- to --acme-/);
  assert.equal(run('design-export', 'design-md').code, 0);
  assert.match(run('setup', '--status').out, /^Apps: no prototype yet\./m);

  // One: commands that work on one app need no name.
  assert.equal((await stackSetup(root, ['--name', 'shop', '--stack', 'react'])).code, 0);
  write(root, 'Code/shop/src/Card.module.css', '.card { padding: 20px; }\n');
  write(root, 'Code/shop/src/theme.ts', "export const primary = 'var(--ds-color-primary)'\n");
  const one = run('design-validator');
  assert.equal(one.code, 0, one.all);
  assert.match(one.all, /^design-validator: 1 deviation\.$/m);
  assert.equal(run('design-validator', '--app', 'shop').code, 0);
  assert.equal(run('design-tokens').code, 0);
  assert.match(run('design-tokens', 'rename-namespace', '--from', 'ds', '--to', 'acme', '--dry-run').all, /Code\/shop\/src\/theme\.ts/);
  assert.equal(run('design-export', 'design-md').code, 0);
  assert.match(run('setup', '--status').out, /App `shop` \(Code\/shop\/\)/);

  // Two: the validator checks both, or the one named, and keeps the other's backlog entries.
  assert.equal((await stackSetup(root, ['--name', 'admin', '--stack', 'vue'])).code, 0);
  write(root, 'Code/admin/src/Row.vue', '<template><div class="row" /></template>\n<style scoped>\n.row { padding: 12px; }\n</style>\n');
  const two = run('design-validator');
  assert.equal(two.code, 0, two.all);
  assert.match(two.all, /^design-validator: 2 deviations\.$/m);
  const named = run('design-validator', '--app', 'admin');
  assert.match(named.all, /1 deviation in the app `admin`\./);
  const backlog = read(root, 'design-system/deviations-backlog.md');
  assert.match(backlog, /Code\/shop\/src\/Card\.module\.css/);
  assert.match(backlog, /Code\/admin\/src\/Row\.vue/);
  const missing = run('design-validator', '--app', 'nope');
  assert.equal(missing.code, 2);
  assert.match(missing.all, /No app is named `nope` in \.uxagent\/config\.json\. The apps are: shop, admin\./);
  assert.equal(run('design-tokens').code, 0);
  const both = run('design-tokens', 'rename-namespace', '--from', 'ds', '--to', 'acme', '--dry-run');
  assert.equal(both.code, 0, both.all);
  assert.equal(run('design-export', 'design-md').code, 0);
  const status = run('setup', '--status').out;
  assert.match(status, /App `shop` \(Code\/shop\/\)[\s\S]*App `admin` \(Code\/admin\/\)\n {2}Stack: framework vue, language typescript, styling vue style blocks/);
  assert.equal(run('setup', '--check').code, 0);
});

test('when the scaffolding tool fails, nothing is left in the workspace', async () => {
  const root = await workspace();
  const before = snapshot(root);
  const { code, out, err } = await stackSetup(root, ['--name', 'shop', '--stack', 'react'], { fail: 'scaffold' });
  assert.equal(code, 1);
  assert.deepEqual(snapshot(root), before);
  assert.deepEqual(fs.readdirSync(path.join(root, 'Code')), ['README.md']);
  assert.match(err, /^uxagent stack-setup: the prototype was not created\. Nothing was changed in this workspace\.$/m);
  assert.match(err, /The scaffolding tool did not finish: npm exec --yes create-vite@\S+ -- shop --template react-ts --no-interactive/);
  assert.match(err, /check the internet connection, then run this again/);
  assert.match(err, /^ {4}npm error network request to https:\/\/registry\.npmjs\.org\/create-vite failed$/m);
  assert.doesNotMatch(out, /created the prototype/);
});

test('when installing fails, the prototype is kept and recorded, and the one command left is given', async () => {
  const root = await workspace();
  const { code, out, err } = await stackSetup(root, ['--name', 'shop', '--stack', 'react'], { fail: 'install' });
  assert.equal(code, 1);
  assert.deepEqual(loadConfig({ root }).apps.map((app) => app.name), ['shop']);
  assert.ok(exists(root, 'Code/shop/src/App.tsx') && !exists(root, 'Code/shop/node_modules'));
  assert.match(out, /created the prototype `shop`/);
  assert.doesNotMatch(out, /Installed its packages|Start it/);
  assert.match(err, /the prototype is created and recorded, but its packages were not installed, so it will not start yet\.\n {2}Check the internet connection, then run: npm --prefix Code\/shop install/);
  assert.match(read(root, 'AGENTS.md'), /under `Code\/shop\/`/, 'setup still ran');

  const other = await workspace();
  const refresh = await stackSetup(other, ['--name', 'shop', '--stack', 'react'], { fail: 'setup' });
  assert.equal(refresh.code, 1);
  assert.match(refresh.err, /AGENTS\.md and the editor rules do not name Code\/shop\/ yet, because `npx uxagent setup` did not finish\.\n {2}Run it yourself: npx uxagent setup\n {2}What it printed:\n {4}uxagent setup: something is wrong/);
  assert.doesNotMatch(refresh.out, /Ran `npx uxagent setup`/);
  assert.match(refresh.out, /Start it/);
});

test('it runs only in a prototype workspace, with a name that is free', async () => {
  // Not a uxagent project.
  const nowhere = tempRepo();
  const none = await stackSetup(nowhere, ['--name', 'shop', '--stack', 'react']);
  assert.equal(none.code, 2);
  assert.match(none.err, /this folder is not a uxagent project, so there is no workspace to put a prototype in\.\n {2}To make a prototype workspace: `npx uxagent create-prototype <name>`/);
  assert.deepEqual(fs.readdirSync(nowhere), []);

  // Production mode: the code is already there.
  const production = tempRepo();
  await setup(production, ['--mode', 'production']);
  const before = snapshot(production);
  const prod = await stackSetup(production, ['--name', 'shop', '--stack', 'react']);
  assert.equal(prod.code, 2);
  assert.match(prod.err, /this project is set up in Production mode/);
  assert.match(prod.err, /\/uxagent-setup/);
  assert.deepEqual(snapshot(production), before);

  const root = await workspace({ 'notes.txt': '' });
  write(root, 'Code/taken/index.html', '');
  const state = snapshot(root);
  for (const [name, message] of [
    ['My Shop', /`My Shop` cannot be a prototype's name\. It becomes a folder and a package name, so use lowercase letters, digits, and dashes/],
    ['../x', /cannot be a prototype's name/],
    ['taken', /Code\/taken\/ already exists\. Choose another name, or move that folder away first\./],
  ]) {
    const result = await stackSetup(root, ['--name', name, '--stack', 'react']);
    assert.equal(result.code, 2, name);
    assert.match(result.err, message);
  }
  const badStack = await stackSetup(root, ['--name', 'shop', '--stack', 'svelte']);
  assert.equal(badStack.code, 2);
  assert.match(badStack.err, /`--stack` takes `react` or `vue` or `plain`, not `svelte`\./);
  assert.equal((await stackSetup(root, ['--bogus'])).code, 2);
  const noNpm = await stackSetup(root, ['--name', 'shop', '--stack', 'react'], { fail: 'npm' });
  assert.equal(noNpm.code, 2);
  assert.match(noNpm.err, /npm was not found\. It comes with Node\.js/);
  assert.deepEqual(snapshot(root), state);

  // From a folder inside the workspace it finds the workspace.
  const inside = await stackSetup(path.join(root, 'design-system'), ['--name', 'shop', '--stack', 'plain']);
  assert.equal(inside.code, 0, inside.out + inside.err);
  assert.ok(exists(root, 'Code/shop/src/page.css'));
});

test('if Code/ was thrown away, the next prototype brings it back', async () => {
  const root = await workspace();
  fs.rmSync(path.join(root, 'Code'), { recursive: true });
  const { code } = await stackSetup(root, ['--name', 'shop', '--stack', 'react']);
  assert.equal(code, 0);
  assert.deepEqual(fs.readdirSync(path.join(root, 'Code')), ['shop']);
});

test('as a command: it runs in the workspace, and lists itself in the help', async () => {
  const root = await workspace();
  linkPackages(root, ['uxagent']);
  const help = uxagent(root, 'stack-setup', '--help');
  assert.equal(help.code, 0, help.err);
  assert.equal(help.err, '');
  assert.match(help.out, /^Usage: npx uxagent stack-setup \[--name <name>\] \[--stack <react\|vue\|plain>\]/);
  assert.match(help.out, new RegExp(`scaffolds the code with create-vite ${SCAFFOLDER.version.replace(/\./g, '\\.')}`));
  assert.match(uxagent(root, '--help').out, /^ {2}stack-setup +Create a prototype in a prototype workspace/m);
  // With no terminal it asks, exits 3, and changes nothing. (npm --version is the one command it runs.)
  const before = snapshot(root);
  const asked = uxagent(root, 'stack-setup', '--stack', 'react');
  assert.equal(asked.code, 3, asked.out + asked.err);
  assert.match(asked.out, /^ {2}npx uxagent stack-setup --stack react --name <name>$/m);
  assert.deepEqual(snapshot(root), before);
});

test('--remove asks first, then deletes the prototype and takes it out of the config', async () => {
  const root = await workspace();
  await stackSetup(root, ['--name', 'shop', '--stack', 'react']);
  await stackSetup(root, ['--name', 'admin', '--stack', 'vue']);
  const before = snapshot(root);

  // No terminal and no --yes: the question, its flag, and nothing changed.
  const asked = await stackSetup(root, ['--remove', 'shop']);
  assert.equal(asked.code, 3);
  assert.match(asked.out, /Remove the prototype `shop`\?/);
  assert.match(asked.out, /It deletes Code\/shop\/ and everything in it, and takes the prototype out of \.uxagent\/config\.json\./);
  assert.match(asked.out, /This workspace is not in git, so the folder cannot be brought back\./);
  assert.match(asked.out, /Answer with: --yes/);
  assert.deepEqual(snapshot(root), before);

  // On a terminal, "n" changes nothing.
  const no = await stackSetup(root, ['--remove', 'shop'], { typed: ['n'] });
  assert.equal(no.code, 0);
  assert.match(no.out, /Nothing was removed\. The prototype `shop` is as it was\./);
  assert.deepEqual(snapshot(root), before);

  const { code, out, err, calls } = await stackSetup(root, ['--remove', 'shop', '--yes']);
  assert.equal(code, 0, out + err);
  assert.ok(!exists(root, 'Code/shop'));
  assert.ok(exists(root, 'Code/admin/package.json'), 'the other prototype is not touched');
  const config = loadConfig({ root });
  assert.deepEqual(config.apps.map((app) => app.name), ['admin']);
  assert.deepEqual(config.raw.validate.globalStylesheets, ['Code/admin/src/style.css']);
  assert.deepEqual(config.raw.validate.ignore, ['**/node_modules/**', 'Code/admin/dist/**']);
  assert.match(read(root, 'AGENTS.md'), /under `Code\/admin\/`\./);
  assert.doesNotMatch(read(root, 'AGENTS.md'), /Code\/shop/);
  assert.match(read(root, '.cursor/rules/ux-design-system.mdc'), /^globs: Code\/admin\/\*\*$/m);
  assert.match(out, /^uxagent stack-setup: removed the prototype `shop`\.$/m);
  assert.match(out, /^ {2}Deleted Code\/shop\/$/m);
  assert.match(out, /^Still in this workspace: admin\.$/m);
  assert.match(out, /git commit -m "Remove the prototype shop"/);
  assert.ok(!calls.some((line) => line.startsWith('npm')), 'removing needs no npm');

  // The last one: the workspace is back to having no prototype, and setup copes.
  const last = await stackSetup(root, ['--remove', 'admin', '--yes']);
  assert.equal(last.code, 0, last.out + last.err);
  assert.deepEqual(loadConfig({ root }).apps, []);
  assert.match(last.out, /This workspace has no prototype now\. `npx uxagent stack-setup` creates one\./);
  assert.equal(uxagent(root, 'setup', '--check').code, 0);
});

test('--remove says what git can and cannot bring back, and refuses what it did not create', async () => {
  const root = await workspace();
  await stackSetup(root, ['--name', 'shop', '--stack', 'plain']);
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'workspace');
  assert.match((await stackSetup(root, ['--remove', 'shop'])).out, /Everything in it is committed, so git can bring it back\./);
  write(root, 'Code/shop/src/new.ts', 'export {};\n');
  assert.match((await stackSetup(root, ['--remove', 'shop'])).out, /It has 1 file with changes that are not committed\. Those cannot be brought back; what was committed can, with git\./);

  const unknown = await stackSetup(root, ['--remove', 'nope', '--yes']);
  assert.equal(unknown.code, 2);
  assert.match(unknown.err, /this workspace has no prototype called `nope`\.\n {2}Its prototypes: shop\./);
  const mixed = await stackSetup(root, ['--remove', 'shop', '--name', 'other']);
  assert.equal(mixed.code, 2);
  assert.match(mixed.err, /--remove takes the name of the prototype to remove/);

  // An app recorded somewhere else is not this command's to delete.
  setConfig(root, (config) => { config.apps.push({ name: 'site', path: 'web' }); });
  write(root, 'web/index.html', '<p>Ours</p>\n');
  const elsewhere = await stackSetup(root, ['--remove', 'site', '--yes']);
  assert.equal(elsewhere.code, 2);
  assert.match(elsewhere.err, /the app `site` is at web\/, not Code\/site\/, so this command did not create it and will not delete it\./);
  assert.ok(exists(root, 'web/index.html'));

  // A folder someone already deleted: the record still goes.
  fs.rmSync(path.join(root, 'Code/shop'), { recursive: true });
  const gone = await stackSetup(root, ['--remove', 'shop', '--yes']);
  assert.equal(gone.code, 0, gone.out + gone.err);
  assert.doesNotMatch(gone.out, /Deleted Code\/shop/);
  assert.deepEqual(loadConfig({ root }).apps.map((app) => app.name), ['site']);
});

// A workspace started from the shadcn starter, as `create-prototype --starter shadcn`
// leaves it. This uses the package's own starter.
async function starterWorkspace(stackChoice) {
  const root = tempRepo();
  const result = await setup(root, ['--mode', 'prototype', '--starter', 'shadcn', '--starter-stack', stackChoice]);
  assert.equal(result.code, 0, result.out);
  return root;
}
const shadcnStack = JSON.parse(fs.readFileSync(new URL('../../starters/shadcn/stacks/react/stack.json', import.meta.url), 'utf8'));

test('in a workspace started from a starter with its default stack, a React prototype gets Tailwind and the components', async () => {
  const root = await starterWorkspace('default');
  const { code, out, err } = await stackSetup(root, ['--name', 'shop', '--stack', 'react']);
  assert.equal(code, 0, out + err);
  const app = 'Code/shop';
  for (const name of shadcnStack.components) assert.ok(exists(root, `${app}/src/components/ui/${name}.tsx`), name);
  assert.ok(exists(root, `${app}/src/lib/utils.ts`));
  assert.ok(exists(root, `${app}/src/hooks/use-mobile.ts`));
  assert.equal(readJson(root, `${app}/components.json`).tailwind.css, 'src/index.css');
  assert.deepEqual(readJson(root, `${app}/tsconfig.json`).compilerOptions.paths, { '@/*': ['./src/*'] });
  assert.match(read(root, `${app}/vite.config.ts`), /plugins: \[react\(\), tailwindcss\(\)\],\n {2}resolve: \{ alias: \{ '@': path\.resolve\(import\.meta\.dirname, '\.\/src'\) \} \},/);
  const pkg = readJson(root, `${app}/package.json`);
  for (const [name, version] of Object.entries(shadcnStack.dependencies)) assert.equal(pkg.dependencies[name], version, name);
  assert.equal(pkg.dependencies.react, '^19.3.1', 'the scaffold\'s own are kept');

  // The global stylesheet: Tailwind, the fonts, and the theme, which setup built from the
  // starter's tokens when it applied the starter.
  assert.match(read(root, 'design-system/tokens/theme.css'), /Generated by `npx uxagent design-tokens`/);
  const css = read(root, `${app}/src/index.css`);
  assert.match(css, /^@import "tailwindcss";$/m);
  assert.match(css, /^@import "\.\.\/\.\.\/\.\.\/design-system\/supplemental\/shadcn\.css";$/m);
  assert.match(css, /^@import "@fontsource\/geist\/400\.css";$/m);
  assert.match(css, /^@import "\.\.\/\.\.\/\.\.\/design-system\/tokens\/theme\.css";$[\s\S]*^@custom-variant dark/m, 'the theme is loaded');
  assert.match(css, /^@layer base \{$/m);
  assert.doesNotMatch(css, /\{\{|if:theme|endif/);
  assert.equal(loadConfig({ root }).app('shop').stack.styling, 'tailwind');
  assert.match(out, /Copied the shadcn\/ui starter's \d+ components into src\/components\/ui\//);
  assert.match(out, /styled with Tailwind\./);
});

test('in such a workspace every other stack gets Tailwind but no components, and with the theme built it is loaded', async () => {
  const root = await starterWorkspace('default');
  write(root, 'design-system/tokens/theme.css', '/* built */\n');
  const { code, out } = await stackSetup(root, ['--name', 'board', '--stack', 'vue']);
  assert.equal(code, 0, out);
  const app = 'Code/board';
  assert.ok(!exists(root, `${app}/src/components/ui`));
  assert.ok(!exists(root, `${app}/components.json`));
  assert.deepEqual(Object.keys(readJson(root, `${app}/package.json`).dependencies).sort(), ['vue', ...shadcnStack.styling].sort());
  assert.match(read(root, `${app}/vite.config.ts`), /plugins: \[vue\(\), tailwindcss\(\)\]/);
  const css = read(root, `${app}/src/style.css`);
  assert.match(css, /^@import "\.\.\/\.\.\/\.\.\/design-system\/tokens\/theme\.css";$[\s\S]*^@custom-variant dark/m);
  assert.match(css, /^@layer base \{$/m);
});

test('a workspace with the starter\'s `none` stack, or no starter, gets prototypes as before', async () => {
  const root = await starterWorkspace('none');
  const { code, out } = await stackSetup(root, ['--name', 'shop', '--stack', 'react']);
  assert.equal(code, 0, out);
  assert.ok(!exists(root, 'Code/shop/src/components/ui'));
  assert.doesNotMatch(read(root, 'Code/shop/src/index.css'), /tailwindcss/);
  assert.equal(loadConfig({ root }).app('shop').stack.styling, 'css modules');
});

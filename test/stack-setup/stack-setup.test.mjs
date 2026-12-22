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
import { cli, commandLine } from '../../scripts/uxagent-stack-setup/index.mjs';
import { DEFAULT_STACK, SCAFFOLDER, STACKS } from '../../scripts/uxagent-stack-setup/stacks.mjs';
import { loadConfig } from '../../src/config/load.mjs';
import { readRegistry } from '../../src/registry/registry.mjs';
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
    // With a shell (npm on Windows) the command is one line and there are no arguments.
    if (options.shell) [command, ...args] = [...command.split(' '), ...args];
    const line = [command === process.execPath ? 'uxagent' : command, ...(command === process.execPath ? args.slice(1) : args)].join(' ');
    calls.push({ line, cwd: options.cwd, shell: Boolean(options.shell) });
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

async function stackSetup(cwd, args = [], { typed = null, platform, ...options } = {}) {
  const out = [];
  const err = [];
  const { run, calls } = scaffolder(options);
  const input = new PassThrough();
  const output = new PassThrough();
  output.on('data', (chunk) => out.push(String(chunk).replace(/\n$/, '')));
  if (typed) input.end(typed.map((line) => `${line}\n`).join(''));
  const code = await cli(args, { cwd, out: (line = '') => out.push(line), err: (line = '') => err.push(line), run, input, output, interactive: typed !== null, platform });
  return { code, out: out.join('\n'), err: err.join('\n'), calls: calls.map((call) => call.line), cwds: calls.map((call) => call.cwd), shells: calls.filter((call) => call.shell).map((call) => call.line) };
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

test('--remove counts the files of a prototype that was never committed, and says none of it is', async () => {
  const root = await workspace();
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'workspace');
  await stackSetup(root, ['--name', 'shop', '--stack', 'plain']);
  const files = git(root, 'ls-files', '--others', '--exclude-standard', '--', 'Code/shop').out.split('\n').length;
  assert.ok(files > 5, 'the prototype is several files');
  const asked = await stackSetup(root, ['--remove', 'shop']);
  assert.doesNotMatch(asked.out, /It has 1 file with changes/);
  assert.match(asked.out, new RegExp(`None of it is committed \\(${files} files\\), so it cannot be brought back\\.`));
  assert.doesNotMatch(asked.out, /what was committed can/);

  // Committed, then two new files in a new folder and one changed file: three files, not two lines.
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'shop');
  write(root, 'Code/shop/src/parts/a.ts', 'export {};\n');
  write(root, 'Code/shop/src/parts/b.ts', 'export {};\n');
  write(root, 'Code/shop/src/main.ts', '// changed\n');
  assert.match((await stackSetup(root, ['--remove', 'shop'])).out, /It has 3 files with changes that are not committed\. Those cannot be brought back; what was committed can, with git\./);
});

test('on Windows npm is started through a shell, as one quoted command line', async () => {
  // npm there is npm.cmd, a batch file, which cannot be started without a shell.
  assert.deepEqual(commandLine('npm', ['--version'], 'win32'), ['npm --version', [], { shell: true }]);
  assert.deepEqual(commandLine('npm', ['install', '--prefix', 'C:\\My Work\\shop', '--tag=a"b', 'x&y'], 'win32'), ['npm install --prefix "C:\\My Work\\shop" "--tag=a""b" "x&y"', [], { shell: true }]);
  assert.deepEqual(commandLine('npx', ['create-vite@9.4.0', '--', 'shop'], 'win32'), ['npx create-vite@9.4.0 -- shop', [], { shell: true }]);
  // Programs that are real executables are started as they are, there and everywhere else.
  assert.deepEqual(commandLine('git', ['status', '--', 'Code/my shop'], 'win32'), ['git', ['status', '--', 'Code/my shop'], {}]);
  assert.deepEqual(commandLine(process.execPath, ['bin/uxagent.mjs', 'setup'], 'win32'), [process.execPath, ['bin/uxagent.mjs', 'setup'], {}]);
  for (const platform of ['linux', 'darwin']) assert.deepEqual(commandLine('npm', ['install', 'a b'], platform), ['npm', ['install', 'a b'], {}]);

  const root = await workspace();
  const { code, out, err, calls, shells } = await stackSetup(root, ['--name', 'shop', '--stack', 'react'], { platform: 'win32' });
  assert.equal(code, 0, out + err);
  assert.deepEqual(shells, calls.filter((line) => line.startsWith('npm ')), 'every npm command, and only those');
  assert.deepEqual(shells, ['npm --version', `npm exec --yes create-vite@${SCAFFOLDER.version} -- shop --template react-ts --no-interactive`, 'npm install --no-audit --no-fund']);
  assert.ok(exists(root, 'Code/shop/src/App.tsx'));
  // Elsewhere nothing goes through a shell.
  assert.deepEqual((await stackSetup(root, ['--name', 'admin', '--stack', 'vue'], { platform: 'linux' })).shells, []);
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

// Stands in for `npm install` in a starter prototype, for the validator's Tailwind checks:
// this repo's Tailwind, and the fonts the stylesheet imports as empty files.
function installTailwind(root, app) {
  for (const name of ['tailwindcss', '@tailwindcss/node', 'tw-animate-css']) {
    const to = path.join(root, app, 'node_modules', name);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.symlinkSync(new URL(`../../node_modules/${name}`, import.meta.url), to, 'dir');
  }
  for (const [font, weights] of [['geist', [400, 500, 600, 700]], ['geist-mono', [400, 500]]]) {
    write(root, `${app}/node_modules/@fontsource/${font}/package.json`, JSON.stringify({ name: `@fontsource/${font}`, version: '5.3.1' }));
    for (const weight of weights) write(root, `${app}/node_modules/@fontsource/${font}/${weight}.css`, '');
  }
}

test('in a starter workspace, every stack: the starter page is written in Tailwind classes, and the reference validator passes it unchanged', async () => {
  const root = await starterWorkspace('default');
  linkPackages(root);
  assert.equal(loadConfig({ root }).tokens.engine, 'tailwind', 'the class checks are on');
  for (const s of STACKS) {
    const { code, out, err } = await stackSetup(root, ['--name', s.id, '--stack', s.id]);
    assert.equal(code, 0, out + err);
    installTailwind(root, `Code/${s.id}`);
    assert.match(out, /blank starter page\. The demo is styled without the design system, so it fails the design check; the starter passes it$/m);
  }
  const all = uxagent(root, 'design-validator');
  assert.equal(all.code, 0, all.out + all.err);
  assert.doesNotMatch(all.out + all.err, /scoping error|could not|not installed/);
  // The starter's own components have findings of their own (test/design-validator/shadcn-starter.test.mjs);
  // nothing stack-setup wrote for the page has one.
  const backlog = read(root, 'design-system/deviations-backlog.md');
  assert.match(backlog, /Code\/react\/src\/components\/ui\//, 'the class checks ran');
  const pages = { react: ['src/App.tsx', 'src/main.tsx', 'src/index.css'], vue: ['src/App.vue', 'src/main.ts', 'src/style.css'], plain: ['src/main.ts', 'src/style.css'] };
  for (const s of STACKS) {
    for (const rel of pages[s.id]) {
      assert.ok(exists(root, `Code/${s.id}/${rel}`), `Code/${s.id}/${rel}`);
      assert.ok(!backlog.includes(`Code/${s.id}/${rel}`), `Code/${s.id}/${rel} has a deviation:\n${backlog.split('\n').filter((line) => line.includes(`Code/${s.id}/src/`) && !line.includes('/components/ui/')).join('\n')}`);
    }
  }
  assert.doesNotMatch(backlog, /^.*Code\/(vue|plain)\/.*$/m, 'a prototype with no components has no deviation at all');
  // The page's styles are its classes: no custom class, and no stylesheet of its own.
  for (const rel of ['Code/react/src/App.tsx', 'Code/vue/src/App.vue', 'Code/plain/src/main.ts']) {
    assert.match(read(root, rel), /<main class(Name)?="[a-z0-9: -]+">\n\s+<h1 class(Name)?="[a-z0-9: -]+">/, rel);
    assert.doesNotMatch(read(root, rel), /class(Name)?="page"|styles\.|<style|page\.css/, rel);
  }
  for (const rel of ['Code/react/src/App.module.css', 'Code/plain/src/page.css']) assert.ok(!exists(root, rel), rel);
});

const REGISTRY = 'design-system/guidelines/components.md';
const codeOf = (root) => Object.fromEntries(readRegistry(path.join(root, REGISTRY)).rows.map((row) => [row.name, row.code]));
const ui = (app, name) => `Code/${app}/src/components/ui/${name}.tsx`;

test('a React prototype\'s copies of the starter\'s components are recorded in the registry, and --remove takes them out', async () => {
  const root = await starterWorkspace('default');
  const seeded = read(root, REGISTRY);
  assert.match(seeded, /^\| Button \| \| \| \| \| \|$/m, 'in Prototype mode setup seeds the rows with no code');
  const total = shadcnStack.components.length;

  const first = await stackSetup(root, ['--name', 'shop', '--stack', 'react']);
  assert.equal(first.code, 0, first.out + first.err);
  let code = codeOf(root);
  assert.equal(Object.keys(code).length, total);
  assert.deepEqual(code.Button, [ui('shop', 'button')]);
  assert.deepEqual(code.AlertDialog, [ui('shop', 'alert-dialog')]);
  for (const paths of Object.values(code)) assert.ok(paths.length === 1 && exists(root, paths[0]), paths.join());
  assert.match(read(root, REGISTRY), /^\| Button \| \| `Code\/shop\/src\/components\/ui\/button\.tsx` \| \| \| \|$/m);
  assert.match(first.out, new RegExp(`^ {2}Recorded ${total} component files in the Code column of design-system/guidelines/components\\.md, so the catalog and Code Connect find them$`, 'm'));
  assert.doesNotMatch(first.out, /Left \d+ row/);
  // Only the Code cells changed.
  const strip = (text) => text.replace(/`Code\/shop\/src\/components\/ui\/[a-z-]+\.tsx` /g, '');
  assert.equal(strip(read(root, REGISTRY)), seeded);
  assert.equal(uxagent(root, 'setup', '--check').code, 0);

  // So the scripts that read the registry find the components.
  const catalog = uxagent(root, 'design-catalog');
  assert.match(catalog.out, new RegExp(`^Registered, no story yet \\(${total}\\):\\n {2}Accordion {2}Code/shop/src/components/ui/accordion\\.tsx$`, 'm'));
  assert.doesNotMatch(catalog.out, /In the registry with no code path|code path does not exist/);
  assert.equal(uxagent(root, 'design-catalog', '--check').code, 1);
  const connect = uxagent(root, 'figma-connect');
  assert.match(connect.out, new RegExp(`^No Figma node link in the registry \\(${total}\\):`, 'm'));
  assert.doesNotMatch(connect.out, /No code path in the registry/);

  // What the project changed since: a row pointed at its own component, a row written
  // twice, and a row renamed in a way that still names the component.
  write(root, REGISTRY, read(root, REGISTRY)
    .replace(/^\| Badge \|.*$/m, '| Badge | | `Code/shop/src/widgets/Badge.tsx` | | | ours |')
    .replace(/^\| Card \|.*$/m, (row) => `${row}\n| card | | | | | a second one |`)
    .replace(/^\| AlertDialog \| \|/m, '| Alert dialog | |')
    .replace(/^\| Tooltip \| \| `([^`]+)` \|/m, '| Tooltip | | [tooltip]($1) |'));

  const second = await stackSetup(root, ['--name', 'admin', '--stack', 'react']);
  assert.equal(second.code, 0, second.out + second.err);
  code = codeOf(root);
  assert.deepEqual(code.Button, [ui('shop', 'button'), ui('admin', 'button')], 'a cell holds a path per prototype');
  assert.match(read(root, REGISTRY), /^\| Button \| \| `Code\/shop\/src\/components\/ui\/button\.tsx`, `Code\/admin\/src\/components\/ui\/button\.tsx` \| \| \| \|$/m);
  assert.deepEqual(code['Alert dialog'], [ui('shop', 'alert-dialog'), ui('admin', 'alert-dialog')]);
  assert.deepEqual(code.Tooltip, [ui('shop', 'tooltip'), ui('admin', 'tooltip')]);
  assert.deepEqual(code.Badge, ['Code/shop/src/widgets/Badge.tsx'], 'a row the project pointed elsewhere is left');
  assert.deepEqual([code.Card, code.card], [[ui('shop', 'card')], []], 'two rows for one component: neither is changed');
  assert.match(second.out, new RegExp(`^ {2}Recorded ${total - 2} component files in the Code column of design-system/guidelines/components\\.md, so the catalog and Code Connect find them$`, 'm'));
  assert.match(second.out, /^ {2}Left 3 rows of design-system\/guidelines\/components\.md as they are, because they were changed in this workspace and it is not certain they are the starter's: Badge, Card, and card\. Add the new file to the Code column of the ones it belongs in$/m);

  // Running into the same rows again changes nothing more (a Vue prototype has no components).
  const before = read(root, REGISTRY);
  const vue = await stackSetup(root, ['--name', 'board', '--stack', 'vue']);
  assert.equal(vue.code, 0, vue.out + vue.err);
  assert.equal(read(root, REGISTRY), before);
  assert.doesNotMatch(vue.out, /Code column/);

  // --remove says so first, then takes out that prototype's paths and no others.
  const asked = await stackSetup(root, ['--remove', 'shop']);
  assert.equal(asked.code, 3);
  assert.match(asked.out, new RegExp(`It also takes the prototype's ${total - 2} component files out of the Code column of design-system/guidelines/components\\.md\\.`));
  assert.equal(read(root, REGISTRY), before);
  const removed = await stackSetup(root, ['--remove', 'shop', '--yes']);
  assert.equal(removed.code, 0, removed.out + removed.err);
  code = codeOf(root);
  assert.deepEqual(code.Button, [ui('admin', 'button')]);
  assert.deepEqual(code['Alert dialog'], [ui('admin', 'alert-dialog')]);
  assert.deepEqual(code.Card, [], 'the only path it had');
  assert.match(read(root, REGISTRY), /^\| Card \| \| \| \| \| \|$/m);
  assert.deepEqual(code.Badge, ['Code/shop/src/widgets/Badge.tsx'], 'a path stack-setup did not write is not its to take out');
  assert.match(read(root, REGISTRY), /^\| Tooltip \| \| \[tooltip\]\(Code\/shop\/src\/components\/ui\/tooltip\.tsx\), `Code\/admin\/src\/components\/ui\/tooltip\.tsx` \|/m, 'a cell that is not a plain list of paths is left');
  assert.match(removed.out, new RegExp(`^ {2}Took its ${total - 2} component files out of the Code column of design-system/guidelines/components\\.md$`, 'm'));
  assert.match(removed.out, /^ {2}Left 1 row of design-system\/guidelines\/components\.md naming its files, because its Code cell is not a plain list of paths: Tooltip\. Take the path out by hand$/m);
  assert.ok(!read(root, REGISTRY).includes('Code/shop/src/components/ui/button.tsx'));
});

test('a registry that is missing, or has no rows for the starter\'s components, is not an error', async () => {
  const root = await starterWorkspace('default');
  fs.rmSync(path.join(root, REGISTRY));
  const gone = await stackSetup(root, ['--name', 'shop', '--stack', 'react']);
  assert.equal(gone.code, 0, gone.out + gone.err);
  assert.ok(!exists(root, REGISTRY), 'it is not created');
  assert.doesNotMatch(gone.out + gone.err, /Code column/);

  const mine = '# Components\n\n| Component | Figma | Code | Story | Code Connect | Notes |\n| --- | --- | --- | --- | --- | --- |\n| Hero | | `Code/shop/src/Hero.tsx` | | | |\n';
  write(root, REGISTRY, mine);
  const other = await stackSetup(root, ['--name', 'admin', '--stack', 'react']);
  assert.equal(other.code, 0, other.out + other.err);
  assert.equal(read(root, REGISTRY), mine);
  assert.doesNotMatch(other.out + other.err, /Code column/);
  const removed = await stackSetup(root, ['--remove', 'shop', '--yes']);
  assert.equal(removed.code, 0, removed.out + removed.err);
  assert.equal(read(root, REGISTRY), mine);
});

test('a workspace with the starter\'s `none` stack, or no starter, gets prototypes as before', async () => {
  const root = await starterWorkspace('none');
  const { code, out } = await stackSetup(root, ['--name', 'shop', '--stack', 'react']);
  assert.equal(code, 0, out);
  assert.ok(!exists(root, 'Code/shop/src/components/ui'));
  assert.doesNotMatch(read(root, 'Code/shop/src/index.css'), /tailwindcss/);
  assert.equal(loadConfig({ root }).app('shop').stack.styling, 'css modules');
});

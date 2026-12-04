// `npx uxagent setup --status` reads the checklist the way the checklist is written, the
// checklist agrees with the seeded templates, and a setup run keeps the status file's rows
// in step with it. Projects are built in temp folders.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { initialApp, initialConfig } from '../../src/config/defaults.mjs';
import { resolveConfig } from '../../src/config/load.mjs';
import { prototypeSeeds } from '../../src/setup/desired.mjs';
import { KNOWN_MODULES, parseChecklist } from '../../src/setup/status.mjs';
import { passages } from '../docs/lib.mjs';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const BIN = path.join(PKG, 'bin/uxagent.mjs');
const { items, stubs } = parseChecklist();
const temps = [];

after(() => temps.forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

// What only a prototype workspace is seeded with, by project path.
const PROTOTYPE_SEEDS = prototypeSeeds({ prototypes: 'Code' });

// A project with the seeded folders copied in and a config written from initialConfig().
// `commands` and `stack` fill in the first app; `apps` replaces the list.
function makeProject({ mode = 'prototype', paths = {}, modules, figma, commands, stack, apps, tokens } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-setup-'));
  temps.push(root);
  const config = initialConfig({ mode, paths });
  if (modules) config.modules = modules;
  if (figma !== undefined) config.figma = figma;
  if (apps) config.apps = apps;
  if (commands) Object.assign(config.apps[0].commands, commands);
  if (stack) Object.assign(config.apps[0].stack, stack);
  if (tokens) config.tokens = tokens;
  fs.mkdirSync(path.join(root, '.uxagent'), { recursive: true });
  fs.writeFileSync(path.join(root, '.uxagent/config.json'), JSON.stringify(config, null, 2));
  // uxagent itself, as after `npm install -D uxagent`. Without it setup stops.
  fs.mkdirSync(path.join(root, 'node_modules'));
  fs.symlinkSync(PKG, path.join(root, 'node_modules/uxagent'), 'dir');
  fs.cpSync(path.join(PKG, 'templates/ux'), path.join(root, config.paths.ux), { recursive: true });
  fs.cpSync(path.join(PKG, 'templates/design-system'), path.join(root, config.paths.designSystem), { recursive: true });
  fs.mkdirSync(path.join(root, '.github/workflows'), { recursive: true });
  fs.copyFileSync(path.join(PKG, 'templates/github/workflows/ci.yml'), path.join(root, '.github/workflows/ci.yml'));
  if (mode === 'prototype') {
    for (const [rel, source] of PROTOTYPE_SEEDS) {
      fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
      fs.copyFileSync(source, path.join(root, rel));
    }
  }
  return root;
}

const run = (root, ...args) => {
  const result = spawnSync('node', [BIN, 'setup', ...args], { cwd: root, encoding: 'utf8' });
  return { code: result.status, out: result.stdout, err: result.stderr };
};
// The report, which changes nothing; and a setup run, which adds the status rows. A temp
// project has no packages installed, so that question is answered up front.
const scan = (root) => run(root, '--status');
const update = (root) => run(root, '--packages', 'skip');

const statusRows = (root) => {
  const rows = new Map();
  for (const line of fs.readFileSync(path.join(root, '.uxagent/setup-status.md'), 'utf8').split('\n')) {
    const m = /^\| `([a-z0-9-]+)` \| ([^|]*) \|([^|]*)\|([^|]*)\|/.exec(line);
    if (m) rows.set(m[1], { status: m[2].trim(), notes: m[4].trim() });
  }
  return rows;
};

// Where a checklist stub's file lives in templates/.
const templateFile = (where) => {
  if (where.startsWith('.github/')) return path.join(PKG, 'templates/github', where.slice('.github/'.length));
  if (PROTOTYPE_SEEDS.has(where)) return PROTOTYPE_SEEDS.get(where);
  return path.join(PKG, 'templates', where);
};

describe('the checklist', () => {
  test('parses into items and stubs', () => {
    assert.ok(items.length > 30, `only ${items.length} items`);
    assert.ok(stubs.length > 30, `only ${stubs.length} stubs`);
  });

  test('every item has a known module, and the module is one the config knows', () => {
    for (const item of items) assert.ok(KNOWN_MODULES.includes(item.module), `${item.id}: ${item.module}`);
    assert.deepEqual(new Set(KNOWN_MODULES), new Set(['core', 'tokens', 'validator', 'figma', 'catalog', 'export', 'workflow', 'lint', 'ci']));
  });

  test('every need names a known item', () => {
    const ids = new Set(items.map((item) => item.id));
    for (const item of items) for (const need of item.needs) assert.ok(ids.has(need), `${item.id} needs unknown ${need}`);
  });

  test('every stub points at a known item', () => {
    const ids = new Set(items.map((item) => item.id));
    for (const stub of stubs) assert.ok(ids.has(stub.item), `${stub.id} -> ${stub.item}`);
  });

  test('config stubs name a key that setup writes as null', () => {
    const config = initialConfig();
    const configStubs = stubs.filter((s) => s.kind === 'config');
    for (const stub of configStubs) {
      const perApp = stub.where.startsWith('apps[].');
      const from = perApp ? config.apps[0] : config;
      const value = stub.where.replace(/^apps\[\]\./, '').split('.').reduce((v, key) => v?.[key], from);
      assert.equal(value, null, `${stub.id}: ${stub.where}`);
    }
    // Every question setup leaves open in an app has a stub, and the gone roles have none.
    const perApp = configStubs.map((s) => s.where).filter((where) => where.startsWith('apps[].')).sort();
    const app = initialApp();
    assert.deepEqual(perApp, [
      ...Object.keys(app.commands).map((role) => `apps[].commands.${role}`),
      ...Object.keys(app.stack).map((fact) => `apps[].stack.${fact}`),
    ].sort());
    assert.ok(!stubs.some((s) => /commands\.(tokens|validate)$/.test(s.where)));
  });

  test('ids that projects may have recorded are still there', () => {
    const itemIds = items.map((item) => item.id);
    for (const id of ['stack-choice', 'stack-commands', 'tokens-namespace', 'tokens-pipeline', 'ds-validator', 'repo-suggestions', 'lint-role', 'stack-ci']) {
      assert.ok(itemIds.includes(id), id);
    }
    const byId = new Map(stubs.map((s) => [s.id, s]));
    assert.deepEqual(byId.get('stub-namespace-map'), { id: 'stub-namespace-map', kind: 'config', where: 'tokens.namespace', marker: 'null', item: 'tokens-namespace' });
    assert.equal(byId.get('stub-cmd-dev').where, 'apps[].commands.dev');
  });

  test('modules: git items are workflow, lint items are lint, the CI item is ci, editor setup is core', () => {
    const module = Object.fromEntries(items.map((item) => [item.id, item.module]));
    assert.equal(module['project-github'], 'workflow');
    assert.equal(module['stack-gitignore'], 'workflow');
    assert.equal(module['stack-ci'], 'ci');
    assert.equal(module['stack-editor'], 'core');
    for (const id of ['lint-stylelint', 'lint-prettier', 'lint-eslint', 'lint-role']) assert.equal(module[id], 'lint', id);
  });

  test('uses no pre-package paths or words', () => {
    const text = fs.readFileSync(path.join(PKG, 'agents/skills/uxagent-setup/checklist.md'), 'utf8');
    for (const old of ['Docs/', 'Agents/', 'template-only', 'new-prototype', 'prototyping-kit']) {
      assert.ok(!text.includes(old), `checklist still mentions ${old}`);
    }
  });

  // The checklist is for every project, so it must not take the project to be a prototype
  // or its code to be in `Code/`, as the template this package replaced did. Both are true
  // in Prototype mode only: a paragraph, list item, or table row that names either must say
  // it is about that mode. The one exception is a stub row quoting a marker from a file
  // only a prototype workspace has.
  test('names prototypes and Code/ only where it says it is about Prototype mode', () => {
    const text = fs.readFileSync(path.join(PKG, 'agents/skills/uxagent-setup/checklist.md'), 'utf8');
    const units = passages(text).map((passage) => passage.text);
    const prototypeStub = (unit) => stubs.some((stub) => unit.startsWith(`| \`${stub.id}\` |`) && PROTOTYPE_SEEDS.has(stub.where));
    const loose = units.filter((unit) => /\bCode\/|\bprototypes?\b/i.test(unit) && !/Prototype mode|mode: "prototype"/.test(unit) && !prototypeStub(unit));
    assert.deepEqual(loose, []);
    // And the rule has something to hold: the mode is described, and its stubs are listed.
    assert.ok(units.some((unit) => /Prototype mode/.test(unit) && /`Code\/`/.test(unit)));
    assert.deepEqual(stubs.filter((stub) => PROTOTYPE_SEEDS.has(stub.where)).map((stub) => stub.id), ['stub-arch-tldr', 'stub-arch-stack', 'stub-arch-structure']);
  });

  test('every file stub marker is present in the seeded template', () => {
    const missing = [];
    for (const stub of stubs.filter((s) => s.kind === 'file')) {
      const file = templateFile(stub.where);
      if (!fs.existsSync(file) || !fs.readFileSync(file, 'utf8').includes(stub.marker)) {
        missing.push(`${stub.id}: ${stub.marker} in ${stub.where}`);
      }
    }
    assert.deepEqual(missing, [], `markers missing from templates/:\n${missing.join('\n')}`);
  });
});

describe('npx uxagent setup --status', () => {
  test('scans a fresh prototype project', () => {
    const root = makeProject();
    const { code, out } = scan(root);
    assert.equal(code, 0);
    assert.match(out, /\(mode: prototype\)/);
    assert.match(out, /Modules off: none/);
    assert.match(out, /Figma: undecided \(no site or library link in `\.uxagent\/config\.json`\)/);
    assert.match(out, /Token prefix: --ds- \(the default; `tokens\.namespace` is not set/);
    assert.match(out, /App `app` \(src\/\)\n  Stack: framework not recorded, language not recorded, styling not recorded\n  Commands wired: none; not wired: dev, build, lint, check, stories, stories-build, connect; n\/a: none/);
    assert.match(out, new RegExp(`${items.length} checklist items, none tracked yet`));
    assert.match(out, /open  stub-figma-site  config figma\.site/);
    assert.match(out, /open  stub-cmd-dev  config apps\[app\]\.commands\.dev/);
    assert.match(out, /open  stub-stack-framework  config apps\[app\]\.stack\.framework/);
    assert.match(out, /open  stub-namespace-map  config tokens\.namespace/);
    assert.doesNotMatch(out, /stub-cmd-(tokens|validate)/);
    const summary = /(\d+) open, (\d+) filled, (\d+) file gone, (\d+) n\/a \(of (\d+)\)/.exec(out);
    assert.ok(summary, 'no stub summary');
    assert.equal(Number(summary[5]), stubs.length);
    assert.equal(summary.slice(1, 5).reduce((a, n) => a + Number(n), 0), stubs.length);
  });

  test('--status is read-only', () => {
    const root = makeProject();
    const before = fs.readdirSync(root, { recursive: true }).sort();
    assert.match(scan(root).out, /Missing\. \d+ checklist items, none tracked yet\. Run `npx uxagent setup` to create it\./);
    assert.deepEqual(fs.readdirSync(root, { recursive: true }).sort(), before);
  });

  test('it reads the project\'s own checklist, when the project has customized the setup skill', () => {
    const root = makeProject();
    update(root);
    const own = path.join(root, '.uxagent/customizations/skills/uxagent-setup/checklist.md');
    fs.mkdirSync(path.dirname(own), { recursive: true });
    fs.copyFileSync(path.join(root, '.uxagent/.library/skills/uxagent-setup/checklist.md'), own);
    const extra = '| `project-own-item` | Something this project added. | agent | optional | core | | *Ask.* |';
    fs.writeFileSync(own, fs.readFileSync(own, 'utf8').replace(/(\| `repo-suggestions` [^\n]*\n)/, `$1${extra}\n`));
    assert.match(scan(root).out, /New in the checklist, not tracked yet: project-own-item \(`npx uxagent setup` adds the rows\)/);
    // A checklist that no longer parses is an error with the reason, not a stack trace.
    fs.writeFileSync(own, fs.readFileSync(own, 'utf8').replace(extra, '| `project-own-item` | too few columns |'));
    const broken = scan(root);
    assert.equal(broken.code, 2);
    assert.equal(broken.err.trim(), 'uxagent setup: checklist: item row `project-own-item` needs 7 columns');
  });

  test('the packages the scripts need are reported', () => {
    const root = makeProject();
    assert.match(scan(root).out, /Packages the scripts need: not installed: stylelint@\S+, .* \(`npx uxagent setup --packages add` adds them\)/);
  });

  test('a setup run writes one row per item, and rerunning changes nothing', () => {
    const root = makeProject();
    const first = update(root);
    assert.equal(first.code, 0, first.out + first.err);
    assert.match(first.out, /Created \.uxagent\/setup-status\.md/);
    const rows = statusRows(root);
    assert.deepEqual([...rows.keys()], items.map((item) => item.id));
    for (const row of rows.values()) assert.equal(row.status, 'todo');
    const before = fs.readFileSync(path.join(root, '.uxagent/setup-status.md'), 'utf8');
    assert.match(before, /`\.uxagent\/\.library\/skills\/uxagent-setup\/checklist\.md`/);
    assert.match(update(root).out, /Nothing to change/);
    assert.equal(fs.readFileSync(path.join(root, '.uxagent/setup-status.md'), 'utf8'), before);
  });

  test('a setup run adds only missing rows and keeps edits', () => {
    const root = makeProject();
    update(root);
    const file = path.join(root, '.uxagent/setup-status.md');
    let text = fs.readFileSync(file, 'utf8');
    text = text.replace('| `stack-ci` | todo | | |\n', '').replace('| `project-install` | todo | | |', '| `project-install` | done | 2026-01-01 | ok |');
    fs.writeFileSync(file, text + '\nA note below the table.\n');
    assert.match(scan(root).out, /New in the checklist, not tracked yet: stack-ci /);
    const check = run(root, '--check');
    assert.equal(check.code, 1);
    assert.match(check.out, /Would add 1 row to \.uxagent\/setup-status\.md: stack-ci/);
    const { out } = update(root);
    assert.match(out, /Added 1 row to \.uxagent\/setup-status\.md: stack-ci/);
    const rows = statusRows(root);
    assert.equal(rows.get('project-install').status, 'done');
    assert.equal(rows.size, items.length);
    assert.match(fs.readFileSync(file, 'utf8'), /A note below the table\./);
  });

  test('items of a disabled module are n/a, with the reason', () => {
    const root = makeProject({ mode: 'production', modules: { export: false, catalog: false } });
    assert.match(scan(root).out, /Modules off: catalog, export, workflow, lint, ci\n/);
    update(root);
    const rows = statusRows(root);
    for (const item of items) {
      const off = ['workflow', 'lint', 'ci', 'export', 'catalog'].includes(item.module);
      if (off) {
        assert.equal(rows.get(item.id).status, 'n/a', item.id);
        assert.match(rows.get(item.id).notes, new RegExp(`module \`${item.module}\` is off`));
      } else {
        assert.equal(rows.get(item.id).status, 'todo', item.id);
      }
    }
    assert.equal(rows.get('stack-ci').status, 'n/a');
    assert.equal(rows.get('repo-suggestions').status, 'todo');
    assert.equal(rows.get('stack-editor').status, 'todo');
  });

  test('production mode turns on one module at a time', () => {
    const root = makeProject({ mode: 'production', modules: { ci: true } });
    assert.match(scan(root).out, /Modules off: workflow, lint\n/);
    update(root);
    const rows = statusRows(root);
    assert.equal(rows.get('stack-ci').status, 'todo');
    assert.equal(rows.get('lint-role').status, 'n/a');
    assert.equal(rows.get('project-github').status, 'n/a');
  });

  test('stubs of a disabled module are not open', () => {
    const root = makeProject({ mode: 'production' });
    const { out } = scan(root);
    assert.doesNotMatch(out, /open  stub-ci /);
    assert.doesNotMatch(out, /open  stub-cmd-lint /);
    assert.match(out, /open  stub-cmd-dev /);
  });

  test('figma: false makes every figma item n/a and closes the figma stubs', () => {
    const root = makeProject({ figma: false });
    const { out } = scan(root);
    assert.match(out, /Figma: not used/);
    assert.doesNotMatch(out, /open  stub-figma-/);
    assert.doesNotMatch(out, /open  stub-registry-row/);
    update(root);
    const rows = statusRows(root);
    for (const item of items.filter((i) => i.module === 'figma')) {
      assert.equal(rows.get(item.id).status, 'n/a', item.id);
      assert.equal(rows.get(item.id).notes, 'Figma is not used');
    }
    assert.equal(rows.get('project-figma').status, 'todo');
  });

  test('a config stub closes when its command is set or n/a', () => {
    const root = makeProject({ commands: { dev: 'npm run dev', check: 'n/a' } });
    const { out } = scan(root);
    assert.doesNotMatch(out, /open  stub-cmd-dev /);
    assert.doesNotMatch(out, /open  stub-cmd-check /);
    assert.match(out, /open  stub-cmd-build /);
    assert.match(out, /Commands wired: dev; not wired: build, lint, stories, stories-build, connect; n\/a: check/);
  });

  test('the stack is read from the config, and its stubs close as it is recorded', () => {
    const root = makeProject({ stack: { framework: 'sveltekit', language: 'typescript' } });
    const { out } = scan(root);
    assert.match(out, /Stack: framework sveltekit, language typescript, styling not recorded/);
    assert.doesNotMatch(out, /open  stub-stack-framework /);
    assert.doesNotMatch(out, /open  stub-stack-language /);
    assert.match(out, /open  stub-stack-styling  config apps\[app\]\.stack\.styling/);
  });

  test('the namespace stub closes when the prefix is written down, even as the default', () => {
    for (const namespace of ['ds', 'acme']) {
      const { out } = scan(makeProject({ tokens: { namespace } }));
      assert.match(out, new RegExp(`Token prefix: --${namespace}-\n`));
      assert.doesNotMatch(out, /stub-namespace-map/);
    }
    // A config with no `tokens` key at all has not chosen either.
    const root = makeProject();
    const file = path.join(root, '.uxagent/config.json');
    const config = JSON.parse(fs.readFileSync(file, 'utf8'));
    delete config.tokens;
    fs.writeFileSync(file, JSON.stringify(config));
    assert.match(scan(root).out, /open  stub-namespace-map  config tokens\.namespace/);
  });

  test('two apps: each is reported, and a stub names the apps that still need it', () => {
    const web = initialApp({ name: 'web', path: 'apps/web' });
    const docs = initialApp({ name: 'docs', path: 'apps/docs' });
    Object.assign(web.commands, { dev: 'pnpm --filter web dev', build: 'pnpm --filter web build', check: 'n/a' });
    Object.assign(web.stack, { framework: 'sveltekit', language: 'typescript', styling: 'svelte style blocks' });
    Object.assign(docs.commands, { dev: 'pnpm --filter docs dev' });
    const root = makeProject({ apps: [web, docs] });
    const { code, out } = scan(root);
    assert.equal(code, 0);
    assert.match(out, /App `web` \(apps\/web\/\)\n  Stack: framework sveltekit, language typescript, styling svelte style blocks\n  Commands wired: dev, build; not wired: lint, stories, stories-build, connect; n\/a: check/);
    assert.match(out, /App `docs` \(apps\/docs\/\)\n  Stack: framework not recorded, language not recorded, styling not recorded\n  Commands wired: dev; not wired: build, lint, check, stories, stories-build, connect; n\/a: none/);
    // Filled in every app: closed. Open in one: that app is named. Open in both: both are.
    assert.doesNotMatch(out, /open  stub-cmd-dev /);
    assert.match(out, /open  stub-cmd-build  config apps\[docs\]\.commands\.build/);
    assert.match(out, /open  stub-cmd-check  config apps\[docs\]\.commands\.check/);
    assert.match(out, /open  stub-cmd-lint  config apps\[web, docs\]\.commands\.lint/);
    assert.match(out, /open  stub-stack-framework  config apps\[docs\]\.stack\.framework/);
    // One stub per row of the table, however many apps there are.
    const summary = /(\d+) open, (\d+) filled, (\d+) file gone, (\d+) n\/a \(of (\d+)\)/.exec(out);
    assert.equal(summary.slice(1, 5).reduce((a, n) => a + Number(n), 0), stubs.length);
  });

  test('no app yet: the scan says so, and the per-app stubs are open', () => {
    const root = makeProject({ mode: 'production', apps: [] });
    const { code, out } = scan(root);
    assert.equal(code, 0);
    assert.match(out, /Apps: none in `\.uxagent\/config\.json` yet/);
    assert.match(out, /open  stub-stack-framework  config apps\[\]\.stack\.framework \(no app in the config yet\)/);
    assert.match(out, /open  stub-cmd-dev  config apps\[\]\.commands\.dev \(no app in the config yet\)/);
  });

  test('a prototype workspace with no prototype yet says how to create one', () => {
    const root = makeProject({ mode: 'prototype', apps: [] });
    const { code, out } = scan(root);
    assert.equal(code, 0);
    assert.match(out, /\(mode: prototype\)/);
    assert.match(out, /^Apps: no prototype yet\. `npx uxagent stack-setup` creates the first one in Code\/\.$/m);
    assert.match(out, /stack-choice\n(  open  stub-stack-\w+  config apps\[\]\.stack\.\w+ \(no app in the config yet\)\n)+  open  stub-arch-stack  ARCHITECTURE\.md:\d+/);
    // A setup run tracks every item; none is n/a for want of an app.
    update(root);
    for (const row of statusRows(root).values()) assert.equal(row.status, 'todo');
  });

  test('a file stub closes when its marker is gone, and a missing file is not open', () => {
    const root = makeProject();
    const color = path.join(root, 'design-system/guidelines/color.md');
    fs.writeFileSync(color, fs.readFileSync(color, 'utf8').replaceAll('- **Do** …', '- **Do** use the primary role.'));
    fs.rmSync(path.join(root, 'design-system/guidelines/motion.md'));
    const { out } = scan(root);
    assert.doesNotMatch(out, /open  stub-guideline-color /);
    assert.doesNotMatch(out, /open  stub-guideline-motion /);
    assert.match(out, /stub-guideline-motion  design-system\/guidelines\/motion\.md/);
    assert.match(out, /open  stub-guideline-layout /);
  });

  const ARCH_STUBS = ['stub-arch-tldr', 'stub-arch-stack', 'stub-arch-structure'];

  test('Production mode: the design-system README holds the UI stubs, and ARCHITECTURE.md stubs are n/a', () => {
    const root = makeProject({ mode: 'production' });
    // A root ARCHITECTURE.md the project wrote itself, even one with the markers, is not ours.
    fs.copyFileSync(path.join(PKG, 'templates/prototype/ARCHITECTURE.md'), path.join(root, 'ARCHITECTURE.md'));
    const { out } = scan(root);
    for (const id of ['stub-arch-styling', 'stub-arch-validation', 'stub-arch-catalog', 'stub-arch-maintenance']) {
      assert.match(out, new RegExp(`open  ${id}  design-system/README\\.md:\\d+`), id);
    }
    for (const id of ARCH_STUBS) assert.doesNotMatch(out, new RegExp(`\\b${id}\\b`), id);
    assert.match(out, /, 0 file gone,/);
    // Without the file, they are still n/a, not "file gone".
    fs.rmSync(path.join(root, 'ARCHITECTURE.md'));
    assert.match(scan(root).out, /, 0 file gone,/);
  });

  test('Prototype mode: the ARCHITECTURE.md stubs are live, and close as the file is filled in', () => {
    const root = makeProject({ mode: 'prototype' });
    const first = scan(root).out;
    for (const id of ARCH_STUBS) assert.match(first, new RegExp(`open  ${id}  ARCHITECTURE\\.md:\\d+`), id);
    for (const id of ['stub-arch-styling', 'stub-arch-validation']) assert.match(first, new RegExp(`open  ${id}  design-system/README\\.md:\\d+`), id);
    assert.match(first, /, 0 file gone,/);
    const count = (out) => Number(/(\d+) open,/.exec(out)[1]);

    const file = path.join(root, 'ARCHITECTURE.md');
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/<!-- One line per prototype[\s\S]*?-->/, '- `shop`: the checkout flow. Current.'));
    const second = scan(root).out;
    assert.doesNotMatch(second, /open  stub-arch-stack /);
    assert.match(second, /open  stub-arch-tldr /);
    assert.equal(count(second), count(first) - 1);

    // A deleted file is the owner's choice: gone, not open.
    fs.rmSync(file);
    const third = scan(root).out;
    assert.match(third, /, 3 file gone,/);
    for (const id of ARCH_STUBS) assert.match(third, new RegExp(`^  ${id}  ARCHITECTURE\\.md  \\(`, 'm'), id);
  });

  test('ARCHITECTURE.md asks for prose only: it does not ask for what the config records', () => {
    const text = fs.readFileSync(path.join(PKG, 'templates/prototype/ARCHITECTURE.md'), 'utf8');
    const asks = [...text.matchAll(/<!--([\s\S]*?)-->/g)].map((m) => m[1]);
    assert.equal(asks.length, ARCH_STUBS.length, 'one placeholder per stub');
    for (const ask of asks) assert.doesNotMatch(ask, /framework|language|styling|command|dev server|install/i);
    assert.match(text, /`stack`: framework, language, styling approach\), and its commands\.\n`npx uxagent setup --status` prints it\. Those facts are not repeated here\./);
  });

  test('a non-default paths.designSystem is honoured', () => {
    const root = makeProject({ paths: { designSystem: 'docs/ds' } });
    assert.ok(!fs.existsSync(path.join(root, 'design-system')));
    const { out } = scan(root);
    assert.match(out, /open  stub-guideline-color  docs\/ds\/guidelines\/color\.md:/);
    assert.match(out, /open  stub-usage-map-example  docs\/ds\/token-usage\.json:/);
    assert.match(out, /, 0 file gone,/);
    update(root);
    assert.equal(statusRows(root).size, items.length);
  });

  test('a non-default paths.ux is honoured, and the status file stays in .uxagent/', () => {
    const root = makeProject({ paths: { ux: 'docs/ux' } });
    const { out } = scan(root);
    assert.match(out, /open  stub-persona-user  docs\/ux\/users\/personas\/example-user\/example-user\.md:/);
    assert.match(out, /, 0 file gone,/);
    update(root);
    assert.ok(fs.existsSync(path.join(root, '.uxagent/setup-status.md')));
    assert.ok(!fs.existsSync(path.join(root, 'docs/ux/setup-status.md')));
  });

  test('rows that should be n/a are reported', () => {
    const root = makeProject({ mode: 'production' });
    update(root);
    const file = path.join(root, '.uxagent/setup-status.md');
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/\| `stack-ci` \| n\/a \|[^\n]*/, '| `stack-ci` | todo | | |'));
    assert.match(scan(root).out, /Rows that should be n\/a: stack-ci \(module `ci` is off\)/);
  });

  test('outside a project it fails with a hint', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-none-'));
    temps.push(dir);
    const result = spawnSync('node', [BIN, 'setup', '--status'], { cwd: dir, encoding: 'utf8' });
    assert.equal(result.status, 2);
    assert.equal(result.stderr.trim(), 'uxagent setup: No .uxagent/config.json found here or in a parent folder. Run `npx uxagent setup` first.');
  });

  test('a version 1 config fails with the one error', () => {
    const root = makeProject();
    fs.writeFileSync(path.join(root, '.uxagent/config.json'), JSON.stringify({ version: 1, preset: 'greenfield', commands: {} }));
    const result = scan(root);
    assert.equal(result.code, 2);
    assert.equal(result.err.trim(), 'uxagent setup: .uxagent/config.json is version 1. This uxagent reads version 2 and does not convert older configs. Set uxagent up again in a clean checkout.');
  });

  test('an unknown argument is an error', () => {
    const root = makeProject();
    for (const arg of ['--bogus', '--sync']) {
      const result = run(root, arg);
      assert.equal(result.code, 2);
      assert.match(result.err, new RegExp(`Unknown option \`${arg}\`\\. See \`npx uxagent setup --help\`\\.`));
    }
  });
});

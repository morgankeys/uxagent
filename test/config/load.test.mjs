// The config loader: version 2 of `.uxagent/config.json`, its defaults, its errors, and
// the helpers scripts use to reach the apps.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  AGENT_TOOLS, DEFAULT_MODE, DEFAULT_NAMESPACE, DEFAULT_PATHS, DEFAULT_TAILWIND, DEFAULT_VALIDATE, MODES, MODULES, ROLES, STACK_FACTS, initialApp, initialConfig,
} from '../../src/config/defaults.mjs';
import { ConfigError, findRoot, loadConfig, resolveConfig, updateConfig } from '../../src/config/load.mjs';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const ROOT = path.join(os.tmpdir(), 'uxagent-no-such-project');
const resolve = (raw = {}) => resolveConfig({ version: 2, ...raw }, ROOT);
const fails = (raw, pattern) => assert.throws(() => resolve(raw), (err) => err instanceof ConfigError && pattern.test(err.message), JSON.stringify(raw));

function tempProject(t, raw) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-config-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  fs.mkdirSync(path.join(root, '.uxagent'));
  fs.writeFileSync(path.join(root, '.uxagent/config.json'), typeof raw === 'string' ? raw : JSON.stringify(raw));
  return root;
}

test('the project is found by walking up to .uxagent/config.json', (t) => {
  const root = tempProject(t, { version: 2 });
  const deep = path.join(root, 'apps/web/src');
  fs.mkdirSync(deep, { recursive: true });
  assert.equal(findRoot(deep), root);
  assert.equal(loadConfig({ cwd: deep }).root, root);
  // The old location is not a project.
  const old = fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-config-old-'));
  t.after(() => fs.rmSync(old, { recursive: true, force: true }));
  fs.mkdirSync(path.join(old, 'ux'));
  fs.writeFileSync(path.join(old, 'ux/config.json'), JSON.stringify({ version: 1 }));
  assert.equal(findRoot(old), null);
  assert.throws(() => loadConfig({ root: old }), /No \.uxagent\/config\.json found/);
});

test('a bare version 2 config resolves to the defaults', () => {
  const config = resolve();
  assert.equal(config.mode, 'production');
  assert.deepEqual(config.agents, AGENT_TOOLS);
  assert.equal(config.paths.designSystem, 'design-system');
  assert.equal(config.paths.ux, 'ux');
  assert.equal(config.paths.config, '.uxagent/config.json');
  assert.equal(config.paths.lock, '.uxagent/lock.json');
  assert.equal(config.paths.setupStatus, '.uxagent/setup-status.md');
  assert.equal(config.paths.learned, '.uxagent/customizations/context');
  assert.deepEqual(config.figma, { site: null, library: null });
  assert.deepEqual(config.apps, [initialApp()]);
  assert.deepEqual(config.tokens, { namespace: 'ds', engine: null, css: 'design-system/tokens/tokens.css', settings: { namespace: 'ds' } });
  assert.equal(config.validate.include, null);
  assert.equal(config.validate.manifest, 'design-system/tokens/manifest.json');
  assert.deepEqual(config.validate.tokenFiles, ['design-system/tokens/tokens.css']);
  assert.deepEqual(config.validate.components, { allow: [] });
  for (const gone of ['preset', 'commands', 'agentFiles']) assert.ok(!(gone in config), gone);
  assert.ok(!('source' in config.paths));
});

test('what setup writes is a valid config, with every open question written as null', () => {
  const raw = initialConfig();
  const config = resolve(raw);
  assert.equal(raw.version, 2);
  assert.equal(config.mode, 'production');
  assert.deepEqual(raw.apps, [{
    name: 'app',
    path: 'src',
    stack: { framework: null, language: null, styling: null },
    commands: { dev: null, build: null, lint: null, check: null, stories: null, 'stories-build': null, connect: null },
  }]);
  assert.deepEqual(raw.tokens, { namespace: null });
  assert.deepEqual(raw.validate.components, { allow: [] });
  assert.equal(config.tokens.namespace, 'ds');
});

test('modules default by mode, and `modules` overrides either way', () => {
  const on = Object.fromEntries(['core', ...MODULES].map((name) => [name, true]));
  assert.deepEqual(resolve({ mode: 'prototype' }).modules, on);
  assert.deepEqual(resolve({ mode: 'production' }).modules, { ...on, workflow: false, lint: false, ci: false });
  assert.deepEqual(resolve().modules, resolve({ mode: 'production' }).modules, 'production is the default mode');
  assert.deepEqual(resolve({ mode: 'production', modules: { ci: true, figma: false } }).modules, { ...on, workflow: false, lint: false, figma: false });
  assert.deepEqual(resolve({ mode: 'prototype', modules: { workflow: false } }).modules, { ...on, workflow: false });
  assert.deepEqual(Object.keys(MODES), ['prototype', 'production']);
  fails({ mode: 'greenfield' }, /Unknown mode `greenfield` in \.uxagent\/config\.json\. Use one of: prototype, production\./);
  fails({ modules: { repo: true } }, /Unknown module `repo` .*Modules: tokens, validator, figma, catalog, export, workflow, lint, ci\./);
});

test('a version 1 config gets one clear error', (t) => {
  const v1 = { version: 1, preset: 'greenfield', paths: { source: 'src' }, commands: { dev: null } };
  const root = tempProject(t, v1);
  assert.throws(
    () => loadConfig({ root }),
    (err) => err instanceof ConfigError
      && err.message === '.uxagent/config.json is version 1. This uxagent reads version 2 and does not convert older configs. Set uxagent up again in a clean checkout.',
  );
});

test('a newer, missing, or unreadable version says what to do', (t) => {
  assert.throws(() => resolveConfig({ version: 3 }, ROOT), /is version 3; this uxagent reads version 2\. Update uxagent\./);
  assert.throws(() => resolveConfig({}, ROOT), /has no `version`\. Add "version": 2\./);
  assert.throws(() => resolveConfig([], ROOT), /must hold a JSON object/);
  assert.throws(() => loadConfig({ root: tempProject(t, '{ nope') }), /Could not read \.uxagent\/config\.json/);
});

test('an unknown key is named, with the keys that exist', () => {
  fails({ preset: 'existing' }, /The config in \.uxagent\/config\.json has an unknown key `preset`\. The keys are: version, mode, agents, paths, apps, figma, modules, skills, tokens, validate, starter\./);
  fails({ commands: { dev: 'npm run dev' } }, /unknown key `commands`/);
  fails({ agentFiles: 'package' }, /unknown key `agentFiles`/);
  fails({ paths: { source: 'src' } }, /`paths` in \.uxagent\/config\.json has an unknown key `source`\. The keys are: designSystem, ux\./);
  fails({ apps: [{ name: 'app', path: 'src', source: 'x' }] }, /`apps\[0\]` in \.uxagent\/config\.json has an unknown key `source`\. The keys are: name, path, stack, commands\./);
  fails({ validate: { namespace: 'ds' } }, /`validate` in \.uxagent\/config\.json has an unknown key `namespace`/);
  // `$schema` and `$comment` are always fine.
  assert.doesNotThrow(() => resolve({ $schema: './x.json', $comment: 'ours' }));
});

test('paths must stay inside the project', () => {
  fails({ paths: { designSystem: '../ds' } }, /`paths\.designSystem` .* must be a folder inside the project/);
  fails({ paths: { ux: '/abs/ux' } }, /`paths\.ux` .* must be a folder inside the project/);
  assert.equal(resolve({ paths: { designSystem: 'docs/ds/' } }).paths.registry, 'docs/ds/guidelines/components.md');
});

test('the two content folders are not in .uxagent/, and are two folders', () => {
  fails({ paths: { designSystem: '.uxagent/design-system' } }, /^`paths\.designSystem` in \.uxagent\/config\.json must not be \.uxagent\/ or a folder inside it \(it is `\.uxagent\/design-system`\)\. \.uxagent\/ is uxagent's own folder: setup writes and removes files there\. Use a folder of the project's own, for example `design-system`\.$/);
  fails({ paths: { ux: './.uxagent/' } }, /^`paths\.ux` in \.uxagent\/config\.json must not be \.uxagent\/ or a folder inside it \(it is `\.uxagent`\)\..* for example `ux`\.$/);
  const both = /^`paths\.designSystem` and `paths\.ux` in \.uxagent\/config\.json must be two folders, and both are `[^`]+`\. The design-system folder holds the tokens, guidelines, and the component registry; the UX folder holds the users, flows, and patterns\. For example `design-system` and `ux`\.$/;
  fails({ paths: { designSystem: 'ux' } }, both);
  fails({ paths: { ux: 'design-system' } }, both);
  fails({ paths: { designSystem: 'Docs/DS', ux: './Docs/DS/' } }, /both are `Docs\/DS`\./);
  // One inside the other is fine (setup's own example was `ux/design-system`), and so are
  // side by side and a name that only starts the same.
  assert.doesNotThrow(() => resolve({ paths: { designSystem: 'ux/design-system' } }));
  assert.doesNotThrow(() => resolve({ paths: { designSystem: 'docs', ux: 'docs/ux/' } }));
  assert.doesNotThrow(() => resolve({ paths: { designSystem: 'docs/design-system', ux: 'docs/ux' } }));
  assert.doesNotThrow(() => resolve({ paths: { designSystem: 'ux-design-system' } }));
  assert.doesNotThrow(() => resolve({ paths: { designSystem: '.uxagent-design' } }));
});

test('a module is turned on or off with true or false, nothing else', () => {
  fails({ modules: { figma: 'off' } }, /^`modules\.figma` in \.uxagent\/config\.json must be true or false\.$/);
  fails({ modules: { ci: 1 } }, /`modules\.ci` in \.uxagent\/config\.json must be true or false\./);
  fails({ modules: { workflow: null } }, /`modules\.workflow` in \.uxagent\/config\.json must be true or false\./);
  assert.equal(resolve({ modules: { figma: false } }).modules.figma, false);
  assert.equal(resolve({ mode: 'production', modules: { ci: true } }).modules.ci, true);
  // The schema says the same of both: a boolean for each module and each skill.
  const schema = JSON.parse(fs.readFileSync(path.join(PKG, 'schema/config.schema.json'), 'utf8'));
  for (const module of MODULES) assert.equal(schema.properties.modules.properties[module].type, 'boolean', module);
  assert.equal(schema.properties.modules.additionalProperties, false);
  assert.deepEqual(schema.properties.skills.additionalProperties, { type: 'boolean' });
});

test('apps are normalized: every stack fact and role present, paths tidied', () => {
  const config = resolve({
    apps: [
      { name: 'web', path: './apps/web/', stack: { framework: 'sveltekit' }, commands: { dev: 'pnpm --filter web dev', check: 'n/a' } },
      { name: 'docs', path: 'apps/docs' },
    ],
  });
  assert.deepEqual(config.apps, [
    {
      name: 'web',
      path: 'apps/web',
      stack: { framework: 'sveltekit', language: null, styling: null },
      commands: { dev: 'pnpm --filter web dev', build: null, lint: null, check: 'n/a', stories: null, 'stories-build': null, connect: null },
    },
    { name: 'docs', path: 'apps/docs', stack: { framework: null, language: null, styling: null }, commands: Object.fromEntries(ROLES.map((r) => [r, null])) },
  ]);
  assert.deepEqual(Object.keys(config.apps[0].stack), STACK_FACTS);
  assert.deepEqual(resolve({ apps: [] }).apps, []);
  assert.equal(resolve({ apps: [{ name: 'site', path: '.' }] }).apps[0].path, '.');
});

test('a bad app says what to change', () => {
  fails({ apps: { name: 'app', path: 'src' } }, /`apps` in \.uxagent\/config\.json must be a list with one entry per app/);
  fails({ apps: ['src'] }, /`apps\[0\]` .* must be an object like \{ "name": "app", "path": "src" \}/);
  fails({ apps: [{ path: 'src' }] }, /`apps\[0\]` .* needs a `name`/);
  fails({ apps: [{ name: 'my app', path: 'src' }] }, /needs a `name`: letters, digits, dots, dashes, or underscores/);
  fails({ apps: [{ name: 'app' }] }, /`path` of the app `app` .* must be the app's folder inside the project/);
  fails({ apps: [{ name: 'app', path: '../elsewhere' }] }, /`path` of the app `app`/);
  fails({ apps: [{ name: 'a', path: 'x' }, { name: 'a', path: 'y' }] }, /Two apps in \.uxagent\/config\.json are named `a`/);
  fails({ apps: [{ name: 'app', path: 'src', stack: { runtime: 'node' } }] }, /`stack` of the app `app` .* unknown key `runtime`\. Use: framework, language, styling\./);
  fails({ apps: [{ name: 'app', path: 'src', commands: { start: 'x' } }] }, /`commands` of the app `app` .* unknown role `start`\. Use: dev, build, lint, check, stories, stories-build, connect\.$/);
  fails({ apps: [{ name: 'app', path: 'src', commands: { dev: true } }] }, /`commands\.dev` of the app `app` .* must be text or null/);
});

test('tokens and validate are not command roles', () => {
  assert.deepEqual(ROLES, ['dev', 'build', 'lint', 'check', 'stories', 'stories-build', 'connect']);
  for (const role of ['tokens', 'validate']) {
    fails(
      { apps: [{ name: 'app', path: 'src', commands: { [role]: 'npm run x' } }] },
      new RegExp(`unknown role \`${role}\`\\. .*uxagent commands, not roles: \`npx uxagent design-tokens\` and \`npx uxagent design-validator\`\\.`),
    );
  }
});

test('app(name): the named app, or the only app, or an error that lists the names', () => {
  const one = resolve();
  assert.equal(one.app().name, 'app');
  assert.equal(one.app('app').path, 'src');
  assert.throws(() => one.app('web'), /No app is named `web` in \.uxagent\/config\.json\. The apps are: app\./);

  const two = resolve({ apps: [{ name: 'web', path: 'apps/web' }, { name: 'docs', path: 'apps/docs' }] });
  assert.equal(two.app('docs').path, 'apps/docs');
  assert.throws(() => two.app(), (err) => err instanceof ConfigError
    && err.message === 'This project has more than one app. Say which one with `--app <name>`: web, docs.');
  assert.throws(() => two.app('site'), /No app is named `site` .* The apps are: web, docs\./);

  const none = resolve({ apps: [] });
  assert.throws(() => none.app(), /No app is recorded yet: `apps` in \.uxagent\/config\.json is empty\. Add one/);
  assert.throws(() => none.app('web'), /No app is named `web`: `apps` in \.uxagent\/config\.json is empty\./);

  // In Prototype mode an app is a prototype, and a command creates it.
  const workspace = resolve({ mode: 'prototype', apps: [] });
  assert.throws(() => workspace.app(), (err) => err instanceof ConfigError
    && err.message === 'This workspace has no prototype yet. Create one with `npx uxagent stack-setup`.');
  assert.throws(() => workspace.app('web'), /No app is named `web`\. This workspace has no prototype yet\. Create one with `npx uxagent stack-setup`\./);
  assert.deepEqual(workspace.selectApps(), []);
  assert.deepEqual(workspace.sourceFolders(), []);
  assert.deepEqual(workspace.sourceGlobs('**/*.css'), []);
  assert.equal(workspace.paths.prototypes, 'Code');
});

test('selectApps, sourceFolders, and sourceGlobs cover every app, or the one named', () => {
  const two = resolve({ apps: [{ name: 'web', path: 'apps/web' }, { name: 'docs', path: 'apps/docs' }, { name: 'admin', path: 'apps/web' }] });
  assert.deepEqual(two.selectApps().map((a) => a.name), ['web', 'docs', 'admin']);
  assert.deepEqual(two.selectApps('docs').map((a) => a.name), ['docs']);
  assert.throws(() => two.selectApps('site'), /No app is named `site`/);
  assert.deepEqual(two.sourceFolders(), ['apps/web', 'apps/docs'], 'a folder two apps share is listed once');
  assert.deepEqual(two.sourceFolders('docs'), ['apps/docs']);
  assert.deepEqual(two.sourceGlobs('**/*.css'), ['apps/web/**/*.css', 'apps/docs/**/*.css']);
  assert.deepEqual(two.sourceGlobs('**/*.css', 'web'), ['apps/web/**/*.css']);
  assert.deepEqual(resolve({ apps: [{ name: 'site', path: '.' }] }).sourceGlobs('**/*.css'), ['**/*.css']);
  const none = resolve({ apps: [] });
  assert.deepEqual(none.selectApps(), []);
  assert.deepEqual(none.sourceFolders(), []);
  assert.equal(resolve().abs('src/x.css'), path.resolve(ROOT, 'src/x.css'));
});

test('tokens: the namespace, the stylesheet, and the script\'s settings passed through untouched', () => {
  const collections = { Color: { prefix: 'sys-color', dropGroups: ['Schemes'], modes: { Dark: '[data-theme="dark"]', Baseline: null } } };
  const config = resolve({ tokens: { css: './src/styles/tokens.css', namespace: 'acme', webNames: false, webNamePrefix: null, collections } });
  assert.equal(config.tokens.namespace, 'acme');
  assert.equal(config.tokens.css, 'src/styles/tokens.css');
  // Everything but `css` goes to the token script as written, with the namespace in effect.
  assert.deepEqual(config.tokens.settings, { namespace: 'acme', webNames: false, webNamePrefix: null, collections });
  assert.ok(!('css' in config.tokens.settings));
  assert.deepEqual(config.validate.tokenFiles, ['src/styles/tokens.css']);

  // A null namespace is "not chosen yet": the default applies, and the settings carry it.
  assert.deepEqual(resolve({ tokens: { namespace: null, webNames: true } }).tokens.settings, { namespace: 'ds', webNames: true });
  assert.deepEqual(
    resolve({ paths: { designSystem: 'docs/ds' }, validate: { tokenFiles: ['src/gen/*.css'] } }).validate.tokenFiles,
    ['docs/ds/tokens/tokens.css', 'src/gen/*.css'],
  );
  assert.equal(resolve({ paths: { designSystem: 'docs/ds' } }).validate.manifest, 'docs/ds/tokens/manifest.json');
  assert.equal(resolve({ validate: { manifest: 'src/styles/manifest.json' } }).validate.manifest, 'src/styles/manifest.json');
  // The loader does not check the script's settings.
  assert.doesNotThrow(() => resolve({ tokens: { collections: { Color: { anything: 1 } }, future: true } }));
});

test('a bad tokens key says what to change', () => {
  fails({ tokens: 'ds' }, /`tokens` in \.uxagent\/config\.json must be an object, for example \{ "namespace": "ds" \}/);
  for (const namespace of ['--ds-', 'ds-', '9ds', 'my ds', '<prefix>', '', 7]) {
    fails({ tokens: { namespace } }, /`tokens\.namespace` in \.uxagent\/config\.json is .* Write the token prefix without its dashes/);
  }
  for (const namespace of ['ds', 'acme', 'my-ds', 'm3', 'x']) assert.equal(resolve({ tokens: { namespace } }).tokens.namespace, namespace);
  fails({ tokens: { css: '../tokens.css' } }, /`tokens\.css` .* must be a file inside the project/);
  fails({ tokens: { css: 3 } }, /`tokens\.css`/);
  fails({ tokens: { engine: 'unocss' } }, /`tokens\.engine` in \.uxagent\/config\.json is `"unocss"`\. Use "tailwind", or null/);
});

test('tokens.engine: Tailwind makes the stylesheet theme.css and reaches the token script', () => {
  const config = resolve({ tokens: { engine: 'tailwind', collections: { Tailwind: { tier: 'primitive' } } } });
  assert.equal(config.tokens.engine, 'tailwind');
  assert.equal(config.tokens.css, 'design-system/tokens/theme.css');
  assert.equal(config.tokens.settings.engine, 'tailwind');
  assert.deepEqual(config.validate.tokenFiles, ['design-system/tokens/theme.css']);
  // tokens.css still wins, and null is no engine.
  assert.equal(resolve({ tokens: { engine: 'tailwind', css: 'src/theme.css' } }).tokens.css, 'src/theme.css');
  assert.equal(resolve({ tokens: { engine: null } }).tokens.engine, null);
});

test('validate.tailwind: the defaults, and a bad key says what to change', () => {
  assert.deepEqual(resolve().validate.tailwind, DEFAULT_TAILWIND);
  const set = resolve({ validate: { tailwind: { classes: true, entry: './src/index.css', spacingSteps: [0, 1, 2], knownClasses: [{ class: 'toaster', for: 'Sonner' }] } } }).validate.tailwind;
  assert.equal(set.classes, true);
  assert.deepEqual(set.entry, ['src/index.css']);
  assert.deepEqual(set.spacingSteps, [0, 1, 2]);
  assert.deepEqual(set.semantic, DEFAULT_TAILWIND.semantic);
  assert.doesNotThrow(() => resolve({ validate: { tailwind: { $comment: 'ours' } } }));
  fails({ validate: { tailwind: [] } }, /`validate\.tailwind` in \.uxagent\/config\.json must be an object/);
  fails({ validate: { tailwind: { clases: true } } }, /`validate\.tailwind` in \.uxagent\/config\.json has an unknown key `clases`/);
  fails({ validate: { tailwind: { classes: 'yes' } } }, /`validate\.tailwind\.classes` .* must be true, false, or null/);
  fails({ validate: { tailwind: { entry: 3 } } }, /`validate\.tailwind\.entry`/);
  fails({ validate: { tailwind: { semantic: 'color' } } }, /`validate\.tailwind\.semantic`/);
  fails({ validate: { tailwind: { spacingSteps: ['4'] } } }, /`validate\.tailwind\.spacingSteps`/);
  fails({ validate: { tailwind: { knownClasses: ['toaster'] } } }, /`validate\.tailwind\.knownClasses` .* needs `class` and `for`/);
  fails({ validate: { tailwind: { classFunctions: [3] } } }, /`validate\.tailwind\.classFunctions`/);
});

test('updateConfig rewrites the file and keeps what it did not touch', (t) => {
  const root = tempProject(t, { $schema: './s.json', version: 2, figma: { site: null, library: null } });
  updateConfig(root, (raw) => { raw.apps = [initialApp({ name: 'web', path: 'apps/web' })]; });
  const config = loadConfig({ root });
  assert.equal(config.app().name, 'web');
  assert.equal(config.raw.$schema, './s.json');
});

test('the schema and the loader name the same modes, modules, roles, and keys', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(PKG, 'schema/config.schema.json'), 'utf8'));
  const props = schema.properties;
  assert.equal(props.version.const, 2);
  assert.deepEqual(props.mode.enum, Object.keys(MODES));
  assert.deepEqual(Object.keys(props.modules.properties), MODULES);
  assert.deepEqual(props.agents.items.enum, AGENT_TOOLS);
  const app = props.apps.items.properties;
  assert.deepEqual(Object.keys(app.commands.properties), ROLES);
  assert.deepEqual(Object.keys(app.stack.properties), STACK_FACTS);
  assert.deepEqual(Object.keys(props.paths.properties), ['designSystem', 'ux']);
  // Every key setup writes is one the schema knows, at each level it writes.
  const raw = initialConfig();
  for (const key of Object.keys(raw)) assert.ok(key in props, key);
  for (const key of Object.keys(raw.apps[0])) assert.ok(key in app, key);
  for (const key of Object.keys(raw.tokens)) assert.ok(key in props.tokens.properties, key);
  for (const key of Object.keys(raw.validate)) assert.ok(key in props.validate.properties, key);
  for (const gone of ['preset', 'commands', 'agentFiles']) assert.ok(!(gone in props), gone);
  assert.ok(!('namespace' in props.validate.properties));
});

test('the schema states the loader\'s defaults, and allows `$` keys wherever the loader does', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(PKG, 'schema/config.schema.json'), 'utf8'));
  const props = schema.properties;
  const defaults = resolve();
  assert.equal(props.mode.default, DEFAULT_MODE);
  assert.equal(defaults.mode, DEFAULT_MODE);
  assert.deepEqual(props.agents.default, AGENT_TOOLS);
  assert.deepEqual(defaults.agents, AGENT_TOOLS);
  for (const [key, value] of Object.entries(DEFAULT_PATHS)) {
    assert.equal(props.paths.properties[key].default, value, key);
    assert.equal(defaults.paths[key], value, key);
  }
  assert.equal(props.tokens.properties.namespace.default, DEFAULT_NAMESPACE);
  assert.equal(defaults.tokens.namespace, DEFAULT_NAMESPACE);
  assert.deepEqual(props.validate.properties.ignore.default, DEFAULT_VALIDATE.ignore);
  assert.deepEqual(defaults.validate.ignore, DEFAULT_VALIDATE.ignore);
  assert.deepEqual(props.validate.properties.components.properties.allow.default, DEFAULT_VALIDATE.components.allow);
  const tw = props.validate.properties.tailwind.properties;
  assert.deepEqual(Object.keys(tw), Object.keys(DEFAULT_TAILWIND));
  for (const [key, value] of Object.entries(DEFAULT_TAILWIND)) {
    assert.deepEqual(tw[key].default, value, key);
    assert.deepEqual(defaults.validate.tailwind[key], value, key);
  }
  // The loader takes `$schema`, `$comment`, and any other key that starts with `$` at these levels.
  const note = { $comment: 'ours' };
  assert.doesNotThrow(() => resolve({ ...note, paths: { ...note }, apps: [{ name: 'app', path: 'src', ...note }], tokens: { ...note }, validate: { ...note } }));
  const takesNote = (node) => Object.keys(node.patternProperties ?? {}).some((pattern) => new RegExp(pattern).test('$comment'));
  const levels = { top: schema, paths: props.paths, app: props.apps.items, tokens: props.tokens, validate: props.validate, tailwind: props.validate.properties.tailwind };
  for (const [where, node] of Object.entries(levels)) assert.ok(takesNote(node), `the schema refuses $comment at ${where}`);
});

test('a typo under `figma` or a non-boolean under `skills` is an error, not a setting that does nothing', () => {
  fails({ figma: { libary: 'https://figma.com/design/abc' } }, /`figma` in \.uxagent\/config\.json has an unknown key `libary`\. The keys are: site, library\./);
  fails({ figma: 'https://figma.com/design/abc' }, /`figma` in \.uxagent\/config\.json must be false, or an object/);
  fails({ skills: ['uxagent-pr'] }, /`skills` in \.uxagent\/config\.json must be an object/);
  fails({ skills: { 'uxagent-pr': 'off' } }, /`skills\.uxagent-pr` in \.uxagent\/config\.json must be true or false/);
  assert.equal(resolve({ figma: false }).figma, false);
  assert.deepEqual(resolve({ figma: { $comment: 'no site file yet', library: 'x' } }).figma, { site: null, library: 'x' });
  assert.deepEqual(resolve({ skills: { $comment: 'we use our own', 'uxagent-pr': false } }).skills['uxagent-pr'], false);
});

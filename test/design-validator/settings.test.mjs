// What a project writes that the validator cannot use stops the run with exit 2 and a
// message that names the file and the key, never a stack trace. Globs are read however
// they are written, and a long-lived process sees a setting that changed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import stylelint from 'stylelint';
import { cli } from '../../scripts/design-validator/index.mjs';
import { DEVIATION_RULES, loadSettings } from '../../scripts/design-validator/settings.mjs';
import { designSystemConfig } from '../../scripts/design-validator/stylelint-config.mjs';
import { USAGE_MAP, makeProject, summary } from './helpers.mjs';

const CSS = { 'src/a.module.css': '.a { margin: 0 }\n' };

// Runs the command in a project. Resolves to { code, output }; a throw fails the test.
async function command(files, options) {
  const proj = makeProject(files, options);
  const lines = [];
  const code = await cli([], { cwd: proj.root, log: (l) => lines.push(l) });
  return { code, output: lines.join('\n'), proj };
}

test('a usage map the validator cannot use stops the run and names the file and the key', async () => {
  const map = (changes) => ({ usageMap: { ...USAGE_MAP, ...changes } });
  const cases = [
    [map({ groups: { a: 1 } }), /design-system\/token-usage\.json: `groups` must be a list of groups\./],
    [map({ groups: ['color-*'] }), /design-system\/token-usage\.json: `groups\[0\]` must be an object with `id` and `match`\./],
    [map({ groups: [{ id: 'ok', match: 'a-*' }, { id: 'x', properties: ['color'] }] }), /design-system\/token-usage\.json: `groups\[1\]` \(`x`\) needs `match`, the pattern of the token names it covers, such as "color-\*"\./],
    [map({ groups: [{ id: 'x', match: 'x-*', properties: ['@nope'] }] }), /design-system\/token-usage\.json: `groups\[0\]\.properties` \(`x`\) names the property set `@nope`, which `propertySets` does not define\./],
    [map({ groups: [{ id: 'x', match: 'x-*', properties: 'color' }] }), /design-system\/token-usage\.json: `groups\[0\]\.properties` \(`x`\) must be a list of property patterns\./],
    [map({ groups: [{ id: 'x', match: 'x-*', selectors: ':hover' }] }), /design-system\/token-usage\.json: `groups\[0\]\.selectors` \(`x`\) must be a list of strings\./],
    [map({ groups: [{ id: 'x', match: 'x-*', pairs: [{ properties: ['color'] }] }] }), /design-system\/token-usage\.json: `groups\[0\]\.pairs\[0\]` \(`x`\) needs `properties` and `tokens`, each a list\./],
    [map({ propertySets: { fill: 'background' } }), /design-system\/token-usage\.json: `propertySets\.fill` must be a list of property patterns\./],
    [map({ propertySets: { fill: ['@gone'] } }), /design-system\/token-usage\.json: `propertySets\.fill` names the property set `@gone`, which `propertySets` does not define\./],
    [map({ figmaScopes: { GAP: 'gap' } }), /design-system\/token-usage\.json: `figmaScopes\.GAP` must be a list of property patterns\./],
    [{ usageMap: [] }, /design-system\/token-usage\.json must be an object with `groups`\./],
  ];
  for (const [options, message] of cases) {
    const r = await command(CSS, options);
    assert.equal(r.code, 2, r.output);
    assert.match(r.output, message);
    assert.match(r.output, /^design-validator: /);
  }
});

test('a `validate` list with an entry that is not a string stops the run and names the key', async () => {
  for (const key of ['include', 'ignore', 'tokenFiles', 'globalStylesheets', 'allowedValues', 'allowedVariables']) {
    const r = await command(CSS, { config: { [key]: ['src/x.css', 1] } });
    assert.equal(r.code, 2, `${key}: ${r.output}`);
    assert.match(r.output, new RegExp(`^design-validator: \`validate\\.${key}\` in \\.uxagent/config\\.json must be a list of strings; it has 1\\.$`));
  }
  let r = await command(CSS, { config: { exemptions: ['src/**'] } });
  assert.equal(r.code, 2);
  assert.match(r.output, /`validate\.exemptions\[0\]` in \.uxagent\/config\.json must be an object with `files`, `rules`, and `why`\./);
  r = await command(CSS, { config: { exemptions: [{ files: [3], rules: ['raw-spacing'], why: 'x' }] } });
  assert.equal(r.code, 2);
  assert.match(r.output, /`validate\.exemptions\[0\]\.files` in \.uxagent\/config\.json must be a list of strings; it has 3\./);
  r = await command(CSS, { config: { allowedGlobalClasses: ['sr-only'] } });
  assert.equal(r.code, 2);
});

test('an exemption that names a rule the validator does not have stops the run and lists the rules', async () => {
  let r = await command(CSS, { config: { exemptions: [{ files: 'src/**', rules: ['raw-spacings'], why: 'x' }] } });
  assert.equal(r.code, 2);
  assert.match(r.output, /Exemption for src\/\*\* lists `raw-spacings`, which is not a rule\. The rules an exemption can name: hardcoded-color, raw-spacing, /);
  for (const rule of DEVIATION_RULES) assert.ok(r.output.includes(rule), rule);
  assert.doesNotMatch(r.output, /unscoped-style|global-component-leak/);

  // The id is written bare; the `ds/` form was never read.
  r = await command(CSS, { config: { exemptions: [{ files: 'src/**', rules: 'ds/raw-spacing', why: 'x' }] } });
  assert.equal(r.code, 2);
  assert.match(r.output, /lists `ds\/raw-spacing`, which is not a rule\. Write it without `ds\/`: `raw-spacing`\./);

  r = await command({ 'src/a.module.css': '.a { margin: 4px }\n' }, { config: { exemptions: [{ files: 'src/**', rules: 'raw-spacing', why: 'x' }] } });
  assert.equal(r.code, 0);
  assert.match(r.output, /0 deviations/);
});

test('globs are read with or without a leading `./`, and with either slash', async () => {
  const files = {
    'src/styles/global.css': 'body { margin: 0 }\nh1 { margin: 0 }\n',
    'src/gen/a.module.css': '.a { color: red }\n',
    'src/gen/A.tsx': 'export const A = () => <div style={{ color: \'red\' }} />;\n',
    'src/legacy/b.module.css': '.b { color: red }\n',
    'src/extra/tokens.css': ':root { --ds-x: 4px; }\n',
    'src/c.module.css': '.c { padding: 2px }\n',
  };
  const proj = makeProject(files, {
    config: {
      include: ['./src/**/*.css'],
      globalStylesheets: ['./src/styles/global.css'],
      ignore: ['**/node_modules/**', './src/gen/**'],
      tokenFiles: ['src/styles/tokens/**/*.css', '.\\src\\extra\\tokens.css'],
      exemptions: [{ files: './src/legacy/**', rules: ['hardcoded-color'], why: 'Old code.' }],
    },
  });
  const r = await proj.run();
  assert.deepEqual(r.scopingErrors, [], 'the global stylesheet is recognized');
  assert.deepEqual(r.deviations.map((d) => `${d.file} ${d.rule}`), ['src/c.module.css raw-spacing']);
  const settings = loadSettings(proj.root);
  assert.deepEqual(settings.globalStylesheets, ['src/styles/global.css']);
  assert.deepEqual(settings.ignore, ['**/node_modules/**', 'src/gen/**']);
  assert.ok(settings.tokenFiles.includes('src/extra/tokens.css'));
  assert.deepEqual(settings.include, ['src/**/*.css']);
  assert.deepEqual(settings.exemptions[0].files, ['src/legacy/**']);
});

test('a backslash that escapes a glob character is left alone', () => {
  const proj = makeProject({}, { config: { ignore: ['src/\\[id\\]/**'] } });
  assert.deepEqual(loadSettings(proj.root).ignore, ['src/\\[id\\]/**']);
});

test('a selector that cannot be parsed stops the run as styles that do not parse, with the file and line', async () => {
  for (const [file, text, where] of [
    ['src/a.module.css', '.ok { margin: 0 }\n.a:: { margin: 0 }\n', 'src/a.module.css:2'],
    ['src/styles/global.css', 'body { margin: 0 }\n\n.a:: { margin: 0 }\n', 'src/styles/global.css:3'],
    ['src/A.svelte', '<div class="a"></div>\n<style>\n.a:: { margin: 0 }\n</style>\n', 'src/A.svelte:3'],
  ]) {
    const r = await command({ [file]: text });
    assert.equal(r.code, 2, r.output);
    assert.match(r.output, /design-validator: some styles could not be parsed\. Fix them \(run `lint`\), then run it again:/);
    assert.ok(r.output.includes(`  ${where}  Cannot parse the selector \`.a::\` (Expected a pseudo-class or pseudo-element.)`), r.output);
    assert.equal(fs.existsSync(r.proj.backlogPath), false, 'nothing is written');
  }
});

test('in an editor, a selector that cannot be parsed is a parse error on the file, not a throw', async () => {
  const proj = makeProject({ 'src/a.module.css': '.a:: { margin: 0 }\n.b { margin: 4px }\n' });
  const file = path.join(proj.root, 'src/a.module.css');
  const { results } = await stylelint.lint({ code: fs.readFileSync(file, 'utf8'), codeFilename: file, config: designSystemConfig({ root: proj.root }), cwd: proj.root });
  assert.equal(results[0].parseErrors.length, 1);
  assert.match(results[0].parseErrors[0].text, /Cannot parse the selector `\.a::`/);
  assert.deepEqual(results[0].warnings.map((w) => `${w.rule}@${w.line}`), ['ds/raw-spacing@2']);
});

test('a setting that changes is seen by a process that is still running', async () => {
  const proj = makeProject({ 'src/a.module.css': '.a { margin: 4px; color: var(--brand); padding: var(--ds-spacing-md) }\n' });
  const first = loadSettings(proj.root);
  assert.equal(loadSettings(proj.root), first, 'nothing changed: the same settings');
  assert.deepEqual(summary((await proj.run()).deviations), ['non-token-variable@1', 'raw-spacing@1']);

  // The config.
  const configPath = path.join(proj.root, '.uxagent/config.json');
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  config.validate.allowedVariables = ['--brand'];
  fs.writeFileSync(configPath, JSON.stringify(config));
  assert.notEqual(loadSettings(proj.root), first);
  assert.deepEqual(summary((await proj.run()).deviations), ['raw-spacing@1']);

  // The usage map.
  proj.write('design-system/token-usage.json', JSON.stringify({ ...USAGE_MAP, groups: USAGE_MAP.groups.map((g) => (g.id === 'spacing' ? { ...g, properties: ['gap'] } : g)) }));
  assert.deepEqual(summary((await proj.run()).deviations), ['raw-spacing@1', 'token-wrong-property@1']);

  // The manifest: gone, then back.
  const manifestPath = path.join(proj.root, 'src/styles/tokens/manifest.json');
  const manifest = fs.readFileSync(manifestPath, 'utf8');
  fs.rmSync(manifestPath);
  assert.equal(loadSettings(proj.root).manifest, undefined);
  fs.writeFileSync(manifestPath, manifest);
  assert.ok(loadSettings(proj.root).manifest);

  // A supplemental stylesheet: added, then changed.
  assert.equal(loadSettings(proj.root).supplementalVariables.has('--glow'), false);
  proj.write('design-system/supplemental/glow.css', '@utility glow { --glow: 1; }\n');
  assert.equal(loadSettings(proj.root).supplementalVariables.has('--glow'), true);
  proj.write('design-system/supplemental/glow.css', '@utility glow { --glow: 1; --glow-size: 2px; }\n');
  assert.equal(loadSettings(proj.root).supplementalVariables.has('--glow-size'), true);

  // A config that stops parsing is an error again, not the old settings.
  fs.writeFileSync(configPath, '{ nope');
  assert.throws(() => loadSettings(proj.root), /Could not read/);
});

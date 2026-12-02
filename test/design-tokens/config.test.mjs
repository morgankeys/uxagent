// The token script reads its defaults from .uxagent/config.json, lets options win, and
// still works from options alone outside a project.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeProject, makeZip, sampleExports, token } from './helpers.mjs';

// A config file; `extra` holds the keys a test sets.
const config = (extra = {}) => JSON.stringify({ version: 2, ...extra }, null, 2);

// A project with a config, and the sample exports in `folder`.
function configured(extra = {}, folder = 'design-system/tokens') {
  const p = makeProject({}, { usageMap: null });
  p.write('.uxagent/config.json', config(extra));
  for (const [name, files] of Object.entries(sampleExports())) p.write(`${folder}/${name}`, makeZip(files));
  return p;
}

test('with no settings, a project config gives the stock folder, stylesheet, and manifest', async () => {
  const p = configured();
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.ok(p.exists('design-system/tokens/tokens.css'));
  assert.ok(p.exists('design-system/tokens/manifest.json'));
  assert.match(p.read('design-system/tokens/tokens.css'), /--ds-color-primary:/);
  // The namespace is not written down yet, and the run says so.
  assert.match(r.out, /`tokens\.namespace` in \.uxagent\/config\.json is not set/);
});

test('the config moves the tokens folder, the stylesheet, the manifest, and the namespace', async () => {
  const p = configured(
    { paths: { designSystem: 'docs/ds' }, tokens: { namespace: 'acme', css: 'src/styles/tokens.css' }, validate: { manifest: 'src/styles/manifest.json' } },
    'docs/ds/tokens',
  );
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(p.read('src/styles/tokens.css'), /--acme-color-primary:/);
  assert.ok(JSON.parse(p.read('src/styles/manifest.json'))['--acme-spacing-md']);
  assert.ok(p.exists('docs/ds/tokens/unpacked/Scheme/Dark.tokens.json'));
  assert.equal(p.exists('design-system'), false, 'nothing is written at the default places');
  assert.doesNotMatch(r.out, /is not set/);
});

test('the config is found from a folder inside the project, and paths stay relative to the project root', async () => {
  const p = configured({ tokens: { css: 'src/tokens.css' } });
  p.write('src/deep/.keep', '');
  const r = await p.run([], { cwd: `${p.root}/src/deep` });
  assert.equal(r.code, 0, r.err);
  assert.ok(p.exists('src/tokens.css'));
  assert.ok(p.exists('design-system/tokens/manifest.json'));
});

test('options win over the config', async () => {
  const p = configured({ tokens: { namespace: 'acme', css: 'src/tokens.css' }, validate: { manifest: 'src/manifest.json' } });
  for (const [name, files] of Object.entries(sampleExports())) p.write(`figma/${name}`, makeZip(files));
  const r = await p.run(['--tokens', 'figma', '--out', 'out/t.css', '--manifest', 'out/m.json', '--namespace', 'zz']);
  assert.equal(r.code, 0, r.err);
  assert.match(p.read('out/t.css'), /--zz-color-primary:/);
  assert.ok(JSON.parse(p.read('out/m.json'))['--zz-spacing-md']);
  assert.ok(p.exists('figma/unpacked/Scheme/Light.tokens.json'));
  assert.equal(p.exists('src/tokens.css'), false);
  assert.equal(p.exists('src/manifest.json'), false);
  // The validator reads the config, so a run that disagrees with it says so.
  assert.match(r.err, /namespace zz, but `tokens\.namespace` in \.uxagent\/config\.json is acme/);
});

test('settings under `tokens` in the config shape the build', async () => {
  const p = configured({
    tokens: {
      namespace: 'acme',
      collections: { Scheme: { defaultMode: 'Light', modes: { Dark: '[data-theme="dark"]' }, exclude: ['Color/Scrim'] } },
    },
  });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  const css = p.read('design-system/tokens/tokens.css');
  assert.match(css, /\[data-theme="dark"\] \{/);
  assert.doesNotMatch(css, /--acme-color-scrim/);
  assert.match(r.out, /1 left out by the settings/);
});

test('a bad setting under `tokens` stops the run and says where it is', async () => {
  const p = configured({ tokens: { namespace: 'acme', collections: { Scheme: { moddes: {} } } } });
  const r = await p.run();
  assert.equal(r.code, 2);
  assert.match(r.err, /`tokens` in \.uxagent\/config\.json: collections\.Scheme: unknown key moddes/);
  assert.equal(p.exists('design-system/tokens/tokens.css'), false);
});

test('--settings replaces the config settings, and the namespace stays the config\'s', async () => {
  const p = configured({ tokens: { namespace: 'acme', collections: { Scheme: { exclude: ['Color/Scrim'] } } } });
  p.write('try.json', JSON.stringify({ collections: { Scheme: { modes: { Dark: '[data-x="dark"]' } } } }));
  const r = await p.run(['--settings', 'try.json']);
  assert.equal(r.code, 0, r.err);
  const css = p.read('design-system/tokens/tokens.css');
  assert.match(css, /\[data-x="dark"\] \{/);
  assert.match(css, /--acme-color-scrim:/, 'the config exclude no longer applies');
  assert.match(css, /--acme-color-primary:/);
});

test('a config the loader refuses stops the run with its message', async () => {
  const p = makeProject({}, { usageMap: null });
  p.write('.uxagent/config.json', JSON.stringify({ version: 1 }));
  const r = await p.run();
  assert.equal(r.code, 2);
  assert.match(r.err, /design-tokens: .*version/);
});

test('outside a project it works from options and the stock defaults, and says what is missing', async () => {
  const p = makeProject(sampleExports(), { usageMap: null });
  const r = await p.run(['--namespace', 'acme']);
  assert.equal(r.code, 0, r.err);
  assert.match(p.read('design-system/tokens/tokens.css'), /--acme-color-primary:/);
  assert.match(r.out, /no \.uxagent\/config\.json was found/);
  assert.match(r.out, /npx uxagent setup/);
});

test('rename-namespace takes each app\'s folder from the config when none are named', async () => {
  const p = configured({ tokens: { namespace: 'ds' }, apps: [{ name: 'web', path: 'web' }, { name: 'admin', path: 'apps/admin' }] });
  p.write('web/a.css', '.a { color: var(--old-color); }\n');
  p.write('apps/admin/b.css', '.b { color: var(--old-color); }\n');
  p.write('other/c.css', '.c { color: var(--old-color); }\n');
  let r = await p.run(['rename-namespace', '--from', 'old', '--to', 'ds', '--dry-run']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Would change 2 names from --old- to --ds- in 2 files/);
  assert.match(p.read('web/a.css'), /--old-color/);
  r = await p.run(['rename-namespace', '--from', 'old', '--to', 'ds']);
  assert.match(p.read('web/a.css'), /--ds-color/);
  assert.match(p.read('apps/admin/b.css'), /--ds-color/);
  assert.match(p.read('other/c.css'), /--old-color/, 'a folder that is not an app is left alone');
  assert.match(r.out, /`tokens\.namespace` in \.uxagent\/config\.json is already ds/);
  assert.doesNotMatch(r.out, /usage map|token-usage/);
});

test('rename-namespace: folders named on the command line win, and with no app it still covers the docs', async () => {
  const p = configured({ tokens: { namespace: 'acme' }, apps: [{ name: 'web', path: 'web' }] });
  p.write('web/a.css', '.a { color: var(--old-color); }\n');
  p.write('lib/b.css', '.b { color: var(--old-color); }\n');
  let r = await p.run(['rename-namespace', '--from', 'old', '--to', 'ds', 'lib']);
  assert.equal(r.code, 0, r.err);
  assert.match(p.read('lib/b.css'), /--ds-color/);
  assert.match(p.read('web/a.css'), /--old-color/);
  assert.match(r.out, /Set `tokens\.namespace` in \.uxagent\/config\.json to ds/);

  // No app yet: the design-system folder is still there to rewrite.
  const none = configured({ apps: [] });
  none.write('design-system/guidelines/color.md', 'Use `--old-color-primary`.\n');
  r = await none.run(['rename-namespace', '--from', 'old', '--to', 'ds']);
  assert.equal(r.code, 0, r.err);
  assert.match(none.read('design-system/guidelines/color.md'), /`--ds-color-primary`/);

  // Nothing at all to default to: the folders must be named.
  const bare = makeProject({}, { usageMap: null });
  bare.write('.uxagent/config.json', config({ apps: [], paths: { designSystem: 'ds-docs', ux: 'ux-docs' } }));
  r = await bare.run(['rename-namespace', '--from', 'old', '--to', 'ds']);
  assert.equal(r.code, 2);
  assert.match(r.err, /Name the folders to rewrite: `apps` in \.uxagent\/config\.json lists no app yet, and there is no design-system or UX folder/);
});

test('the namespace-changed message points at the config, not the usage map', async () => {
  const p = configured({ tokens: { namespace: 'acme' } });
  assert.equal((await p.run()).code, 0);
  p.write('.uxagent/config.json', config({ tokens: { namespace: 'ds' } }));
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(r.err, /rename-namespace --from acme --to ds --dry-run\n/);
  assert.doesNotMatch(r.err, /usage map|token-usage/);
});

test('review reads the usage map and guidelines where the config puts them', async () => {
  const p = makeProject({}, { usageMap: null });
  p.write('.uxagent/config.json', config({ paths: { designSystem: 'docs/ds' }, tokens: { namespace: 'ds' } }));
  for (const [name, files] of Object.entries(sampleExports())) p.write(`docs/ds/tokens/${name}`, makeZip(files));
  p.write('docs/ds/token-usage.json', JSON.stringify({ groups: [{ id: 'color', match: 'color-*' }] }));
  p.initGit();
  assert.equal((await p.run()).code, 0);
  p.write('src/a.css', '.a { color: var(--ds-color-on-primary); }\n');
  p.commit('baseline');
  p.git('checkout', '-q', '-b', 'feature');
  p.write('docs/ds/token-usage.json', JSON.stringify({ groups: [{ id: 'on-color', match: 'color-on-{role}', properties: ['color'] }, { id: 'color', match: 'color-*' }] }));
  p.write('docs/ds/guidelines/shape.md', 'Use `--ds-shape-corner-small`.\n');
  p.commit('map and guideline');
  const r = await p.run(['review', '--json']);
  assert.equal(r.code, 0, r.err);
  const out = JSON.parse(r.out);
  assert.deepEqual(out.changes['--ds-color-on-primary'], ['usage-map group changed: color → on-color']);
  assert.deepEqual(out.changes['--ds-shape-corner-small'], ['named in changed guideline docs/ds/guidelines/shape.md']);
});

test('a web name with another prefix gets the configured namespace, with the prefix set in the config', async () => {
  const p = makeProject({}, { usageMap: null });
  p.write('.uxagent/config.json', config({ tokens: { namespace: 'acme', webNamePrefix: 'other' } }));
  p.write('design-system/tokens/Space.zip', makeZip({
    'Baseline.tokens.json': JSON.stringify({ Spacing: { Md: token('number', 16, { web: 'var(--other-spacing-md)' }), Lg: token('number', 24, { web: 'var(--other-spacing-lg)' }) } }),
  }));
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(p.read('design-system/tokens/tokens.css'), /--acme-spacing-md: 16px/);
});

test('rename-namespace with no folders named carries the prefix through the docs too, and leaves what is rebuilt', async () => {
  const p = configured({ tokens: { namespace: 'ds' }, apps: [{ name: 'web', path: 'web' }] });
  p.write('web/a.css', '.a { color: var(--old-color); }\n');
  p.write('design-system/guidelines/color.md', 'Use `--old-color-primary` for the main action.\n');
  p.write('design-system/deviations-backlog.md', '- **L2 · token-unclassified** — `--old-misc` has no group.\n  - Rationale: kept on purpose\n');
  p.write('design-system/token-usage-review.md', '- **`--old-color-primary` in `background-color`** (`.badge`)\n');
  p.write('ux/content/guidelines.md', 'Errors use `--old-color-error`.\n');
  // Rebuilt or regenerated, so never rewritten: the token folder and the export folder.
  p.write('design-system/tokens/unpacked/Color/Light.tokens.json', '{ "note": "var(--old-color)" }\n');
  p.write('design-system/tokens/README.md', 'Tokens look like `--old-color`.\n');
  p.write('design-system/export/DESIGN.md', 'Primary is `--old-color-primary`.\n');
  const r = await p.run(['rename-namespace', '--from', 'old', '--to', 'ds']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Changed 5 names from --old- to --ds- in 5 files/);
  assert.match(p.read('design-system/guidelines/color.md'), /`--ds-color-primary`/);
  assert.match(p.read('design-system/deviations-backlog.md'), /`--ds-misc` has no group\.\n {2}- Rationale: kept on purpose/);
  assert.match(p.read('design-system/token-usage-review.md'), /`--ds-color-primary`/);
  assert.match(p.read('ux/content/guidelines.md'), /`--ds-color-error`/);
  assert.match(p.read('design-system/tokens/unpacked/Color/Light.tokens.json'), /--old-color/);
  assert.match(p.read('design-system/tokens/README.md'), /--old-color/);
  assert.match(p.read('design-system/export/DESIGN.md'), /--old-color-primary/);
  assert.match(r.out, /4\. If the design system was exported, export it again: npx uxagent design-export/);

  // Naming folders keeps it to those.
  p.write('web/b.css', '.b { color: var(--older-x); margin: var(--ds-space); }\n');
  const only = await p.run(['rename-namespace', '--from', 'ds', '--to', 'acme', '--dry-run', 'web']);
  assert.match(only.out, /Would change 2 names from --ds- to --acme- in 2 files/);
});

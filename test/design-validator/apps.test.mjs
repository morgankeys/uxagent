// The validator covers every app in the config, or one with `--app <name>`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cli } from '../../scripts/design-validator/index.mjs';
import { makeProject, summary } from './helpers.mjs';

const svelte = (css, markup = '<div class="card"></div>') => `${markup}\n<style>\n${css}\n</style>\n`;

const APPS = [
  { name: 'web', path: 'apps/web' },
  { name: 'docs', path: 'apps/docs' },
];
const FILES = {
  'apps/web/Card.svelte': svelte('.a { padding: 20px; }'),
  'apps/web/Page.tsx': "import { Button } from '@mui/material';\nexport default () => <Button />;\n",
  'apps/docs/Note.svelte': svelte('.a { color: #fff; }'),
  // Under no app: never checked.
  'src/Stray.svelte': svelte('.a { padding: 20px; }'),
};
// No `include`: the default covers each app's folder.
const twoApps = (files = FILES, config = {}) => makeProject(files, { config: { include: null, ...config }, root: { apps: APPS } });

test('a config with two apps validates both', async () => {
  const proj = twoApps();
  const r = await proj.run();
  assert.equal(r.code, 0);
  assert.deepEqual(r.deviations.map((d) => `${d.file} ${d.rule}`).sort(), [
    'apps/docs/Note.svelte hardcoded-color',
    'apps/web/Card.svelte raw-spacing',
    'apps/web/Page.tsx third-party-component',
  ]);
  assert.deepEqual(r.unregistered.map((u) => u.file).sort(), ['apps/docs/Note.svelte', 'apps/web/Card.svelte', 'apps/web/Page.tsx']);
  assert.doesNotMatch(proj.backlog(), /Stray/);
});

test('--app checks one app and keeps the other apps\' backlog entries and rationale', async () => {
  const proj = twoApps();
  await proj.run();
  // A person explains the docs deviation; then web is fixed and checked on its own.
  proj.write('design-system/deviations-backlog.md', proj.backlog().replace(
    /(hardcoded-color\*\* — [^\n]*\n {2}- Rationale: )[^\n]*/,
    '$1White on the brand photo; no token yet.',
  ));
  proj.write('apps/web/Card.svelte', svelte('.a { padding: var(--ds-spacing-md); }'));
  const r = await proj.run({ app: 'web' });
  assert.equal(r.code, 0);
  assert.deepEqual(r.deviations.map((d) => `${d.file} ${d.rule}`), ['apps/web/Page.tsx third-party-component']);
  assert.deepEqual(r.unregistered.map((u) => u.file).sort(), ['apps/web/Card.svelte', 'apps/web/Page.tsx']);
  assert.match(r.output, /1 deviation in the app `web`\./);
  assert.match(r.output, /Entries for files outside that app were kept/);
  const backlog = proj.backlog();
  assert.doesNotMatch(backlog, /raw-spacing/);
  assert.match(backlog, /### `apps\/docs\/Note\.svelte`\n\n- \*\*L\d+ · hardcoded-color\*\* — [^\n]*\n {2}- Rationale: White on the brand photo; no token yet\./);
  assert.match(backlog, /^2 deviations\.$/m);

  // A full run afterwards agrees with what the two partial views add up to.
  const full = await proj.run();
  assert.equal(full.changed, false);
});

test('--app with an explicit validate.include still reports only that app', async () => {
  const proj = twoApps(FILES, { include: ['apps/**/*.{css,svelte}'] });
  const r = await proj.run({ app: 'docs' });
  assert.deepEqual(summary(r.deviations), ['hardcoded-color@3']);
  assert.deepEqual(r.deviations.map((d) => d.file), ['apps/docs/Note.svelte']);
});

test('--strict with --app fails only on that app\'s deviations', async () => {
  const proj = twoApps({ 'apps/web/Card.svelte': svelte('.a { padding: 20px; }'), 'apps/docs/Note.svelte': svelte('.a { margin: 0; }') });
  const opts = { cwd: proj.root, log: () => {} };
  assert.equal(await cli(['--strict', '--app', 'docs'], opts), 0);
  assert.equal(await cli(['--strict', '--app=web'], opts), 1);
  assert.equal(await cli(['--strict'], opts), 1);
});

test('an app name that is not in the config stops validate and lists the apps', async () => {
  const proj = twoApps();
  const r = await proj.run({ app: 'site' });
  assert.equal(r.code, 2);
  assert.match(r.output, /No app is named `site` in \.uxagent\/config\.json\. The apps are: web, docs\./);
  const lines = [];
  assert.equal(await cli(['--app'], { cwd: proj.root, log: (l) => lines.push(l) }), 2);
  assert.match(lines.join('\n'), /--app needs the name of an app/);
});

test('with one app, --app is not needed, and naming it changes nothing', async () => {
  const proj = makeProject({ 'src/lib/A.svelte': svelte('.a { padding: 20px; }') });
  const all = await proj.run();
  const named = await proj.run({ app: 'app' });
  assert.deepEqual(named.deviations, all.deviations);
  assert.equal(named.changed, false);
});

test('a config with no app yet has nothing to check and says so', async () => {
  const proj = makeProject({ 'src/lib/A.svelte': svelte('.a { padding: 20px; }') }, { config: { include: null }, root: { apps: [] } });
  const r = await proj.run();
  assert.equal(r.code, 0);
  assert.deepEqual(r.deviations, []);
  assert.match(r.output, /No app is recorded in `apps`/);
});

test('a prototype workspace with no prototype yet is told to create one', async () => {
  const proj = makeProject({}, { config: { include: null }, root: { mode: 'prototype', apps: [] } });
  const r = await proj.run();
  assert.equal(r.code, 0);
  assert.match(r.output, /This workspace has no prototype yet, so there was no code to check\. Create one with `npx uxagent stack-setup`\./);
  assert.doesNotMatch(r.output, /No app is recorded/);
});

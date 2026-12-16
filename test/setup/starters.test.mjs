// Starter design systems in setup: the question, `--starter`, what applying one records and
// writes, and that it is applied once. These tests use small starters of their own, in a
// temp folder, not the package's.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { loadConfig } from '../../src/config/load.mjs';
import { listStarters } from '../../src/setup/starters.mjs';
import { exists, read, readJson, remove, setup, snapshot, tempRepo, write } from './helpers.mjs';

const VERSION = JSON.parse(fs.readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).version;

// A folder of starters. Each is { name: { manifest fields..., files: { seed path: content } } }.
function startersDir(starters) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-starters-')));
  for (const [name, { files = {}, ...manifest }] of Object.entries(starters)) {
    const folder = path.join(dir, name);
    fs.mkdirSync(folder, { recursive: true });
    const full = { name, title: name, summary: `The ${name} starter.`, ...manifest };
    if (Object.keys(files).length) full.seeds = 'seeds/';
    fs.writeFileSync(path.join(folder, 'starter.json'), JSON.stringify(full));
    for (const [rel, content] of Object.entries(files)) write(path.join(folder, 'seeds'), rel, content);
  }
  return dir;
}

const TINY = {
  title: 'Tiny',
  summary: 'A tiny design system for tests.',
  config: {
    tokens: { namespace: 'tiny', collections: { Theme: { modes: { Dark: '.dark' } } } },
    validate: { components: { allow: ['tiny-icons'] } },
  },
  files: {
    'design-system/starter.md': '# Starter: Tiny\n',
    'design-system/README.md': '# Tiny design system\n',
    'design-system/guidelines/color.md': '# Colour, the Tiny way\n',
  },
};
const STARTERS = startersDir({ tiny: TINY, other: { title: 'Other', summary: 'Another one.' } });
const opts = { starters: STARTERS, starter: null };

test('a bare folder is asked about a starter, with every starter in the package and none, and no default', async () => {
  const root = tempRepo();
  const { code, out } = await setup(root, ['--mode', 'production'], opts);
  assert.equal(code, 3);
  assert.match(out, /^Question: Do you want to start from a starter design system\?/m);
  assert.match(out, /^ {2}other +Other: Another one\.$/m);
  assert.match(out, /^ {2}tiny +Tiny: A tiny design system for tests\.$/m);
  assert.match(out, /^ {2}none +No starter\./m);
  assert.match(out, /^ {2}Answer with: --starter <other\|tiny\|none>$/m);
  assert.deepEqual(fs.readdirSync(root), ['node_modules'], 'nothing was written (the link is the test\'s install)');

  // Prototype mode asks it too.
  const prototype = await setup(tempRepo(), ['--mode', 'prototype'], opts);
  assert.equal(prototype.code, 3);
  assert.match(prototype.out, /Answer with: --starter <other\|tiny\|none>/);
});

test('choosing a starter records it, fills in its settings, and seeds its files in place of setup\'s own', async () => {
  const root = tempRepo();
  const { code, out } = await setup(root, ['--mode', 'production', '--starter', 'tiny'], opts);
  assert.equal(code, 0, out);
  const raw = readJson(root, '.uxagent/config.json');
  assert.deepEqual(raw.starter, { name: 'tiny', version: VERSION });
  assert.equal(raw.tokens.namespace, 'tiny');
  assert.deepEqual(raw.tokens.collections, { Theme: { modes: { Dark: '.dark' } } });
  assert.deepEqual(raw.validate.components.allow, ['tiny-icons']);
  assert.deepEqual(loadConfig({ root }).starter, { name: 'tiny', version: VERSION, stack: null });

  assert.equal(read(root, 'design-system/starter.md'), '# Starter: Tiny\n');
  assert.equal(read(root, 'design-system/README.md'), '# Tiny design system\n', 'the starter\'s version of a standard seed');
  assert.equal(read(root, 'design-system/guidelines/color.md'), '# Colour, the Tiny way\n');
  assert.ok(exists(root, 'design-system/guidelines/typography.md'), 'setup\'s other seeds still arrive');
  assert.ok(readJson(root, '.uxagent/lock.json').seeded.includes('design-system/starter.md'));
  assert.match(out, /^Started the design system from the Tiny starter\. Its files are this project's now/m);

  // In Prototype mode it is the same starter.
  const workspace = tempRepo();
  const proto = await setup(workspace, ['--mode', 'prototype', '--starter', 'tiny'], opts);
  assert.equal(proto.code, 0, proto.out);
  assert.equal(readJson(workspace, '.uxagent/config.json').starter.name, 'tiny');
  assert.equal(read(workspace, 'design-system/starter.md'), '# Starter: Tiny\n');
});

test('none changes nothing: the project is set up as it was before there were starters', async () => {
  const withNone = tempRepo();
  const withOld = tempRepo();
  assert.equal((await setup(withNone, ['--mode', 'production', '--starter', 'none'], opts)).code, 0);
  assert.equal((await setup(withOld, ['--mode', 'production'], { starters: startersDir({}) })).code, 0, 'with no starters there is no question');
  assert.equal(readJson(withNone, '.uxagent/config.json').starter, undefined);
  const strip = (snap) => Object.fromEntries(Object.entries(snap).filter(([rel]) => !rel.startsWith('node_modules')));
  assert.deepEqual(Object.keys(strip(snapshot(withNone))).sort(), Object.keys(strip(snapshot(withOld))).sort());
});

test('a starter is applied once: later runs and updates never write it again, and --starter is refused', async () => {
  const root = tempRepo();
  await setup(root, ['--mode', 'production', '--starter', 'tiny'], opts);
  write(root, 'design-system/starter.md', '# Ours now\n');
  remove(root, 'design-system/guidelines/color.md');

  const again = await setup(root, [], opts);
  assert.equal(again.code, 0, again.out);
  assert.equal(read(root, 'design-system/starter.md'), '# Ours now\n');
  assert.ok(!exists(root, 'design-system/guidelines/color.md'), 'a starter file the project deleted stays deleted');
  assert.doesNotMatch(again.out, /Started the design system/);

  const before = snapshot(root);
  for (const name of ['tiny', 'other']) {
    const refused = await setup(root, ['--starter', name], opts);
    assert.equal(refused.code, 2);
    assert.match(refused.err, /This project already has a design system: it was started from the `tiny` starter\. A starter is only applied to a project that has none, and only once\. Nothing was changed\./);
  }
  assert.deepEqual(snapshot(root), before);
  assert.equal((await setup(root, ['--starter', 'none'], opts)).code, 0, '`none` asks for nothing');
  assert.equal((await setup(root, ['--check'], opts)).code, 0);
});

test('a later run can apply a starter to a project with no design system, filling in only what the project has not set', async () => {
  const root = tempRepo();
  await setup(root, ['--mode', 'production', '--starter', 'none'], opts);
  const raw = readJson(root, '.uxagent/config.json');
  raw.tokens.namespace = 'acme';
  raw.validate.components.allow = ['acme-ui'];
  write(root, '.uxagent/config.json', `${JSON.stringify(raw, null, 2)}\n`);
  const readme = read(root, 'design-system/README.md');

  const { code, out } = await setup(root, ['--starter', 'tiny'], opts);
  assert.equal(code, 0, out);
  const after = readJson(root, '.uxagent/config.json');
  assert.deepEqual(after.starter, { name: 'tiny', version: VERSION });
  assert.equal(after.tokens.namespace, 'acme', 'the project\'s value wins');
  assert.deepEqual(after.tokens.collections, { Theme: { modes: { Dark: '.dark' } } });
  assert.deepEqual(after.validate.components.allow, ['acme-ui', 'tiny-icons'], 'a list is added to');
  assert.match(out, /^ {2}Updated \.uxagent\/config\.json$/m);
  assert.match(out, /^ {2}Kept this project's `tokens\.namespace` \("acme"\)\. The starter would set "tiny"\.$/m);

  // Files that were already there are left alone, and said so.
  assert.equal(read(root, 'design-system/README.md'), readme);
  assert.equal(read(root, 'design-system/starter.md'), '# Starter: Tiny\n');
  assert.match(out, /^ {2}design-system\/README\.md: the Tiny starter has its own version, but a file was already here, and setup never writes over it\.$/m);
});

test('a project with tokens already has a design system, so a starter is refused', async () => {
  const root = tempRepo();
  await setup(root, ['--mode', 'production', '--starter', 'none'], opts);
  write(root, 'design-system/tokens/Brand.zip', 'zip');
  const before = snapshot(root);
  const { code, err } = await setup(root, ['--starter', 'tiny'], opts);
  assert.equal(code, 2);
  assert.match(err, /it has tokens in design-system\/tokens\//);
  assert.deepEqual(snapshot(root), before);
});

test('an existing codebase is never asked, but --starter works there and leaves the project\'s files alone', async () => {
  const files = { 'src/app.css': '.a { color: red; }\n', 'design-system/guidelines/color.md': '# Our colour\n' };
  const asked = tempRepo(files);
  const quiet = await setup(asked, [], { ...opts, packages: 'skip' });
  assert.doesNotMatch(quiet.out + quiet.err, /starter/i);

  const root = tempRepo(files);
  const { code, out } = await setup(root, ['--design-system', 'ds', '--starter', 'tiny'], opts);
  assert.equal(code, 0, out);
  assert.equal(read(root, 'design-system/guidelines/color.md'), '# Our colour\n');
  assert.equal(read(root, 'ds/guidelines/color.md'), '# Colour, the Tiny way\n', 'seeds follow paths.designSystem');
  assert.equal(read(root, 'ds/starter.md'), '# Starter: Tiny\n');
});

test('an unknown starter is named with the ones there are, and nothing is written', async () => {
  const root = tempRepo();
  const { code, out, err } = await setup(root, ['--mode', 'production', '--starter', 'material'], opts);
  assert.equal(code, 2);
  assert.match(out + err, /`--starter` takes `other` or `tiny` or `none`, not `material`\./);
  assert.deepEqual(fs.readdirSync(root), ['node_modules']);
});

test('a starter.json that is not as described stops setup with what is wrong', () => {
  assert.throws(() => listStarters(startersDir({ odd: { name: 'even' } })), /starters\/odd\/starter\.json: `name` must be `odd`/);
  assert.throws(() => listStarters(startersDir({ bad: { summary: '' } })), /`summary` must be text/);
  assert.throws(() => listStarters(startersDir({ sneaky: { config: { starter: { name: 'x' } } } })), /must not set `starter`/);
  assert.deepEqual(listStarters(path.join(os.tmpdir(), 'no-such-starters')), []);
});

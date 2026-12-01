import { test } from 'node:test';
import assert from 'node:assert/strict';
import { color, makeProject, makeZip, sampleExports, token } from './helpers.mjs';
import { blocks, matcher } from '../../scripts/design-tokens/review.mjs';

const USAGE_MAP = { namespace: 'ds', groups: [{ id: 'color', match: 'color-*' }] };

// A committed project on `main` with token CSS, source files, and a guideline, then a
// `feature` branch to change things on.
async function baseline() {
  const p = makeProject(sampleExports(), { usageMap: USAGE_MAP });
  p.initGit();
  assert.equal((await p.run()).code, 0);
  p.write('src/a.css', [
    '.a {', //                                  1
    '  background: var(--ds-color-surface);', // 2
    '  color: var(--ds-color-on-primary);', //   3
    '}', //                                     4
    '.b {', //                                  5
    '  gap: var(--ds-spacing-md);', //          6
    '}', //                                     7
    '.c { background: var(--ds-color-scrim); }', // 8
    '',
  ].join('\n'));
  p.write('src/Card.svelte', '<div class="card">Hi</div>\n<style>\n  .card { padding: var(--ds-spacing-md); }\n</style>\n');
  p.write('src/Other.svelte', [
    '<p>Text</p>', //                                        1
    '<style>', //                                            2
    '  p { color: var(--ds-color-on-primary); }', //         3
    '  .x {', //                                             4
    '    border-radius: var(--ds-shape-corner-small);', //   5
    '  }', //                                                6
    '</style>', //                                           7
    '',
  ].join('\n'));
  p.write('design-system/guidelines/shape.md', '# Shape\n\nCorners.\n');
  p.commit('baseline');
  p.git('checkout', '-q', '-b', 'feature');
  return p;
}

const review = async (p, args = []) => {
  const r = await p.run(['review', '--json', ...args]);
  assert.equal(r.code, 0, r.err);
  return JSON.parse(r.out);
};
const uses = (list) => list.map((u) => `${u.file}:${u.line} ${u.token}`).sort();

test('no changes: nothing to review', async () => {
  const p = await baseline();
  const r = await p.run(['review']);
  assert.equal(r.code, 0);
  assert.match(r.out, /Token review scope: changes since main/);
  assert.match(r.out, /Nothing to review/);
});

test('changed uses: the whole rule block a change touches, and nothing else in a style file', async () => {
  const p = await baseline();
  p.write('src/a.css', p.read('src/a.css').replace('  color: var(--ds-color-on-primary);', '  color: var(--ds-color-on-primary);\n  margin: 0;'));
  p.commit('touch .a');
  const r = await review(p);
  assert.deepEqual(uses(r.changedUses), ['src/a.css:2 --ds-color-surface', 'src/a.css:3 --ds-color-on-primary']);
  assert.deepEqual(r.changes, {});
});

test('changed uses: a markup change puts the whole component in scope; a style change only its block', async () => {
  const p = await baseline();
  p.write('src/Card.svelte', p.read('src/Card.svelte').replace('Hi', 'Hello'));
  p.write('src/Other.svelte', p.read('src/Other.svelte').replace('border-radius', 'border-top-left-radius'));
  // Uncommitted on purpose: the working tree is in scope.
  const r = await review(p);
  assert.deepEqual(uses(r.changedUses), ['src/Card.svelte:3 --ds-spacing-md', 'src/Other.svelte:5 --ds-shape-corner-small']);
});

test('untracked files are changed in full', async () => {
  const p = await baseline();
  p.write('src/new.css', '.n { color: var(--ds-color-primary); }\n');
  const r = await review(p);
  assert.deepEqual(uses(r.changedUses), ['src/new.css:1 --ds-color-primary']);
});

test('changed tokens: every use of a token whose value, description, or scopes changed, and removed tokens still in use', async () => {
  const p = await baseline();
  const ex = sampleExports();
  const light = JSON.parse(ex['Scheme.zip']['Light.tokens.json']);
  const dark = JSON.parse(ex['Scheme.zip']['Dark.tokens.json']);
  for (const mode of [light, dark]) {
    mode.Color['On Primary'].$description = 'Text on primary only.';
    delete mode.Color.Scrim;
  }
  light.Color.Surface = token('color', color(0.996, 0.969, 1, 0.9));
  const sizes = JSON.parse(ex['Sizes.zip']['Baseline.tokens.json']);
  sizes.Shape.Corner.Small.$extensions['com.figma.scopes'] = ['ALL_SCOPES'];
  p.write('design-system/tokens/Scheme.zip', makeZip({ 'Light.tokens.json': JSON.stringify(light), 'Dark.tokens.json': JSON.stringify(dark) }));
  p.write('design-system/tokens/Sizes.zip', makeZip({ 'Baseline.tokens.json': JSON.stringify(sizes) }));
  assert.equal((await p.run()).code, 0);

  const r = await review(p);
  assert.deepEqual(r.changes['--ds-color-on-primary'], ['description changed']);
  assert.deepEqual(r.changes['--ds-color-scrim'], ['removed']);
  assert.deepEqual(r.changes['--ds-color-surface'], ['value changed in Light: #FEF7FF → rgb(254 247 255 / 0.9)']);
  assert.deepEqual(r.changes['--ds-shape-corner-small'], ['scopes changed: CORNER_RADIUS → ALL_SCOPES']);
  assert.equal(r.changes['--ds-spacing-md'], undefined);
  assert.deepEqual(uses(r.changedTokenUses), [
    'src/Other.svelte:3 --ds-color-on-primary',
    'src/Other.svelte:5 --ds-shape-corner-small',
    'src/a.css:2 --ds-color-surface',
    'src/a.css:3 --ds-color-on-primary',
    'src/a.css:8 --ds-color-scrim',
  ]);
  assert.deepEqual(r.removedButUsed, ['--ds-color-scrim']);
  // The generated CSS and manifest are not "uses".
  assert.ok(!r.changedUses.some((u) => u.file.startsWith('design-system/tokens/')));

  const text = await p.run(['review']);
  assert.match(text.out, /Removed tokens still in use \(these break\): --ds-color-scrim/);
  assert.match(text.out, /--ds-color-surface: value changed in Light/);
});

test('changed tokens: a usage-map group change and a guideline that names a token', async () => {
  const p = await baseline();
  p.write('design-system/token-usage.json', JSON.stringify({
    ...USAGE_MAP,
    groups: [{ id: 'on-color', match: 'color-on-{role}', properties: ['color'] }, ...USAGE_MAP.groups],
  }));
  p.write('design-system/guidelines/shape.md', '# Shape\n\nUse `--ds-shape-corner-small` for cards.\n');
  p.commit('map and guideline');
  const r = await review(p);
  assert.deepEqual(r.changes['--ds-color-on-primary'], ['usage-map group changed: color → on-color']);
  assert.deepEqual(r.changes['--ds-shape-corner-small'], ['named in changed guideline design-system/guidelines/shape.md']);
  assert.equal(r.changes['--ds-color-primary'], undefined, 'a token whose group did not change is not listed');
});

test('--since picks the base; a ref that does not exist stops it with exit 2', async () => {
  const p = await baseline();
  p.git('tag', 'v1');
  p.write('src/a.css', p.read('src/a.css').replace('gap:', 'row-gap:'));
  p.commit('after tag');
  assert.deepEqual(uses((await review(p, ['--since', 'v1'])).changedUses), ['src/a.css:6 --ds-spacing-md']);
  assert.deepEqual((await review(p, ['--since', 'HEAD'])).changedUses, []);
  const r = await p.run(['review', '--since', 'nope']);
  assert.equal(r.code, 2);
  assert.match(r.err, /`nope` is not a branch, tag, or commit/);
});

test('outside a git repository it says so', async () => {
  const p = makeProject(sampleExports(), { usageMap: USAGE_MAP });
  const r = await p.run(['review']);
  assert.equal(r.code, 2);
  assert.match(r.err, /not inside a git repository/);
});

test('helpers: rule blocks skip comments and strings; usage-map patterns', () => {
  assert.deepEqual(blocks('.a {\n  /* { */\n  content: "}";\n}\n@media x {\n  .b { }\n}\n'), [
    { start: 1, end: 4 },
    { start: 6, end: 6 },
    { start: 5, end: 7 },
  ]);
  assert.ok(matcher('color-on-{role}').test('color-on-primary-container'));
  assert.ok(!matcher('color-on-{role}').test('color-primary'));
  assert.ok(matcher('ref-*').test('ref-palette-primary-40'));
});

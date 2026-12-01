// `style-partial`: a compound style from design-system/tokens/styles.json used in part.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeProject } from './helpers.mjs';

const STYLES = {
  styles: {
    'body-md': {
      figma: 'Body/Medium',
      properties: { 'font-family': 'type-body-family', 'font-size': 'type-body-size', 'font-weight': 'type-body-weight', 'line-height': 'type-body-line' },
    },
    // Shares the family token with body-md, so font-family alone ties a block to neither.
    'body-strong': {
      properties: { 'font-family': 'type-body-family', 'font-size': 'type-body-tracking', 'font-weight': 'type-body-weight' },
    },
  },
};

const card = (css) => `<div class="card"></div>\n<style>\n${css}\n</style>\n`;
const partial = (r) => r.deviations.filter((d) => d.rule === 'style-partial').map((d) => `${d.line}: ${d.detail}`);

test('a block that sets part of a style from its tokens is a deviation that names what is missing', async () => {
  const p = makeProject({
    'design-system/tokens/styles.json': JSON.stringify(STYLES),
    'src/lib/Card.svelte': card([
      '.whole { font-family: var(--ds-type-body-family); font-size: var(--ds-type-body-size); font-weight: var(--ds-type-body-weight); line-height: var(--ds-type-body-line); }',
      '.part { font-size: var(--ds-type-body-size); font-weight: var(--ds-type-body-weight); }',
      '.family-only { font-family: var(--ds-type-body-family); }',
      '.other-token { font-size: var(--ds-type-body-size); line-height: 1.5; }',
      '.nested { .inner { line-height: var(--ds-type-body-line); } font-family: var(--ds-type-body-family); font-size: var(--ds-type-body-size); font-weight: var(--ds-type-body-weight); }',
    ].join('\n')),
  });
  const r = await p.run();
  assert.equal(r.code, 0, r.output);
  assert.deepEqual(partial(r), [
    '4: `--ds-type-body-size` in `font-size` belongs to style `body-md`, which also sets `font-family`, `line-height`. Use the class `.ds-body-md`.',
    '6: `--ds-type-body-size` in `font-size` belongs to style `body-md`, which also sets `font-family`, `font-weight`, `line-height`. Use the class `.ds-body-md`.',
    // The nested block is its own block: each is compared on its own declarations.
    '7: `--ds-type-body-size` in `font-size` belongs to style `body-md`, which also sets `line-height`. Use the class `.ds-body-md`.',
    '7: `--ds-type-body-line` in `line-height` belongs to style `body-md`, which also sets `font-family`, `font-size`, `font-weight`. Use the class `.ds-body-md`.',
  ]);
  assert.match(p.backlog(), /style-partial/);
});

test('no styles file, no style-partial findings; exemptions cover the rule', async () => {
  const css = card('.part { font-size: var(--ds-type-body-size); }');
  const none = await makeProject({ 'src/lib/Card.svelte': css }).run();
  assert.deepEqual(partial(none), []);
  const exempt = await makeProject(
    { 'design-system/tokens/styles.json': JSON.stringify(STYLES), 'src/lib/Card.svelte': css },
    { config: { exemptions: [{ files: ['src/lib/Card.svelte'], rules: ['style-partial'], why: 'test' }] } },
  ).run();
  assert.deepEqual(partial(exempt), []);
});

test('a styles file that is not an object of styles stops the run (exit 2)', async () => {
  const r = await makeProject({ 'design-system/tokens/styles.json': JSON.stringify({ styles: { x: {} } }), 'src/lib/Card.svelte': card('.a {}') }).run();
  assert.equal(r.code, 2);
  assert.match(r.output, /the style `x` has no `properties`/);
});

test('token-unpaired is untouched: it still needs both properties present', async () => {
  const r = await makeProject({
    'design-system/tokens/styles.json': JSON.stringify(STYLES),
    'src/lib/Card.svelte': card('.a { color: var(--ds-color-on-primary); background: var(--ds-color-surface); }'),
  }).run();
  assert.deepEqual(r.deviations.filter((d) => d.rule === 'token-unpaired').length, 1);
  assert.deepEqual(partial(r), []);
});

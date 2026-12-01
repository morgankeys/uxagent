// The token script and the validator share a project: what the script writes is what the
// validator reads. These tests build tokens with the script, then run the real validator.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeProject, makeZip, sampleExports, token } from './helpers.mjs';
import { validate } from '../../scripts/design-validator/validate.mjs';

const USAGE_MAP = {
  propertySets: { fill: ['background', 'background-color'], 'text-color': ['color'], spacing: ['margin*', 'padding*', 'gap'] },
  figmaScopes: { GAP: ['@spacing'], TEXT_FILL: ['@text-color'], FRAME_FILL: ['@fill'], CORNER_RADIUS: ['border-radius'] },
  groups: [{ id: 'any', match: '*' }],
};

const CARD = (css) => `<div class="card"></div>\n<style>\n${css}\n</style>\n`;

// A project whose tokens the script builds from the sample exports. `config` holds the
// config keys a test sets; none means the stock layout.
async function built(config = {}, files = {}) {
  const p = makeProject({}, { usageMap: null });
  p.write('.uxagent/config.json', JSON.stringify({ version: 2, tokens: { namespace: 'ds' }, ...config }, null, 2));
  p.write('design-system/token-usage.json', JSON.stringify(USAGE_MAP, null, 2));
  for (const [name, zip] of Object.entries(sampleExports())) p.write(`design-system/tokens/${name}`, makeZip(zip));
  for (const [rel, text] of Object.entries(files)) p.write(rel, text);
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  const lines = [];
  const check = async () => ({ ...(await validate({ root: p.root, log: (l) => lines.push(l) })), output: lines.join('\n') });
  return { p, check };
}

const details = (list) => list.map((d) => `${d.rule}: ${d.detail}`);

test('the validator reads the manifest the token script wrote, with no settings on either side', async () => {
  const { check } = await built({}, {
    'src/lib/Card.svelte': CARD([
      '.card { padding: var(--ds-spacing-md); color: var(--ds-color-on-primary); background: var(--ds-color-primary); }',
      '.bad { font-size: var(--ds-spacing-md); }',
    ].join('\n')),
  });
  const r = await check();
  assert.doesNotMatch(r.output, /No token manifest/);
  const found = details(r.deviations);
  assert.ok(found.includes('token-wrong-property: `--ds-spacing-md` in `font-size` is outside its Figma scopes (`GAP`).'), found.join('\n'));
  // The correctly used tokens in .card raise nothing.
  assert.deepEqual(r.deviations.filter((d) => d.line === 3), []);
  assert.deepEqual(r.scopingErrors, []);
});

test('a variable the export left unscoped has no restriction from the manifest', async () => {
  const { check } = await built({}, {
    // Color/Surface has no scopes in the sample export.
    'src/lib/Card.svelte': CARD('.card { padding: var(--ds-color-surface); }'),
  });
  const r = await check();
  assert.deepEqual(details(r.deviations).filter((d) => /Figma scopes/.test(d)), []);
});

test('moved paths agree: the config moves the manifest and the stylesheet, and the validator follows', async () => {
  const { check } = await built(
    { tokens: { namespace: 'ds', css: 'src/styles/tokens.css' }, validate: { manifest: 'src/styles/manifest.json' } },
    { 'src/lib/Card.svelte': CARD('.bad { font-size: var(--ds-spacing-md); }') },
  );
  const r = await check();
  assert.doesNotMatch(r.output, /No token manifest/);
  assert.match(details(r.deviations).join('\n'), /outside its Figma scopes \(`GAP`\)/);
  // The generated stylesheet sits inside the app's folder and is never checked.
  assert.deepEqual(r.deviations.filter((d) => d.file.endsWith('tokens.css')), []);
});

test('the namespace comes from tokens.namespace on both sides', async () => {
  const { check } = await built(
    { tokens: { namespace: 'acme' } },
    { 'src/lib/Card.svelte': CARD('.bad { font-size: var(--acme-spacing-md); }\n.old { font-size: var(--ds-spacing-md); }') },
  );
  const r = await check();
  const found = details(r.deviations);
  assert.ok(found.includes('token-wrong-property: `--acme-spacing-md` in `font-size` is outside its Figma scopes (`GAP`).'), found.join('\n'));
  // A name under the old prefix is not a token any more.
  assert.ok(!found.some((d) => d.includes('--ds-spacing-md') && /Figma scopes/.test(d)));
});

test('a variable hidden from publishing is written, marked hidden, and checked like any other', async () => {
  const { p, check } = await built({}, {
    'design-system/tokens/Extra.zip': makeZip({
      'Baseline.tokens.json': JSON.stringify({ Gap: { Tiny: token('number', 2, { scopes: ['GAP'], hidden: true }) } }),
    }),
    'src/lib/Card.svelte': CARD('.ok { gap: var(--ds-gap-tiny); }\n.bad { color: var(--ds-gap-tiny); }'),
  });
  const manifest = JSON.parse(p.read('design-system/tokens/manifest.json'));
  assert.equal(manifest['--ds-gap-tiny'].hidden, true);
  const r = await check();
  assert.deepEqual(details(r.deviations).filter((d) => d.includes('--ds-gap-tiny') && /Figma scopes/.test(d)), [
    'token-wrong-property: `--ds-gap-tiny` in `color` is outside its Figma scopes (`GAP`).',
  ]);
});

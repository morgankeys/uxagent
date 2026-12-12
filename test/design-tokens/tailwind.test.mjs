// With `tokens.engine` "tailwind", the build writes Tailwind's theme: only the semantic
// tier, with the names Figma declares, no namespace, Dark under .dark, colours mapped into
// @theme inline, and names in Tailwind's namespaces in @theme. The primitives collection
// resolves the aliases and is not written.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { color, makeProject, modeFile, token } from './helpers.mjs';
import { inTailwindNamespace } from '../../scripts/design-tokens/build.mjs';
import { readDeclarations } from '../../scripts/design-tokens/guard.mjs';

const neutral900 = color(0.09, 0.09, 0.09);
const neutral200 = color(0.898, 0.898, 0.898);
const white = color(1, 1, 1);

// A shadcn-shaped export, as Figma writes it: aliases carry their resolved value and
// Figma's alias data, and every variable declares its web name.
function shadcnExports() {
  const tailwind = {
    color: {
      neutral: {
        200: token('color', neutral200, { web: 'var(--color-neutral-200)', hidden: true }),
        900: token('color', neutral900, { web: 'var(--color-neutral-900)', hidden: true }),
      },
      white: token('color', white, { web: 'var(--color-white)', hidden: true }),
    },
    spacing: { 4: token('number', 16, { web: 'var(--spacing-4)', scopes: ['GAP'] }) },
  };
  const theme = (dark) => ({
    primary: {
      primary: token('color', dark ? neutral200 : neutral900, {
        web: 'var(--primary)',
        scopes: ['FRAME_FILL'],
        aliasData: ['Tailwind', dark ? 'color/neutral/200' : 'color/neutral/900'],
      }),
      'primary-foreground': token('color', dark ? neutral900 : white, {
        web: 'var(--primary-foreground)',
        aliasData: ['Tailwind', dark ? 'color/neutral/900' : 'color/white'],
      }),
    },
    border: {
      // Light aliases a primitive; Dark is translucent white, a raw value.
      border: token('color', dark ? color(1, 1, 1, 0.1) : neutral200, {
        web: 'var(--border)',
        ...(dark ? {} : { aliasData: ['Tailwind', 'color/neutral/200'] }),
      }),
    },
  });
  const radius = {
    radius: token('number', 10, { web: 'var(--radius)', scopes: ['CORNER_RADIUS'] }),
    'radius-md': token('number', 8, { web: 'var(--radius-md)', scopes: ['CORNER_RADIUS'] }),
  };
  const typography = { font: { sans: token('string', 'Inter', { web: 'var(--font-sans)', scopes: ['FONT_FAMILY'] }) } };
  return {
    'Tailwind.zip': { 'Value.tokens.json': modeFile('Value', tailwind) },
    'Theme.zip': { 'Light.tokens.json': modeFile('Light', theme(false)), 'Dark.tokens.json': modeFile('Dark', theme(true)) },
    'Radius.zip': { 'Value.tokens.json': modeFile('Value', radius) },
    'Typography.zip': { 'Value.tokens.json': modeFile('Value', typography) },
  };
}

const TAILWIND = { engine: 'tailwind', collections: { Tailwind: { tier: 'primitive' } } };

function project(tokens = TAILWIND, zips = shadcnExports()) {
  const p = makeProject(zips, { usageMap: null });
  p.write('.uxagent/config.json', JSON.stringify({ version: 2, tokens }, null, 2));
  return p;
}

test('writes theme.css: the semantic tier only, shadcn names, Dark under .dark', async () => {
  const p = project();
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.equal(p.exists('design-system/tokens/tokens.css'), false);
  const css = p.read('design-system/tokens/theme.css');
  const d = readDeclarations(css);

  assert.equal(d[':root']['--primary'], 'var(--color-neutral-900)');
  assert.equal(d[':root']['--primary-foreground'], 'var(--color-white)');
  assert.equal(d[':root']['--border'], 'var(--color-neutral-200)');
  assert.equal(d[':root']['--radius'], '10px');
  assert.equal(d['.dark']['--primary'], 'var(--color-neutral-200)');
  assert.equal(d['.dark']['--border'], 'rgb(255 255 255 / 0.1)');

  // No namespace anywhere, and no primitive is written: Tailwind defines them.
  assert.doesNotMatch(css, /--ds-/);
  assert.doesNotMatch(css, /--color-neutral-900:/);
  assert.doesNotMatch(css, /--spacing-4/);
  assert.match(css, /Engine: tailwind/);

  // Names in Tailwind's namespaces go into @theme; colours are mapped in @theme inline.
  assert.match(css, /@theme \{\n {2}--radius-md: 8px;\n {2}--font-sans: "Inter";\n\}/);
  assert.match(css, /@theme inline \{\n {2}--color-primary: var\(--primary\);\n {2}--color-primary-foreground: var\(--primary-foreground\);\n {2}--color-border: var\(--border\);\n\}/);
  assert.equal(d[':root']['--radius-md'], undefined, 'a theme variable is not also written under :root');

  assert.match(r.out, /semantic variables for tailwind, with the names Figma declares and no namespace/);
  assert.match(r.out, /Read Tailwind for the aliases and did not write it/);
  assert.match(r.out, /Alpha check passed: all 1 translucent colours keep their alpha/);
  assert.doesNotMatch(r.out + r.err, /namespace .* is not set/);
});

test('the manifest lists the written names, without the primitives', async () => {
  const p = project();
  assert.equal((await p.run()).code, 0);
  const manifest = JSON.parse(p.read('design-system/tokens/manifest.json'));
  assert.deepEqual(Object.keys(manifest), ['--border', '--font-sans', '--primary', '--primary-foreground', '--radius', '--radius-md']);
  assert.equal(manifest['--primary'].aliasOf, '--color-neutral-900');
  assert.equal(manifest['--primary'].collection, 'Theme');
});

test('a mode the settings place still goes where they say', async () => {
  const p = project({ ...TAILWIND, collections: { ...TAILWIND.collections, Theme: { modes: { Dark: '[data-theme="dark"]' } } } });
  assert.equal((await p.run()).code, 0);
  const d = readDeclarations(p.read('design-system/tokens/theme.css'));
  assert.equal(d['[data-theme="dark"]']['--primary'], 'var(--color-neutral-200)');
  assert.equal(d['.dark'], undefined);
});

test('a name in a Tailwind namespace that changes by mode stops the build', async () => {
  const zips = shadcnExports();
  const light = JSON.parse(zips['Theme.zip']['Light.tokens.json']);
  const dark = JSON.parse(zips['Theme.zip']['Dark.tokens.json']);
  light.surface = token('color', white, { web: 'var(--color-surface)' });
  dark.surface = token('color', neutral900, { web: 'var(--color-surface)' });
  const q = project(TAILWIND, { ...zips, 'Theme.zip': { 'Light.tokens.json': JSON.stringify(light), 'Dark.tokens.json': JSON.stringify(dark) } });
  const r = await q.run();
  assert.equal(r.code, 1, r.out);
  assert.match(r.err, /--color-surface \(Theme\) has a different value in each mode, but it is named like a Tailwind theme variable/);
  assert.equal(q.exists('design-system/tokens/theme.css'), false);
});

test('without a primitive tier, every collection is written, and the run says how to mark one', async () => {
  const p = project({ engine: 'tailwind' });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(p.read('design-system/tokens/theme.css'), /--color-neutral-900: #171717;/);
  assert.match(r.out, /no collection has "tier": "primitive"/);
});

test('with no engine, a primitive tier changes nothing: every collection is written under the namespace', async () => {
  const p = project({ collections: { Tailwind: { tier: 'primitive' } } });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  const css = p.read('design-system/tokens/tokens.css');
  assert.match(css, /--ds-color-neutral-900: #171717;/);
  assert.match(css, /--ds-primary: var\(--ds-color-neutral-900\);/);
  assert.doesNotMatch(css, /@theme/);
  assert.match(css, /\[data-ds-theme="dark"\]/);
});

test('compound styles become Tailwind utilities', async () => {
  const p = project();
  p.write('design-system/tokens/styles.json', JSON.stringify({ styles: { 'ui-text': { figma: 'ui/text', kind: 'text', properties: { 'font-family': 'font-sans' } } } }));
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(p.read('design-system/tokens/theme.css'), /@utility ui-text \{ \/\* ui\/text \*\/\n {2}font-family: var\(--font-sans\);\n\}/);
});

test('review and rename-namespace say they do not apply yet', async () => {
  const p = project();
  assert.equal((await p.run()).code, 0);
  const review = await p.run(['review', '--full']);
  assert.equal(review.code, 2);
  assert.match(review.err, /review does not work yet with `tokens\.engine` "tailwind"/);
  const rename = await p.run(['rename-namespace', '--from', 'ds', '--to', 'x']);
  assert.equal(rename.code, 2);
  assert.match(rename.err, /the token names have no namespace/);
});

test('an unknown engine or tier is refused', async () => {
  const p = project({ engine: 'tailwind', collections: { Tailwind: { tier: 'mirror' } } });
  const r = await p.run();
  assert.equal(r.code, 2);
  assert.match(r.err, /tier should be "primitive" or "semantic"/);
});

test('Tailwind namespaces', () => {
  for (const name of ['--color-primary', '--radius-md', '--font-sans', '--font-weight-bold', '--text-sm', '--text-sm--line-height', '--spacing', '--shadow-xs']) assert.ok(inTailwindNamespace(name), name);
  for (const name of ['--primary', '--radius', '--muted-foreground', '--chart-1', '--sidebar-ring']) assert.ok(!inTailwindNamespace(name), name);
});

// With `tokens.engine` "tailwind" (the shadcn starter): the Tailwind collection is
// implicit, aliases to it become Tailwind's CSS, the design system's own variables stay
// namespaced, and a bridge maps Tailwind's and shadcn's names onto them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { token } from './helpers.mjs';
import { project, shadcnExports, STARTER, TAILWIND_THEME } from './shadcn-fixture.mjs';
import { bridgeNames, compareWithTailwind, inTailwindNamespace, oklchToRgb, tailwindTarget } from '../../scripts/design-tokens/tailwind.mjs';
import { readDeclarations } from '../../scripts/design-tokens/guard.mjs';

test('writes theme.css: namespaced tokens per mode, Tailwind aliases as Tailwind CSS', async () => {
  const p = project();
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.equal(p.exists('design-system/tokens/tokens.css'), false);
  const css = p.read('design-system/tokens/theme.css');
  const d = readDeclarations(css);

  assert.equal(d[':root']['--shadcnui-color-primary'], 'var(--color-neutral-900)');
  assert.equal(d[':root']['--shadcnui-color-primary-foreground'], 'var(--color-white)');
  assert.equal(d[':root']['--shadcnui-color-border'], 'var(--color-neutral-200)');
  assert.equal(d[':root']['--shadcnui-radius'], '10px');
  assert.equal(d[':root']['--shadcnui-gap'], 'calc(var(--spacing) * 4)');
  assert.equal(d['.dark']['--shadcnui-color-primary'], 'var(--color-neutral-200)');
  assert.equal(d['.dark']['--shadcnui-color-border'], 'rgb(255 255 255 / 0.1)');

  // A custom palette is the design system's own, so it is written.
  assert.equal(d[':root']['--shadcnui-color-brand-500'], '#3366CC');

  // Tailwind's own theme is never written, and figma-only/ is left out.
  assert.doesNotMatch(css, /--(shadcnui-)?color-neutral-900:/);
  assert.doesNotMatch(css, /ring-focus|color-mix/);
  assert.match(css, /Namespace: shadcnui\n \* Engine: tailwind/);

  assert.match(r.out, /Tailwind: Tailwind's own theme, not written/);
  assert.match(r.out, /Checked against tailwindcss 4\.3\.5/);
  assert.match(r.out, /Alpha check passed: all 1 translucent colours keep their alpha/);
});

test('type and radius that alias a Tailwind name the bridge redefines are written as values', async () => {
  const p = project();
  assert.equal((await p.run()).code, 0);
  const d = readDeclarations(p.read('design-system/tokens/theme.css'));
  assert.equal(d[':root']['--shadcnui-text-sm'], '14px');
  assert.equal(d[':root']['--shadcnui-text-sm--line-height'], '20px');
  assert.equal(d[':root']['--shadcnui-font-weight-medium'], '500');
  assert.equal(d[':root']['--shadcnui-radius-xs'], '2px');
  // And the bridge points Tailwind's names at them, with no loop.
  assert.equal(d['@theme']['--text-sm'], 'var(--shadcnui-text-sm)');
  assert.equal(d['@theme']['--radius-xs'], 'var(--shadcnui-radius-xs)');
});

test('the bridge writes both names: @theme inline for utilities, plain names under each mode', async () => {
  const p = project();
  assert.equal((await p.run()).code, 0);
  const css = p.read('design-system/tokens/theme.css');
  const d = readDeclarations(css);
  assert.match(css, /@theme inline \{/);
  assert.equal(d['@theme']['--color-primary'], 'var(--shadcnui-color-primary)');
  assert.equal(d['@theme']['--color-brand-500'], 'var(--shadcnui-color-brand-500)');
  assert.equal(d['@theme']['--radius-md'], 'var(--shadcnui-radius-md)');
  assert.equal(d['@theme']['--font-sans'], 'var(--shadcnui-font-sans)');
  assert.equal(d['@theme']['--text-sm--line-height'], 'var(--shadcnui-text-sm--line-height)');
  assert.equal(d['@theme']['--primary'], undefined);
  // Plain names: shadcn's colours and --radius, declared under :root and .dark so they
  // follow the mode wherever .dark is set.
  const plain = d[':root, .dark'];
  assert.equal(plain['--primary'], 'var(--shadcnui-color-primary)');
  assert.equal(plain['--border'], 'var(--shadcnui-color-border)');
  assert.equal(plain['--radius'], 'var(--shadcnui-radius)');
  assert.equal(plain['--radius-md'], undefined);
  // A custom colour or any other variable of the design system's own gets no bare name:
  // it is read through the namespace or a Tailwind utility.
  assert.equal(plain['--brand-500'], undefined);
  assert.equal(plain['--gap'], undefined);
  assert.doesNotMatch(css, /^\s*--(brand-500|gap):/m);
  assert.equal(d['@theme']['--radius'], undefined);
});

test('the manifest lists the namespaced tokens, with their Tailwind alias', async () => {
  const p = project();
  assert.equal((await p.run()).code, 0);
  const manifest = JSON.parse(p.read('design-system/tokens/manifest.json'));
  assert.ok(Object.keys(manifest).every((k) => k.startsWith('--shadcnui-')), Object.keys(manifest).join(', '));
  assert.equal(manifest['--shadcnui-color-primary'].aliasOf, '--color-neutral-900');
  assert.equal(manifest['--shadcnui-text-sm'].aliasOf, undefined);
});

test('an alias to a variable the installed Tailwind lacks stops the build', async () => {
  const p = project(STARTER, shadcnExports(), { tailwind: TAILWIND_THEME.replace(/ {2}--color-white: #fff;\n/, '') });
  const r = await p.run();
  assert.equal(r.code, 1, r.out);
  assert.match(r.err, /--shadcnui-color-primary-foreground \(Theme, Light\) points to Tailwind\/color\/white, which is --color-white in Tailwind, but the installed tailwindcss 4\.3\.5 does not define --color-white/);
  assert.equal(p.exists('design-system/tokens/theme.css'), false);
});

test('an alias with no Tailwind name stops the build', async () => {
  const zips = shadcnExports();
  const light = JSON.parse(zips['Theme.zip']['Light.tokens.json']);
  light.odd = token('number', 3, { web: 'var(--shadcnui-odd)', aliasData: ['Tailwind', 'misc/odd'] });
  zips['Theme.zip']['Light.tokens.json'] = JSON.stringify(light);
  const r = await project(STARTER, zips).run();
  assert.equal(r.code, 1, r.out);
  assert.match(r.err, /--shadcnui-odd \(Theme, Light\) points to Tailwind\/misc\/odd, which has no name in Tailwind's theme/);
});

test("a Figma value that differs from uxagent's mapping of Tailwind is reported, exactly", async () => {
  const zips = shadcnExports();
  for (const mode of ['Light.tokens.json', 'Dark.tokens.json']) {
    zips['Theme.zip'][mode] = zips['Theme.zip'][mode].replaceAll('#171717', '#181818').replaceAll('0.090196', '0.094118');
  }
  const r = await project(STARTER, zips).run();
  assert.equal(r.code, 0, r.err);
  assert.match(r.err, /1 Tailwind variable the design system points to has a different value in Figma than in Tailwind/);
  assert.match(r.err, /Tailwind\/color\/neutral\/900 \(--color-neutral-900\): #181818 in Figma, #171717 in uxagent's mapping of Tailwind 4\.3\.5/);
});

test('a Tailwind release that changed a default is reported against the mapping', async () => {
  const p = project(STARTER, shadcnExports(), { tailwind: TAILWIND_THEME.replace('--color-neutral-900: oklch(20.5% 0 none)', '--color-neutral-900: oklch(30% 0 0)') });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.doesNotMatch(r.err, /different value in Figma/);
  assert.match(r.err, /1 Tailwind variable the design system points to has another value in tailwindcss 4\.3\.5 than in Tailwind 4\.3\.5, which uxagent's mapping is for/);
  assert.match(r.err, /Tailwind\/color\/neutral\/900 \(--color-neutral-900\): oklch\(30% 0 0\), was oklch\(20\.5% 0 none\)/);
});

test('without tailwindcss installed, the aliases are written and the run says they were not checked', async () => {
  const p = project(STARTER, shadcnExports(), { tailwind: null });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(r.err, /tailwindcss is not installed here/);
  assert.equal(readDeclarations(p.read('design-system/tokens/theme.css'))[':root']['--shadcnui-color-primary'], 'var(--color-neutral-900)');
});

test('another namespace (dune) gives a matching bridge, and rename-namespace runs', async () => {
  const p = project({ ...STARTER, namespace: 'dune' });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  const d = readDeclarations(p.read('design-system/tokens/theme.css'));
  assert.equal(d[':root']['--dune-color-primary'], 'var(--color-neutral-900)');
  assert.equal(d['@theme']['--color-primary'], 'var(--dune-color-primary)');
  assert.equal(d[':root, .dark']['--primary'], 'var(--dune-color-primary)');
  assert.equal(d[':root']['--dune-color-brand-500'], '#3366CC');
  assert.equal(d['@theme']['--color-brand-500'], 'var(--dune-color-brand-500)');
  assert.doesNotMatch(p.read('design-system/tokens/theme.css'), /--shadcnui-/);
  const rename = await p.run(['rename-namespace', '--from', 'shadcnui', '--to', 'dune', '--dry-run', 'design-system']);
  assert.notEqual(rename.code, 2, rename.err);
});

test("another namespace finds the export's own prefix in a Theme-only export", async () => {
  // The Theme collection alone, as when Tailwind is implicit and there is no custom
  // palette: its shared `shadcnui-` is swapped for the project's namespace.
  const zips = shadcnExports();
  const p = project({ ...STARTER, namespace: 'dune' }, { 'Theme.zip': zips['Theme.zip'] });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  const css = p.read('design-system/tokens/theme.css');
  assert.doesNotMatch(css, /shadcnui/);
  const d = readDeclarations(css);
  assert.equal(d[':root']['--dune-color-primary'], 'var(--color-neutral-900)');
  assert.equal(d[':root, .dark']['--primary'], 'var(--dune-color-primary)');
});

test('with no engine, the Tailwind collection is written like any other, with no bridge', async () => {
  // Without the engine, every collection is the design system's own. (The quickstart's
  // Tailwind names have no prefix and its type scale shares names with the Theme's, so
  // this export leaves Tailwind's type out and names the prefix.)
  const zips = shadcnExports();
  const tw = JSON.parse(zips['Tailwind.zip']['Value.tokens.json']);
  delete tw.text;
  zips['Tailwind.zip']['Value.tokens.json'] = JSON.stringify(tw);
  const p = project({ namespace: 'shadcnui', webNamePrefix: 'shadcnui', collections: { Theme: { modes: { Dark: '.dark' }, exclude: ['figma-only/*'] } } }, zips);
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  const css = p.read('design-system/tokens/tokens.css');
  assert.match(css, /--shadcnui-color-neutral-900: #171717;/);
  assert.match(css, /--shadcnui-color-primary: var\(--shadcnui-color-neutral-900\);/);
  assert.doesNotMatch(css, /@theme/);
});

test('compound styles become Tailwind utilities', async () => {
  const p = project();
  p.write('design-system/tokens/styles.json', JSON.stringify({ styles: { 'ui-text': { figma: 'ui/text', kind: 'text', properties: { 'font-family': 'font-sans' } } } }));
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(p.read('design-system/tokens/theme.css'), /@utility shadcnui-ui-text \{ \/\* ui\/text \*\/\n {2}font-family: var\(--shadcnui-font-sans\);\n\}/);
});

test('an unknown engine is refused', async () => {
  const r = await project({ ...STARTER, engine: 'unocss' }).run();
  assert.equal(r.code, 2);
  assert.match(r.err, /engine/);
});

test('Tailwind targets from Figma paths', () => {
  const css = (p) => tailwindTarget(p.split('/'))?.css;
  assert.equal(css('color/neutral/900'), 'var(--color-neutral-900)');
  assert.equal(css('color/white'), 'var(--color-white)');
  assert.equal(css('spacing/4'), 'calc(var(--spacing) * 4)');
  assert.equal(css('spacing/2_5'), 'calc(var(--spacing) * 2.5)');
  assert.equal(css('spacing/px'), '1px');
  assert.equal(css('radius/md'), 'var(--radius-md)');
  assert.equal(css('radius/full'), 'calc(infinity * 1px)');
  assert.equal(css('text/sm'), 'var(--text-sm)');
  assert.equal(css('line-height/sm'), 'var(--text-sm--line-height)');
  assert.equal(css('font-weight/medium'), 'var(--font-weight-medium)');
  assert.equal(css('misc/odd'), undefined);
  assert.equal(css('color'), undefined);
});

test('bridge names and Tailwind namespaces', () => {
  assert.deepEqual(bridgeNames('color-primary'), { theme: '--color-primary', plain: '--primary' });
  assert.deepEqual(bridgeNames('radius'), { plain: '--radius' });
  assert.deepEqual(bridgeNames('color-sidebar-ring'), { theme: '--color-sidebar-ring', plain: '--sidebar-ring' });
  assert.deepEqual(bridgeNames('color-brand-500'), { theme: '--color-brand-500' });
  assert.deepEqual(bridgeNames('color-success'), { theme: '--color-success' });
  assert.deepEqual(bridgeNames('gap'), {});
  assert.deepEqual(bridgeNames('radius-md'), { theme: '--radius-md' });
  assert.deepEqual(bridgeNames('text-sm--line-height'), { theme: '--text-sm--line-height' });
  for (const name of ['--color-primary', '--radius-md', '--font-sans', '--font-weight-bold', '--text-sm', '--spacing', '--shadow-xs']) assert.ok(inTailwindNamespace(name), name);
  for (const name of ['--primary', '--radius', '--chart-1', '--sidebar-ring']) assert.ok(!inTailwindNamespace(name), name);
});

test("comparing with Tailwind's values", () => {
  assert.deepEqual(oklchToRgb('oklch(20.5% 0 0)'), [23, 23, 23]);
  assert.deepEqual(oklchToRgb('oklch(20.5% 0 none)'), [23, 23, 23]);
  assert.deepEqual(oklchToRgb('oklch(57.7% 0.245 27.325)'), [231, 0, 11]);
  const decls = { '--spacing': '0.25rem', '--text-sm': '0.875rem', '--text-sm--line-height': 'calc(1.25 / 0.875)', '--radius-md': '0.375rem' };
  const cmp = (p, type, value) => compareWithTailwind(tailwindTarget(p.split('/')), { type, value }, decls);
  assert.equal(cmp('spacing/4', 'number', 16), undefined);
  assert.equal(cmp('text/sm', 'number', 14), undefined);
  assert.equal(cmp('line-height/sm', 'number', 20), undefined);
  assert.equal(cmp('radius/md', 'number', 6), undefined);
  assert.match(cmp('radius/md', 'number', 8), /8 in Figma, 6 in Tailwind \(0\.375rem\)/);
});

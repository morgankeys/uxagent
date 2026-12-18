// `design-tokens --check`: builds in memory, writes nothing, and says whether the theme
// is what the export makes and whether the Tailwind values Figma uses are Tailwind's. The
// design validator's drift checks read its `--json` output (UXA-29).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { color, makeZip, modeFile, token } from './helpers.mjs';
import { project, shadcnExports, STARTER, TAILWIND_THEME } from './shadcn-fixture.mjs';

const THEME = 'design-system/tokens/theme.css';
const json = async (p, argv = []) => {
  const r = await p.run(['--check', '--json', ...argv]);
  return { ...r, report: JSON.parse(r.out) };
};

test('the manifest lists the bridge name mapped onto each token', async () => {
  const p = project();
  assert.equal((await p.run()).code, 0);
  const manifest = JSON.parse(p.read('design-system/tokens/manifest.json'));
  assert.deepEqual(manifest['--ds-color-primary'].bridge, ['--color-primary']);
  // shadcn's bare `--radius` is not written (UXA-33), and isn't a Tailwind name.
  assert.equal(manifest['--ds-radius'].bridge, undefined);
  assert.deepEqual(manifest['--ds-radius-md'].bridge, ['--radius-md']);
  assert.deepEqual(manifest['--ds-color-brand-500'].bridge, ['--color-brand-500']);
  assert.equal(manifest['--ds-gap'].bridge, undefined);
});

test('without the engine, the manifest has no bridge names', async () => {
  const p = project({ namespace: 'ds', collections: { Theme: { modes: { Dark: '.dark' }, exclude: ['figma-only/*'] } } });
  assert.equal((await p.run()).code, 0);
  const manifest = JSON.parse(p.read('design-system/tokens/manifest.json'));
  assert.ok(Object.values(manifest).every((e) => e.bridge === undefined));
});

test('--check on a fresh build: up to date, exit 0, nothing written', async () => {
  const p = project();
  assert.equal((await p.run()).code, 0);
  const before = fs.statSync(path.join(p.root, THEME)).mtimeMs;
  const { code, report } = await json(p);
  assert.equal(code, 0);
  assert.equal(report.engine, 'tailwind');
  assert.deepEqual(report.problems, []);
  assert.equal(report.theme.file, THEME);
  assert.equal(report.theme.upToDate, true);
  assert.deepEqual(report.theme.differences, []);
  assert.equal(fs.statSync(path.join(p.root, THEME)).mtimeMs, before);

  // The Tailwind variables the export points to, each once, with both values.
  assert.equal(report.tailwind.version, '4.3.5');
  const n900 = report.tailwind.targets.find((t) => t.figma === 'Tailwind/color/neutral/900');
  assert.equal(n900.variable, '--color-neutral-900');
  assert.equal(n900.figmaValue, '#171717');
  assert.equal(n900.tailwindValue, 'oklch(20.5% 0 none)');
  assert.equal(n900.expected, '#171717');
  assert.equal(n900.tailwindChanged, false);
  assert.equal(n900.differs, false);
  assert.equal(report.tailwind.targets.filter((t) => t.figma === 'Tailwind/color/neutral/900').length, 1);
  // Every alias in every mode, so the validator can list what uses a changed value.
  const uses = report.aliases.filter((a) => a.figma === 'Tailwind/color/neutral/900').map((a) => `${a.name} ${a.mode}`);
  assert.deepEqual(uses.sort(), ['--ds-color-primary Light', '--ds-color-primary-foreground Dark']);
  // figma-only/ is excluded, as in the build.
  assert.doesNotMatch(JSON.stringify(report), /ring-focus/);
});

test('--check reads a zip that was dropped in but not built, and unpacks nothing', async () => {
  const p = project();
  const { code, report } = await json(p);
  assert.equal(code, 1);
  assert.equal(report.theme.exists, false);
  assert.equal(report.theme.upToDate, false);
  assert.ok(report.theme.differences.some((d) => d.name === '--ds-color-primary' && d.where === ':root' && d.actual === null));
  assert.equal(p.exists('design-system/tokens/unpacked'), false);
  assert.equal(p.exists(THEME), false);
});

test('--check finds a hand edit, a missing bridge line, and an extra variable, with lines', async () => {
  const p = project();
  assert.equal((await p.run()).code, 0);
  const css = p.read(THEME)
    .replace(/(\.dark \{[\s\S]*?--ds-color-primary: )oklch\(0\.922 0 0\)/, '$1var(--color-neutral-300)')
    .replace(/\n\s*--color-primary: var\(--ds-color-primary\);/, '')
    .replace(':root {\n', ':root {\n  --ds-color-extra: red;\n');
  p.write(THEME, css);
  const { code, report } = await json(p);
  assert.equal(code, 1);
  const find = (name, where) => report.theme.differences.find((d) => d.name === name && d.where === where);
  const edited = find('--ds-color-primary', '.dark');
  assert.equal(edited.expected, 'oklch(0.922 0 0)');
  assert.equal(edited.actual, 'var(--color-neutral-300)');
  assert.equal(css.split('\n')[edited.line - 1].trim(), '--ds-color-primary: var(--color-neutral-300);');
  const missing = find('--color-primary', '@theme');
  assert.equal(missing.expected, 'var(--ds-color-primary)');
  assert.equal(missing.actual, null);
  assert.equal(missing.line, null);
  const extra = find('--ds-color-extra', ':root');
  assert.equal(extra.expected, null);
  assert.equal(css.split('\n')[extra.line - 1].trim(), '--ds-color-extra: red;');
});

test('--check reports a Tailwind value that differs in Figma from the mapping, with the closest Tailwind colour', async () => {
  const theme = TAILWIND_THEME.replace('--color-white: #fff;', '--color-white: #fff;\n  --color-neutral-950: oklch(14.5% 0 none);');
  const zips = shadcnExports();
  for (const mode of ['Light.tokens.json', 'Dark.tokens.json']) {
    zips['Theme.zip'][mode] = zips['Theme.zip'][mode].replaceAll('#171717', '#181818').replaceAll('0.090196', '0.094118');
  }
  const p = project(STARTER, zips, { tailwind: theme });
  assert.equal((await p.run()).code, 0);
  const { code, report } = await json(p);
  assert.equal(code, 1);
  assert.equal(report.theme.upToDate, true);
  assert.equal(report.tailwind.mappingVersion, '4.3.5');
  const t = report.tailwind.targets.find((x) => x.figma === 'Tailwind/color/neutral/900');
  assert.equal(t.differs, true);
  assert.equal(t.figmaValue, '#181818');
  assert.equal(t.expected, '#171717');
  assert.equal(t.tailwindHex, '#171717');
  assert.match(t.difference, /#181818 in Figma, #171717 in uxagent's mapping of Tailwind 4\.3\.5/);
  assert.deepEqual(t.nearest, { variable: '--color-neutral-950', figma: 'Tailwind/color/neutral/950', hex: '#0A0A0A' });

  const plain = await p.run(['--check']);
  assert.equal(plain.code, 1);
  assert.match(plain.out, /is up to date with the export/);
  assert.match(plain.out, /1 Tailwind variable the design system points to has a different value in Figma than in Tailwind:\n {2}Tailwind\/color\/neutral\/900 \(--color-neutral-900\)/);
});

test('--check notes a Tailwind default that changed since the mapping, and passes: the theme keeps its values', async () => {
  const p = project(STARTER, shadcnExports(), { tailwind: TAILWIND_THEME.replace('--color-neutral-900: oklch(20.5% 0 none)', '--color-neutral-900: oklch(30% 0 0)') });
  assert.equal((await p.run()).code, 0);
  const { code, report } = await json(p);
  assert.equal(code, 0);
  assert.equal(report.theme.upToDate, true);
  const t = report.tailwind.targets.find((x) => x.figma === 'Tailwind/color/neutral/900');
  assert.equal(t.differs, false);
  assert.equal(t.tailwindChanged, true);
  assert.equal(t.mappingTailwind, 'oklch(20.5% 0 none)');
});

test('--check lists what would stop the build, and gives no theme comparison', async () => {
  const zips = shadcnExports();
  const light = JSON.parse(zips['Theme.zip']['Light.tokens.json']);
  light.odd = token('number', 3, { web: 'var(--ds-odd)', aliasData: ['Tailwind', 'misc/odd'] });
  zips['Theme.zip']['Light.tokens.json'] = JSON.stringify(light);
  const { code, report } = await json(project(STARTER, zips));
  assert.equal(code, 1);
  assert.equal(report.theme, null);
  assert.match(report.problems[0], /has no name in Tailwind's theme/);
});

test('--check marks a Tailwind variable the installed Tailwind lacks, which no longer stops the build', async () => {
  const p = project(STARTER, shadcnExports(), { tailwind: TAILWIND_THEME.replace(/ {2}--color-white: #fff;\n/, '') });
  const { report } = await json(p);
  assert.deepEqual(report.problems, []);
  assert.equal(report.tailwind.targets.find((t) => t.figma === 'Tailwind/color/white').missing, true);
});

test('--tailwind-dir reads tailwindcss from an app folder', async () => {
  const p = project(STARTER, shadcnExports(), { tailwind: null });
  p.write('web/node_modules/tailwindcss/theme.css', TAILWIND_THEME);
  p.write('web/node_modules/tailwindcss/package.json', JSON.stringify({ name: 'tailwindcss', version: '4.9.0' }));
  const without = (await json(p)).report;
  assert.equal(without.tailwind.file, null);
  const { report } = await json(p, ['--tailwind-dir', 'web']);
  assert.equal(report.tailwind.version, '4.9.0');
  assert.equal(report.tailwind.file, 'web/node_modules/tailwindcss/theme.css');
});

test('--check without the engine compares the CSS only', async () => {
  const zips = { 'Color.zip': { 'Light.tokens.json': modeFile('Light', { primary: token('color', color(0, 0, 1)) }) } };
  const p = project({ namespace: 'ds' }, zips, { tailwind: null });
  assert.equal((await p.run()).code, 0);
  const { code, report } = await json(p);
  assert.equal(code, 0);
  assert.equal(report.engine, null);
  assert.equal(report.tailwind, null);
  assert.equal(report.theme.file, 'design-system/tokens/tokens.css');
  assert.equal(report.theme.upToDate, true);

  // A newer export dropped in: out of date, and the plain output says how to fix it.
  p.write('design-system/tokens/Color.zip', makeZip({ 'Light.tokens.json': modeFile('Light', { primary: token('color', color(1, 0, 0)) }) }));
  const r = await p.run(['--check']);
  assert.equal(r.code, 1);
  assert.match(r.out, /tokens\.css is not what the export makes: 1 declaration differs, e\.g\. --ds-primary under :root\. Run `npx uxagent design-tokens`/);
});

test('--check does not go with a subcommand', async () => {
  const r = await project().run(['review', '--check']);
  assert.equal(r.code, 2);
  assert.match(r.err, /--check builds the tokens in memory; it does not go with review/);
});

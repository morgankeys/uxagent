// The theme rules with `tokens.engine` "tailwind": theme-drift, primitive-drift (through
// `design-tokens --check --json`), stray-theme-variable, and the bridge names counting as
// their tokens. On the shadcn starter's own export.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { makeZip } from '../design-tokens/helpers.mjs';
import { readZip } from '../../scripts/design-tokens/zip.mjs';
import { tokensCheck } from '../../scripts/design-validator/theme.mjs';
import { details, makeProject } from './helpers.mjs';
import { STARTER_ZIP, starterProject } from './tailwind-helpers.mjs';

const THEME = 'design-system/tokens/theme.css';
const themeRules = (r) => r.deviations.filter((d) => ['theme-drift', 'primitive-drift', 'stray-theme-variable'].includes(d.rule));

test('the starter as built has no theme findings, and its bridge names are tokens', async () => {
  const p = starterProject({ 'src/chart.module.css': '.chart { color: var(--primary); background: var(--color-muted); border-radius: var(--radius); }\n' });
  const r = await p.run();
  assert.equal(r.code, 0, r.output);
  assert.deepEqual(themeRules(r), []);
  assert.deepEqual(r.deviations.filter((d) => d.rule === 'non-token-variable'), []);
  assert.doesNotMatch(r.output, /theme finding/);
});

test('theme-drift: a hand edit and a missing bridge line, with the advice; exempt with a reason', async () => {
  const p = starterProject();
  const css = p.read(THEME);
  const edited = css.replace(/(--ds-color-primary: )[^;]+;/, '$1var(--color-neutral-700);').replace(/\n\s*--color-sidebar: [^;]+;/, '');
  assert.notEqual(edited, css);
  p.write(THEME, edited);
  const r = await p.run();
  assert.equal(r.code, 0);
  const d = details(r.deviations, 'theme-drift');
  assert.equal(d.length, 2, d.join('\n'));
  assert.ok(d.some((x) => /^`--ds-color-primary` under `:root` is `var\(--color-neutral-700\)` in theme\.css, and the export makes it `oklch\(0\.205 0 0\)`\.$/.test(x)), d.join('\n'));
  assert.ok(d.some((x) => /^`--color-sidebar` under `[^`]+` is missing from theme\.css; the export has it\.$/.test(x)), d.join('\n'));
  const primary = r.deviations.find((x) => x.detail.startsWith('`--ds-color-primary`'));
  assert.equal(primary.file, THEME);
  assert.match(p.read(THEME).split('\n')[primary.line - 1], /--ds-color-primary: var\(--color-neutral-700\)/);
  assert.match(r.output, /design-validator: 2 theme findings\. Their fix is in Figma or a rebuild, not in code/);
  assert.match(r.output, /theme\.css is generated\. If it was edited by hand, make the change in Figma instead\./);
  // A deviation: --strict fails on it, an exemption with a reason clears it.
  assert.equal((await p.run({ strict: true })).code, 1);
  const exempt = starterProject({}, { config: { exemptions: [{ files: THEME, rules: ['theme-drift'], why: 'mid-upgrade' }] } });
  exempt.write(THEME, edited);
  assert.deepEqual(themeRules(await exempt.run()), []);
});

test('theme-drift: an export not built yet', async () => {
  const p = starterProject({}, { build: false });
  const r = await p.run();
  assert.deepEqual(details(r.deviations, 'theme-drift'), ["theme.css doesn't exist yet; the export has a theme to build."]);
});

// The starter's export, with one Tailwind colour Figma resolves to another value.
function driftedZip() {
  const files = readZip(fs.readFileSync(STARTER_ZIP));
  const out = {};
  for (const { name, data } of files) {
    out[name] = data.toString('utf8').replace(/"components": \[\s*0\.09\d*,\s*0\.09\d*,\s*0\.09\d*\s*\],(\s*)"alpha": 1,(\s*)"hex": "#171717"/g, '"components": [0.094118, 0.094118, 0.094118],$1"alpha": 1,$2"hex": "#181818"');
  }
  return makeZip(out);
}

test('primitive-drift: a Tailwind value changed in Figma, with the three fixes and what uses it', async () => {
  const zip = driftedZip();
  const p = starterProject({}, { zip });
  const r = await p.run();
  assert.equal(r.code, 0, r.output);
  const d = details(r.deviations, 'primitive-drift');
  assert.deepEqual(d, ["`Tailwind/color/neutral/900` (`--color-neutral-900`) is #181818 in Figma; Tailwind's value is #171717 (oklch(20.5% 0 none))."]);
  const f = r.deviations.find((x) => x.rule === 'primitive-drift');
  assert.match(f.file, /^design-system\/tokens\/unpacked\/Theme\/(Light|Dark)\.tokens\.json$/);
  assert.match(p.read(f.file).split('\n')[f.line - 1], /"targetVariableName": "color\/neutral\/900"/);
  assert.match(r.output, /1 Tailwind value in Figma differs from Tailwind 4\.3\.5\./);
  assert.match(r.output, /1\. Restore Tailwind's value\. Set `Tailwind\/color\/neutral\/900` to #171717\./);
  assert.match(r.output, /These use `Tailwind\/color\/neutral\/900`:\n {7}`--ds-color-[a-z-]+` \(Theme, (Light|Dark)\)/);
  assert.match(r.output, /3\. If no Tailwind colour fits, make your own palette/);
});

test('stray-theme-variable: an override of a theme name, and a new variable, in the global CSS', async () => {
  // `shadcn add` writes shadcn's bare names, which the theme no longer has (UXA-33).
  const css = `@import "tailwindcss";\n@import "../design-system/tokens/theme.css";\n:root {\n  --ds-color-primary: red;\n  --primary: red;\n  --sidebar-width: 16rem;\n}\n`;
  const r = await starterProject({}, { css }).run();
  assert.deepEqual(details(r.deviations, 'stray-theme-variable').sort(), [
    "`--ds-color-primary` in the global CSS overrides the design system's theme.css.",
    "`--primary` is a theme variable in the global CSS, outside the design system's theme.css.",
    "`--sidebar-width` is a theme variable in the global CSS, outside the design system's theme.css.",
  ]);
});

test('a variable declared in the global CSS is one finding, stray-theme-variable; what it reads is still checked', async () => {
  const css = `@import "tailwindcss";\n@import "../design-system/tokens/theme.css";\n:root {\n  --sidebar-width: 16rem;\n  --ds-color-primary: red;\n  --panel: var(--outside);\n}\n@theme inline {\n  --color-brand: var(--ds-color-primary);\n}\nbody { color: var(--elsewhere); }\n`;
  const r = await starterProject({}, { css }).run();
  assert.deepEqual(r.deviations.filter((d) => d.file === 'src/index.css').map((d) => `${d.line} ${d.rule} ${d.detail.match(/`([^`]+)`/)[1]}`).sort(), [
    '11 non-token-variable --elsewhere',
    '4 stray-theme-variable --sidebar-width',
    '5 stray-theme-variable --ds-color-primary',
    '6 non-token-variable --outside',
    '6 stray-theme-variable --panel',
    '9 stray-theme-variable --color-brand',
  ]);
  // Without the engine there is no stray-theme-variable, and the declaration is reported as ever.
  const plain = await makeProject({ 'src/styles/global.css': ':root { --sidebar-width: 16rem; }\n' }).run();
  assert.deepEqual(plain.deviations.map((d) => `${d.rule} ${d.detail}`), ['non-token-variable `--sidebar-width` is a CSS variable outside the token namespace (`--ds-*`).']);
});

test('a manifest with no bridge names: one warning that says what follows from it', async () => {
  const p = starterProject({ 'src/chart.module.css': '.chart { background: var(--color-muted); }\n' });
  assert.doesNotMatch((await p.run()).output, /bridge names/);
  // A manifest from a token build that did not record them.
  const file = path.join(p.root, 'design-system/tokens/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
  for (const entry of Object.values(manifest)) delete entry.bridge;
  fs.writeFileSync(file, JSON.stringify(manifest));
  const r = await p.run();
  assert.equal(r.code, 0);
  assert.deepEqual(
    r.output.split('\n').filter((l) => l.includes('bridge names')),
    ["warning: the token manifest records no bridge names, so Tailwind's names for the tokens (`var(--color-primary)`) are read as Tailwind primitives, not as the tokens they stand for. Run `npx uxagent design-tokens` again to record them."],
  );
  assert.deepEqual(details(r.deviations, 'non-token-variable'), ['`--color-muted` is a Tailwind primitive; use a semantic variable from theme.css.']);
});

test('non-token-variable names a Tailwind primitive in a semantic namespace', async () => {
  const r = await starterProject({ 'src/a.module.css': '.a { color: var(--color-blue-600); padding: var(--spacing); }\n' }).run();
  assert.deepEqual(details(r.deviations, 'non-token-variable'), ['`--color-blue-600` is a Tailwind primitive; use a semantic variable from theme.css.']);
});

test('a design-tokens without --check turns the drift checks off with a line', () => {
  const run = () => ({ status: 2, stdout: '', stderr: 'design-tokens: unknown option `--check`.' });
  const report = tokensCheck('/nowhere', '.', run);
  assert.match(report.off, /customized and has no `--check`/);
  assert.ok(path.isAbsolute(STARTER_ZIP));
});

test('the starter\'s effect styles make shadow-* semantic: shadow-md passes, rounded-xs passes, bg-black/50 does not', async () => {
  const p = starterProject(
    { 'src/A.tsx': 'export const A = () => <div className="shadow-xs shadow-md shadow-2xl rounded-xs bg-black/50" />;\n' },
    { tailwind: { classes: true } },
  );
  const theme = p.read(THEME);
  assert.match(theme, /--ds-shadow-md: 0 4px 6px -1px #0000001a, 0 2px 4px -2px #0000001a;/);
  assert.match(theme, /@theme inline \{\n {2}--shadow-2xs: var\(--ds-shadow-2xs\);/);
  const r = await p.run();
  assert.deepEqual(
    r.deviations.filter((d) => d.rule === 'primitive-class').map((d) => d.detail.match(/`([^`]+)`/)[1]),
    ['bg-black/50'],
  );
  assert.deepEqual(themeRules(r), []);
});

test('bare-theme-variable: shadcn\'s bare names, in CSS, an inline style, and a class, with the theme\'s name', async () => {
  const p = starterProject(
    {
      'src/a.module.css': '.a { color: var(--primary); border-radius: var(--radius); background: var(--ds-color-card); }\n',
      'src/B.tsx': 'export const B = () => <div className="bg-(--chart-1) text-primary" style={{ borderColor: "var(--border)" }} />;\n',
    },
    { tailwind: { classes: true } },
  );
  const r = await p.run();
  assert.deepEqual(details(r.deviations, 'bare-theme-variable').sort(), [
    "`--border` is shadcn's bare name, which the theme doesn't define; read `--ds-color-border`.",
    "`--primary` is shadcn's bare name, which the theme doesn't define; read `--ds-color-primary`.",
    "`--radius` is shadcn's bare name, which the theme doesn't define; read `--ds-radius`.",
    "`bg-(--chart-1)`: `--chart-1` is shadcn's bare name, which the theme doesn't define; read `--ds-color-chart-1`.",
  ]);
  // Not also a variable outside the namespace.
  assert.deepEqual(details(r.deviations, 'non-token-variable'), []);
});

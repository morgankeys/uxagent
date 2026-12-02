// The shapes real Figma exports carry: declared mode names, web names (code syntax),
// alias data, hidden variables, `com.figma.type`, array components, weight names, and the
// settings that shape names and modes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { color, colorArr, makeProject, modeFile, token } from './helpers.mjs';
import { readDeclarations, resolveValue } from '../../scripts/design-tokens/guard.mjs';
import { findWebPrefix, parseWebName } from '../../scripts/design-tokens/tokens.mjs';
import { normalizeSettings } from '../../scripts/design-tokens/settings.mjs';

const CSS = 'design-system/tokens/tokens.css';
const MANIFEST = 'design-system/tokens/manifest.json';

// A small export with the real shapes. Prim holds a fixed scale and translucent colours;
// Sys aliases them through alias data and declares web names under the prefix `acme`;
// Size has window-size modes.
function realShapes() {
  const prim = modeFile('Value', {
    Scale: {
      25: token('number', 2, { scopes: [] }),
      100: token('number', 8, { scopes: [] }),
      200: token('number', 16, { scopes: [] }),
    },
    Palette: {
      Ink: token('color', colorArr(0.1, 0.1, 0.1)),
      'Ink Veil': token('color', colorArr(0.1, 0.1, 0.1, 0.12)),
    },
    Font: {
      Brand: token('string', 'Instrument Sans', { figmaType: 'string' }),
      Weight: {
        Regular: token('string', 'Regular', { figmaType: 'string' }),
        Bold: token('string', 'SemiBold', { figmaType: 'string' }),
      },
    },
    Secret: token('number', 3, { hidden: true }),
  });
  const sys = (mode, veilAlpha) =>
    modeFile(mode, {
      Schemes: {
        Text: token('color', colorArr(0.1, 0.1, 0.1), { aliasData: ['Prim', 'Palette/Ink'], web: 'var(--acme-sys-color-text)' }),
        Veil: token('color', colorArr(0.1, 0.1, 0.1, 0.12), { aliasData: ['Prim', 'Palette/Ink Veil'] }),
        Shade: token('color', colorArr(0, 0, 0, veilAlpha), { web: 'var(--acme-sys-color-shade)' }),
        'Shade Again': token('color', '{Schemes.Shade}'),
        Outside: token('color', colorArr(0.5, 0.5, 0.5), { aliasData: ['Brand Library', 'Grey/50'] }),
      },
      Type: {
        Body: {
          Font: token('string', 'Instrument Sans', { scopes: ['FONT_FAMILY'], aliasData: ['Prim', 'Font/Brand'] }),
          Weight: token('string', 'Regular', { scopes: ['FONT_STYLE'], aliasData: ['Prim', 'Font/Weight/Regular'] }),
          'Weight-emphasized': token('string', 'SemiBold', { scopes: ['FONT_STYLE'] }),
          Style: token('string', 'Italic', { scopes: ['FONT_STYLE'] }),
          'Line Height (percent)': token('number', 145, { web: 'var(--acme-sys-type-body-line-height)' }),
          'Line Height (px)': token('number', 23.2, { scopes: ['LINE_HEIGHT'], web: 'var(--acme-sys-type-body-line-height)' }),
          Opsz: token('number', 22),
        },
      },
    });
  const size = (mode, sm, md) =>
    modeFile(mode, {
      UI: {
        sm: token('number', sm, { scopes: ['GAP'], aliasData: ['Prim', sm === 8 ? 'Scale/100' : 'Scale/200'], web: 'var(--acme-sys-space-sm)' }),
        md: token('number', md, { scopes: ['GAP'] }),
      },
      Overlay: token('color', color(0, 0, 0, mode === 'Compact' ? 0.4 : 0.5)),
    });
  return {
    'Prim.zip': { 'Value.tokens.json': prim },
    // File names that disagree with the declared mode names: the declared name wins.
    'Sys.zip': { 'light.tokens.json': sys('Light', 0.2), 'dark.tokens.json': sys('Dark', 0.3) },
    'Size.zip': {
      'Baseline.tokens.json': size('Baseline', 8, 99),
      'Compact.tokens.json': size('Compact', 8, 12),
      'Medium.tokens.json': size('Medium', 16, 16),
      'Expanded.tokens.json': size('Expanded', 16, 24),
    },
  };
}

const SETTINGS = {
  collections: {
    Prim: { prefix: 'ref', dropGroups: ['Font'] },
    Sys: { prefix: 'sys', dropGroups: ['Schemes', 'Type'], exclude: ['Type/*/Line Height (px)'], defaultMode: 'Light', modes: { Dark: ['@media (prefers-color-scheme: dark)', '[data-theme="dark"]'] } },
    Size: {
      prefix: 'sys-space',
      defaultMode: 'Compact',
      modes: { Baseline: null, Medium: '@media (min-width: 40em)', Expanded: { media: '(min-width: 64em)', selector: ':root' } },
    },
  },
};

function project(settings = SETTINGS, zips = realShapes()) {
  const p = makeProject(zips);
  if (settings) p.write('tokens.settings.json', JSON.stringify(settings));
  return p;
}
const withSettings = (extra = []) => ['--settings', 'tokens.settings.json', ...extra];

test('reads the mode name a file declares, and falls back to the file name', async () => {
  const p = project();
  const r = await p.run(withSettings());
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Sys: Light under :root/);
  assert.doesNotMatch(r.out, /light under/);
});

test('web names: the export prefix is swapped for the namespace, and others are derived', async () => {
  const p = project();
  const r = await p.run(withSettings());
  const css = p.read(CSS);
  assert.match(r.out, /named from the web name Figma declares, with the export's prefix `acme` replaced by `ds` \(found from the names/);
  assert.match(css, /--ds-sys-color-text: var\(--ds-ref-palette-ink\);/);
  assert.match(css, /--ds-sys-space-sm: var\(--ds-ref-scale-100\);/);
  assert.match(css, /--ds-sys-type-body-line-height: 1\.45;/, 'percent line height becomes a ratio');
  // Without a web name: prefix + path with leading groups dropped.
  assert.match(css, /--ds-sys-veil: var\(--ds-ref-palette-ink-veil\);/);
  assert.match(css, /--ds-sys-body-opsz: 22;/);
  assert.doesNotMatch(css, /acme/);
  // Another namespace carries through web names, aliases, and manifest keys alike.
  await p.run(withSettings(['--namespace', 'zz']));
  assert.match(p.read(CSS), /--zz-sys-color-text: var\(--zz-ref-palette-ink\);/);
  assert.equal(JSON.parse(p.read(MANIFEST))['--zz-sys-color-text'].aliasOf, '--zz-ref-palette-ink');
});

test('web prefix: found only when it is shared across collections or equals the namespace; a setting names it', () => {
  const two = [{ name: 'acme-a-b', collection: 'A' }, { name: 'acme-c', collection: 'B' }];
  assert.deepEqual(findWebPrefix(two, 'ds'), { prefix: 'acme', how: 'found' });
  const one = [{ name: 'spacing-sm', collection: 'A' }, { name: 'spacing-md', collection: 'A' }];
  assert.deepEqual(findWebPrefix(one, 'ds'), { prefix: '', how: 'none' });
  assert.deepEqual(findWebPrefix([{ name: 'ds-x', collection: 'A' }], 'ds'), { prefix: 'ds', how: 'found' });
  assert.deepEqual(findWebPrefix([...two, { name: 'other-x', collection: 'C' }], 'ds'), { prefix: '', how: 'none' });
  assert.deepEqual(findWebPrefix(one, 'ds', 'spacing'), { prefix: 'spacing', how: 'settings' });
  assert.equal(parseWebName('var(--a-b)'), 'a-b');
  assert.equal(parseWebName('var( --a-b , 4px)'), 'a-b');
  assert.equal(parseWebName('--a-b'), 'a-b');
  assert.equal(parseWebName('$a-b'), undefined);
  assert.equal(parseWebName('theme.space.sm'), undefined);
});

test('web names: webNamePrefix and webNames settings', async () => {
  const p = project({ ...SETTINGS, webNamePrefix: 'acme-sys' });
  await p.run(withSettings());
  assert.match(p.read(CSS), /--ds-color-text:/);
  const q = project({ ...SETTINGS, webNames: false });
  const r = await q.run(withSettings());
  assert.equal(r.code, 0, r.err);
  assert.match(q.read(CSS), /--ds-sys-text: var\(--ds-ref-palette-ink\);/);
  assert.doesNotMatch(r.out, /named from the web name/);
});

test('a web name that is not a CSS variable is noted, and the name is derived', async () => {
  const p = project(null, { 'A.zip': { 'Mode 1.tokens.json': modeFile('Mode 1', { Gap: token('number', 4, { web: '$gap-small' }) }) } });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /declares the web name `\$gap-small`, which is not a CSS variable/);
  assert.match(p.read(CSS), /--ds-gap: 4px;/);
});

test('two variables with one web name are both named from their path, and the build says so', async () => {
  const p = project({ ...SETTINGS, collections: { ...SETTINGS.collections, Sys: { ...SETTINGS.collections.Sys, exclude: [] } } });
  const r = await p.run(withSettings());
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Note: One web name is declared by more than one variable: --ds-sys-type-body-line-height, by Sys\/Type\/Body\/Line Height \(percent\) and Sys\/Type\/Body\/Line Height \(px\)\. A name can only belong to one, so both were named from their path instead\./);
  assert.equal(r.out.match(/declared by more than one variable/g).length, 1, 'reported once, not once per mode');
  const css = p.read(CSS);
  assert.doesNotMatch(css, /--ds-sys-type-body-line-height:/, 'neither variable is given the shared name');
  assert.match(css, /--ds-sys-body-line-height-percent: 1\.45;/);
  assert.match(css, /--ds-sys-body-line-height-px: 23\.2px;/);

  // Leaving one out settles it: the other gets the declared name.
  const q = project();
  const ok = await q.run(withSettings());
  assert.match(ok.out, /1 left out by the settings, e.g\. Sys\/Type\/Body\/Line Height \(px\)/);
  assert.doesNotMatch(ok.out, /declared by more than one variable/);
  assert.match(q.read(CSS), /--ds-sys-type-body-line-height: /);
});

test('alias data: a target in the export becomes var(), one outside keeps its value', async () => {
  const p = project();
  const r = await p.run(withSettings());
  const css = p.read(CSS);
  const m = JSON.parse(p.read(MANIFEST));
  assert.match(css, /--ds-sys-body-font: var\(--ds-ref-brand\);/);
  assert.equal(m['--ds-sys-veil'].aliasOf, '--ds-ref-palette-ink-veil');
  assert.equal(m['--ds-sys-space-sm'].aliasOf, '--ds-ref-scale-100');
  assert.match(css, /--ds-sys-outside: #808080;/);
  assert.equal(m['--ds-sys-outside'].aliasOf, undefined);
  assert.match(r.out, /1 alias the collection Brand Library, which is not in the export; written as their values/);
  assert.match(r.out, /written as var\(\) aliases \(1 by reference, \d+ from Figma's alias data\)/);
  // Each mode aliases its own target: Medium's sm points at a different scale step.
  assert.match(css, /\/\* Size: Medium \*\/\n@media \(min-width: 40em\) \{\n  :root \{\n    --ds-sys-space-sm: var\(--ds-ref-scale-200\);/);
});

test('alias data that names a target by the end of its path still resolves, with a note', async () => {
  const p = project(null, {
    'Scale.zip': { 'Value.tokens.json': modeFile('Value', { Scale: { 25: token('number', 2) } }) },
    'Space.zip': { 'Mode 1.tokens.json': modeFile('Mode 1', { Xs: token('number', 2, { aliasData: ['Scale', '25'] }) }) },
  });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(p.read(CSS), /--ds-xs: var\(--ds-scale-25\);/);
  assert.match(r.out, /1 alias target in Scale matched by the end of the path \(Figma's alias data names `25`; the export has `Scale\/25`\)/);
});

test('hidden variables are written and marked hidden; com.figma.type stands in for a missing $type', async () => {
  const p = project(null, {
    'A.zip': {
      'Mode 1.tokens.json': modeFile('Mode 1', {
        Secret: token('number', 3, { hidden: true }),
        Family: token('string', 'Inter', { figmaType: 'string', noType: true }),
      }),
    },
  });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /1 hidden from publishing in Figma/);
  assert.deepEqual(JSON.parse(p.read(MANIFEST))['--ds-secret'], { type: 'number', collection: 'A', hidden: true });
  assert.match(p.read(CSS), /--ds-family: "Inter";/);
});

test('weight names become numbers; other strings stay quoted; a Scale group stays px', async () => {
  const p = project();
  await p.run(withSettings());
  const css = p.read(CSS);
  assert.match(css, /--ds-ref-weight-regular: 400;/);
  assert.match(css, /--ds-ref-weight-bold: 600;/);
  assert.match(css, /--ds-sys-body-weight: var\(--ds-ref-weight-regular\);/);
  assert.match(css, /--ds-sys-body-weight-emphasized: 600;/);
  assert.match(css, /--ds-sys-body-style: "Italic";/);
  assert.match(css, /--ds-ref-scale-25: 2px;/);
});

test('modes: the settings put modes under selectors and media queries, in order, or skip them', async () => {
  const p = project();
  const r = await p.run(withSettings());
  const css = p.read(CSS);
  assert.match(r.out, /Size: Compact under :root; Baseline not written; Medium under @media \(min-width: 40em\) \| :root; Expanded under @media \(min-width: 64em\) \| :root/);
  assert.match(r.out, /Sys: Light under :root; Dark under @media \(prefers-color-scheme: dark\) \| :root, \[data-theme="dark"\]/);
  assert.doesNotMatch(css, /99px/, 'Baseline is not written');
  assert.ok(css.indexOf('(min-width: 40em)') < css.indexOf('(min-width: 64em)'), 'media queries in the order the settings list them');
  const d = readDeclarations(css);
  assert.equal(d[':root']['--ds-sys-space-ui-md'], '12px');
  assert.equal(d['@media (min-width: 64em) | :root']['--ds-sys-space-ui-md'], '24px');
  assert.equal(d['@media (prefers-color-scheme: dark) | :root']['--ds-sys-color-shade'], 'rgb(0 0 0 / 0.3)');
  assert.equal(d['[data-theme="dark"]']['--ds-sys-color-shade'], 'rgb(0 0 0 / 0.3)');
  // --default-mode still wins over the settings; the default mode is also written where
  // the settings put it.
  const r2 = await p.run(withSettings(['--default-mode', 'Size=Expanded']));
  assert.equal(r2.code, 0, r2.err);
  assert.match(r2.out, /Size: Expanded under :root and @media \(min-width: 64em\) \| :root; Baseline not written; Medium under @media \(min-width: 40em\) \| :root; Compact under \[data-ds-size="compact"\]/);
});

test('settings mistakes stop the run with exit 2 and say what to fix', async () => {
  const cases = [
    [{ colections: {} }, /unknown key colections/],
    [{ collections: { Nope: {} } }, /name the collection Nope, but the export has Prim, Size, Sys/],
    [{ collections: { Size: { modes: { Huge: null } } } }, /names Size=Huge, but Size has the modes/],
    [{ collections: { Size: { defaultMode: 'Compact', modes: { Medium: ':root' } } } }, /put Size's Medium under :root, which holds the default mode Compact/],
    [{ collections: { Size: { defaultMode: 'Compact', modes: { Compact: null } } } }, /map Size's Compact to null, but it is the default mode/],
    [{ collections: { Size: { modes: { Medium: 'a { b' } } } }, /cannot hold \{, \}, or ;/],
    [{ collections: { Size: { prefix: 'two words' } } }, /is not a CSS name/],
    [{ namespace: '1x' }, /not a usable CSS name/],
  ];
  for (const [settings, message] of cases) {
    const p = project(settings);
    const r = await p.run(withSettings());
    assert.equal(r.code, 2, JSON.stringify(settings));
    assert.match(r.err, message);
  }
  const missing = await project(null).run(withSettings());
  assert.equal(missing.code, 2);
  assert.match(missing.err, /Cannot read the settings file tokens\.settings\.json/);
});

test('normalizeSettings accepts every target form', () => {
  const s = normalizeSettings({ collections: { C: { modes: { A: '.x', B: '@media (min-width: 1em)', C: { media: '@media print' }, D: { media: 'print', selector: '.y' }, E: null } } } });
  assert.deepEqual(s.collections.C.modes, {
    A: [{ selector: '.x' }],
    B: [{ media: '(min-width: 1em)', selector: ':root' }],
    C: [{ media: 'print', selector: ':root' }],
    D: [{ media: 'print', selector: '.y' }],
    E: [],
  });
});

// ---- the alpha guard on every new path --------------------------------------------------

test('alpha guard: passes on web names, aliases, media queries, and several targets, and counts them', async () => {
  const p = project();
  const r = await p.run(withSettings());
  assert.equal(r.code, 0, r.err);
  // Prim: Ink Veil. Sys × 2 modes: Veil (alias data), Shade (web name), Shade Again
  // (reference to Shade). Size × 3 written modes: Overlay. Dark is written under two
  // targets, so a broken transform fails 13 declarations.
  assert.match(r.out, /Alpha check passed: all 10 translucent colours keep their alpha\./);
  const css = p.read(CSS);
  assert.match(css, /--ds-sys-veil: var\(--ds-ref-palette-ink-veil\);/);
  assert.match(css, /--ds-ref-palette-ink-veil: rgb\(26 26 26 \/ 0\.12\);/);
});

test('alpha guard: a hex-only transform is caught on web names, aliases, media queries, and every target', async () => {
  const p = project();
  const hexOnly = (value) => (typeof value === 'string' ? value : value.hex);
  const r = await p.run(withSettings(), { formatColorFn: hexOnly });
  assert.equal(r.code, 1);
  assert.match(r.err, /--ds-sys-color-shade \(Sys, Light\) under :root: alpha 0\.2/);
  assert.match(r.err, /--ds-sys-color-shade \(Sys, Dark\) under @media \(prefers-color-scheme: dark\) \| :root: alpha 0\.3/);
  assert.match(r.err, /--ds-sys-color-shade \(Sys, Dark\) under \[data-theme="dark"\]: alpha 0\.3/);
  assert.match(r.err, /--ds-sys-veil \(Sys, Light\) under :root: alpha 0\.12 in the export, written as var\(--ds-ref-palette-ink-veil\) → #1A1A1A/);
  assert.match(r.err, /--ds-sys-shade-again \(Sys, Dark\) under \[data-theme="dark"\]: alpha 0\.3 in the export, written as var\(--ds-sys-color-shade\) → #000000/);
  assert.match(r.err, /--ds-sys-space-overlay \(Size, Expanded\) under @media \(min-width: 64em\) \| :root: alpha 0\.5/);
  assert.match(r.err, /Alpha check FAILED: 13 translucent colours/);
});

test('alpha guard: follows var() within a block and then :root, and reports a broken chain', () => {
  const css = ':root { --a: rgb(0 0 0 / 0.5); --o: #000; }\n@media (x) {\n  :root { --b: var(--a); --c: var(--o); --d: var(--nope); }\n}';
  const d = readDeclarations(css);
  const key = '@media (x) | :root';
  assert.equal(resolveValue(d, key, d[key]['--b']), 'rgb(0 0 0 / 0.5)');
  assert.equal(resolveValue(d, key, d[key]['--c']), '#000');
  assert.match(resolveValue(d, key, d[key]['--d']), /--nope is not defined/);
  assert.match(resolveValue({ ':root': { '--x': 'var(--x)' } }, ':root', 'var(--x)'), /loops/);
});

test('an alias whose target is opaque in the output fails the guard even though the alias is written', async () => {
  const p = project();
  // A transform that writes translucent colours correctly only when they are not the
  // palette's: the alias then resolves to an opaque value.
  const breakPalette = (value) => (Array.isArray(value.components) && value.components[0] === 0.1 && value.alpha < 1 ? value.hex : `rgb(0 0 0 / ${value.alpha})`);
  const r = await p.run(withSettings(), { formatColorFn: breakPalette });
  assert.equal(r.code, 1);
  assert.match(r.err, /--ds-sys-veil \(Sys, Light\) under :root: alpha 0\.12 in the export, written as var\(--ds-ref-palette-ink-veil\) → #1A1A1A/);
});

// ---- namespace changes ------------------------------------------------------------------

test('the build notices when the CSS was written under another namespace, and says what to run', async () => {
  const p = project();
  await p.run(withSettings(['--namespace', 'acme']));
  const r = await p.run(withSettings());
  assert.equal(r.code, 0, r.err);
  assert.match(r.err, /The namespace changed: design-system\/tokens\/tokens\.css was written with --acme-, and is now written with --ds-\./);
  assert.match(r.err, /npx uxagent design-tokens rename-namespace --from acme --to ds --dry-run <source folders>/);
  const again = await p.run(withSettings());
  assert.doesNotMatch(again.err, /namespace changed/);
});

// Inline styles in JSX: `style={{ … }}` in `.jsx` and `.tsx` files, checked by the same
// deviation rules as a stylesheet.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { cli } from '../../scripts/design-validator/index.mjs';
import {
  REACT_UNITLESS,
  cssProperty,
  cssValue,
  findStyleObjects,
  toCss,
  unquote,
} from '../../scripts/design-validator/inline-styles.mjs';
import { INLINE_OPEN_SELECTOR, INLINE_RULES, INLINE_SELECTOR } from '../../scripts/design-validator/settings.mjs';
import { BIN, installed, linkPackages, read } from '../setup/helpers.mjs';
import { details, makeProject, summary } from './helpers.mjs';

// A component file whose JSX is the lines given, so line N of `lines` is line N + 3.
const component = (...lines) =>
  ['export function Card({ active, brand, rest }) {', '  return (', '    <>', ...lines, '    </>', '  );', '}', ''].join('\n');
const entries = (text) => findStyleObjects(text).map((o) => o.entries.map((e) => `${e.line} ${e.key}=${JSON.stringify(e.value)}`));
const unchecked = (text) => findStyleObjects(text).map((o) => o.unchecked);

// ---- The validator -----------------------------------------------------------------------

test('a raw colour and a raw size in a .tsx inline style are deviations, on the entry\'s own line', async () => {
  const proj = makeProject({
    'src/lib/Card.tsx': component(
      '    <div',
      '      className="card"',
      '      style={{',
      '        padding: 8,',
      "        backgroundColor: '#fff',",
      '      }}',
      '    />',
    ),
  });
  const r = await proj.run();
  assert.equal(r.code, 0, r.output);
  assert.deepEqual(r.scopingErrors, []);
  assert.deepEqual(
    r.deviations.map((d) => `${d.file}:${d.line} ${d.rule} ${d.detail}`).sort(),
    [
      'src/lib/Card.tsx:7 raw-spacing `padding: 8px` uses a raw length.',
      'src/lib/Card.tsx:8 hardcoded-color `background-color: #fff` uses a literal color.',
    ],
  );
  assert.deepEqual(r.inlineUnchecked, []);
  assert.doesNotMatch(r.output, /not checked/);
  assert.match(r.output, /design-validator: 2 deviations\.\n {2}hardcoded-color: 1\n {2}raw-spacing: 1\n/);
  assert.match(
    proj.backlog(),
    /### `src\/lib\/Card\.tsx`\n\n- \*\*L7 · raw-spacing\*\* — `padding: 8px` uses a raw length\.\n {2}- Rationale: Unknown — needs review\n- \*\*L8 · hardcoded-color\*\* — `background-color: #fff` uses a literal color\./,
  );
  assert.equal((await proj.run({ strict: true })).code, 1);
});

test('.jsx works too, and each value rule reads an inline style', async () => {
  const proj = makeProject({
    'src/lib/Card.jsx': component(
      '    <p',
      '      style={{',
      "        border: '1px solid red',",
      '        borderRadius: 4,',
      '        fontSize: `14px`,',
      "        fontFamily: '\"Inter\", sans-serif',",
      '        fontWeight: 600,',
      '        lineHeight: 1.4,',
      "        letterSpacing: '0.02em',",
      "        '--gap': '4px',",
      "        margin: 'var(--other-space)',",
      "        '--ds-color-surface': '#221f17',",
      '      }}',
      '    />',
    ),
  });
  const r = await proj.run();
  assert.deepEqual(summary(r.deviations), [
    'hardcoded-color@6',
    'local-token-override@15',
    'non-token-font-family@9',
    'non-token-variable@13',
    'non-token-variable@14',
    'raw-border-radius@7',
    'raw-font-size@8',
    'raw-typography@10',
    'raw-typography@11',
    'raw-typography@12',
  ]);
  assert.deepEqual(r.deviations.map((d) => d.file), Array(10).fill('src/lib/Card.jsx'));
  assert.deepEqual(details(r.deviations, 'raw-typography'), [
    '`font-weight: 600` uses a literal value.',
    '`line-height: 1.4` uses a literal value.',
    '`letter-spacing: 0.02em` uses a literal value.',
  ]);
});

test('tokens used for what they are for pass; allowed values pass', async () => {
  const proj = makeProject({
    'src/lib/Card.tsx': component(
      '    <div',
      '      style={{',
      "        color: 'var(--ds-color-on-primary)',",
      "        background: 'var(--ds-color-primary)',",
      "        padding: 'var(--ds-spacing-md)',",
      "        marginBlock: 'calc(var(--ds-spacing-md) * 2)',",
      "        borderRadius: 'var(--ds-shape-sm)',",
      "        fontFamily: 'var(--ds-type-body-family), sans-serif',",
      '        gap: 0,',
      "        borderColor: 'transparent',",
      "        display: 'flex',",
      '        flexGrow: 1,',
      "        position: 'absolute' as const,",
      '      }}',
      '    />',
    ),
  });
  const r = await proj.run();
  assert.equal(r.code, 0);
  assert.deepEqual(r.deviations, []);
  assert.deepEqual(r.inlineUnchecked, []);
  assert.match(proj.backlog(), /No deviations\./);
});

test('token usage rules: wrong property, not for direct use, wrong context, unpaired, unclassified', async () => {
  const proj = makeProject({
    'src/lib/Card.tsx': component(
      "    <a style={{ fontSize: 'var(--ds-spacing-md)' }} />",
      "    <b style={{ color: 'var(--ds-ref-blue-500)' }} />",
      "    <i style={{ background: 'var(--ds-color-state-hover)' }} />",
      "    <u style={{ color: 'var(--ds-color-on-primary)', background: 'var(--ds-color-surface)' }} />",
      "    <s style={{ color: 'var(--ds-color-on-primary)', background: 'var(--ds-color-primary)' }} />",
      "    <q style={{ padding: 'var(--ds-misc-thing)' }} />",
      // Two objects are two blocks: nothing pairs across them.
      "    <em style={{ color: 'var(--ds-color-on-primary)' }}><span style={{ background: 'var(--ds-color-surface)' }} /></em>",
    ),
  });
  const r = await proj.run();
  const d = (rule) => r.deviations.filter((x) => x.rule === rule).map((x) => `${x.line} ${x.detail}`);
  assert.deepEqual(d('token-wrong-property').sort(), [
    '4 `--ds-spacing-md` in `font-size` is outside group `spacing`.',
    '4 `--ds-spacing-md` in `font-size` is outside its Figma scopes (`GAP`).',
  ]);
  assert.deepEqual(d('token-not-for-direct-use'), ['5 `--ds-ref-blue-500` in `color` is not for direct use (group `primitive`).']);
  // An inline style has no selector, so a token that needs one is always outside it.
  assert.deepEqual(d('token-wrong-context'), ['6 `--ds-color-state-hover` in `background` is outside the selectors of group `state-layer`.']);
  assert.deepEqual(d('token-unpaired'), [
    '7 `--ds-color-on-primary` in `color` is paired with `--ds-color-surface` in `background`, outside the pairs of group `on-color`.',
  ]);
  assert.deepEqual(d('token-unclassified'), ['9 `--ds-misc-thing` has no restricting Figma scope and no usage-map group.']);
  assert.equal(r.deviations.length, 6);
});

test('the synthetic selector is never read: a group whose selectors would match it still flags', async () => {
  const usageMap = { groups: [{ id: 'odd', match: 'color-*', selectors: ['inline', 'style', 'open'] }] };
  const proj = makeProject(
    { 'src/lib/Card.tsx': component("    <i style={{ background: 'var(--ds-color-primary)', ...rest }} />") },
    { usageMap },
  );
  const r = await proj.run();
  assert.deepEqual(summary(r.deviations), ['token-wrong-context@4']);
});

test('scoping rules never run on an inline style, whatever the file is listed as', async () => {
  const file = component("    <div style={{ margin: 0, display: 'grid' }} />");
  const proj = makeProject(
    { 'src/lib/Card.tsx': file, 'src/styles/Global.tsx': file },
    { config: { globalStylesheets: ['src/styles/global.css', 'src/styles/Global.tsx'], componentExtensions: { '.tsx': 'vue' } } },
  );
  const r = await proj.run();
  assert.equal(r.code, 0, r.output);
  assert.deepEqual(r.scopingErrors, []);
  assert.deepEqual(r.deviations, []);
  assert.ok(!INLINE_RULES.includes('unscoped-style') && !INLINE_RULES.includes('global-component-leak'));
  assert.ok(INLINE_RULES.includes('hardcoded-color') && INLINE_RULES.includes('style-partial'));
});

test('a computed value is skipped and counted; the summary says so, the backlog and exit code do not', async () => {
  const proj = makeProject({
    'src/lib/Card.tsx': component(
      '    <div',
      '      style={{',
      "        color: active ? '#fff' : brand,",
      '        padding: spacing.md,',
      '        margin: `${gap}px`,',
      '        width: size * 2,',
      '        height: getHeight(),',
      '        ...rest,',
      '        [key]: 4,',
      '        top,',
      '        left: undefined,',
      '        right: null,',
      '        gap: 0,',
      '      }}',
      '    />',
    ),
    'src/lib/Row.jsx': component('    <div style={{ ...rest }} />'),
    // A `style` that is not an object literal is not read, and not counted.
    'src/lib/Other.tsx': component('    <div style={styles} />', '    <p style={active ? { color: brand } : undefined} />'),
  });
  const r = await proj.run({ strict: true });
  assert.equal(r.code, 0, r.output);
  assert.deepEqual(r.deviations, []);
  assert.deepEqual(r.inlineUnchecked, [
    { file: 'src/lib/Card.tsx', count: 8 },
    { file: 'src/lib/Row.jsx', count: 1 },
  ]);
  assert.ok(
    r.output.split('\n').includes(
      '  9 inline style values in 2 files were not checked, because they are computed (a variable, an expression, a spread). Check them by hand; see "Inline styles in JSX" in the validator contract (design-in-code.md in uxagent\'s reference docs).',
    ),
    r.output,
  );
  assert.match(proj.backlog(), /No deviations\./);
  assert.doesNotMatch(proj.backlog(), /inline|not checked/);
});

test('one computed value reads in the singular', async () => {
  const r = await makeProject({ 'src/lib/Card.tsx': component('    <div style={{ color: brand }} />') }).run();
  assert.ok(
    r.output.split('\n').includes(
      '  1 inline style value in 1 file was not checked, because it is computed (a variable, an expression, a spread). Check it by hand; see "Inline styles in JSX" in the validator contract (design-in-code.md in uxagent\'s reference docs).',
    ),
    r.output,
  );
});

test('text that looks like a style attribute in a string, a comment, or JSX text is ignored', async () => {
  const proj = makeProject({
    'src/lib/Card.tsx': [
      "// <div style={{ color: '#111' }} />",
      "/* style={{ color: '#222' }} */",
      "const a = \"<div style={{ color: '#333' }} />\";",
      "const b = '<div style={{ color: \"#444\" }} />';",
      "const c = `<div style={{ color: '#555' }} /> ${a} style={{ color: '#666' }}`;",
      "const d = /<div style={{ color: '#777' }}/;",
      'export function Card() {',
      '  return (',
      '    <div title="style={{ color: \'#888\' }}">',
      "      {/* <p style={{ color: '#999' }} /> */}",
      "      Don't write style=\"color: #aaa\" here // or there",
      '    </div>',
      '  );',
      '}',
      '',
    ].join('\n'),
  });
  const r = await proj.run();
  assert.deepEqual(r.deviations, []);
  assert.deepEqual(r.inlineUnchecked, []);
});

test('braces and objects in other attributes, and in the value, do not confuse the scanner', async () => {
  const proj = makeProject({
    'src/lib/Card.tsx': [
      "type Fn = <T>(x: T) => T;",
      'const id = <T,>(x: T) => x;',
      'export function Card({ items, active }: Props) {',
      "  const re = /['\"{]/g;",
      '  return (',
      '    <Select<Option>',
      "      options={{ a: { b: [1, 2, { c: '}' }] } }}",
      '      onChange={(e) => { if (e.a < e.b) { set({ ...e, x: `${e.a}}` }); } }}',
      '      render={() => <span data-x={{ y: 1 }} style={{ color: \'#abc\' }} />}',
      "      style={{ gridTemplateAreas: '\"a b\" \"c d\"', content: '\"}\"', padding: 12, transform: 'translate(1px, 2px)' }}",
      '    >',
      "      {items.map((item) => (item.n > 0 ? <li key={item.id} style={{ marginTop: -4 }}>{item.name}'s</li> : null))}",
      "      <p>it's <b style={{ color: 'red' }}>bold</b> // {'{'}</p>",
      '    </Select>',
      '  );',
      '}',
      '',
    ].join('\n'),
  });
  const r = await proj.run();
  assert.equal(r.code, 0, r.output);
  assert.deepEqual(summary(r.deviations), ['hardcoded-color@13', 'hardcoded-color@9', 'raw-spacing@10', 'raw-spacing@12']);
  assert.deepEqual(details(r.deviations, 'raw-spacing'), ['`padding: 12px` uses a raw length.', '`margin-top: -4px` uses a raw length.']);
  assert.deepEqual(r.inlineUnchecked, []);
});

test('numbers get px, except 0, unitless properties, and custom properties', async () => {
  const proj = makeProject({
    'src/lib/Card.tsx': component(
      '    <div',
      '      style={{',
      '        padding: 8,',
      '        marginLeft: -4.5,',
      '        gap: .5,',
      '        margin: 0,',
      '        opacity: 0.5,',
      '        zIndex: 10,',
      '        flex: 1,',
      '        order: 2,',
      '        zoom: 2,',
      '        WebkitLineClamp: 3,',
      '        fontWeight: 600,',
      '        lineHeight: 1.5,',
      '        fontSize: 14,',
      '        borderRadius: 4,',
      "        '--ds-misc-thing': 3,",
      '      }}',
      '    />',
    ),
  });
  const r = await proj.run();
  assert.deepEqual(
    r.deviations.map((d) => `${d.line} ${d.detail}`).sort(),
    [
      '16 `font-weight: 600` uses a literal value.',
      '17 `line-height: 1.5` uses a literal value.',
      '18 `font-size: 14px` uses a raw length.',
      '19 `border-radius: 4px` uses a raw length.',
      '20 `--ds-misc-thing` redefines a namespace token with a literal value: `3`.',
      '6 `padding: 8px` uses a raw length.',
      '7 `margin-left: -4.5px` uses a raw length.',
      '8 `gap: 0.5px` uses a raw length.',
    ],
  );
});

test('exemptions apply to an inline style by its file', async () => {
  const files = { 'src/lib/Card.tsx': component("    <div style={{ color: '#123456', padding: 8 }} />") };
  const exempt = makeProject(files, { config: { exemptions: [{ files: ['src/lib/*.tsx'], rules: ['hardcoded-color'], why: 'Brand colours the export lacks.' }] } });
  assert.deepEqual(summary((await exempt.run()).deviations), ['raw-spacing@4']);
  assert.deepEqual(summary((await makeProject(files).run()).deviations), ['hardcoded-color@4', 'raw-spacing@4']);
});

test('validate.ignore and --app decide which JSX files are read; validate.include does not', async () => {
  const jsx = component("    <div style={{ color: '#fff', top }} />");
  const apps = [{ name: 'web', path: 'apps/web' }, { name: 'docs', path: 'apps/docs' }];
  const proj = makeProject(
    {
      'apps/web/Card.tsx': jsx,
      'apps/web/dist/Card.jsx': jsx,
      'apps/docs/Note.jsx': jsx,
      'src/Stray.tsx': jsx, // under no app
    },
    { config: { include: ['apps/**/*.css'], ignore: ['**/node_modules/**', 'apps/web/dist/**'] }, root: { apps } },
  );
  const all = await proj.run();
  assert.deepEqual(all.deviations.map((d) => `${d.file} ${d.rule}`).sort(), ['apps/docs/Note.jsx hardcoded-color', 'apps/web/Card.tsx hardcoded-color']);
  assert.deepEqual(all.inlineUnchecked.map((u) => u.file), ['apps/docs/Note.jsx', 'apps/web/Card.tsx']);
  assert.match(all.output, /2 inline style values in 2 files were not checked/);

  const web = await proj.run({ app: 'web' });
  assert.deepEqual(web.deviations.map((d) => d.file), ['apps/web/Card.tsx']);
  assert.match(web.output, /1 inline style value in 1 file was not checked/);
  assert.equal(web.changed, false);
  assert.match(proj.backlog(), /### `apps\/docs\/Note\.jsx`/);
});

test('the same finding is reported once; rationale carries forward when the line moves', async () => {
  const proj = makeProject({
    'src/lib/Card.tsx': component(
      "    <a style={{ color: '#fff' }}><b style={{ color: '#fff' }} /></a>",
      "    <i style={{ color: '#fff' }} />",
    ),
  });
  let r = await proj.run();
  assert.deepEqual(summary(r.deviations), ['hardcoded-color@4', 'hardcoded-color@5']);

  proj.write('src/lib/Card.tsx', component("    <i style={{ color: '#fff' }} />"));
  await proj.run();
  fs.writeFileSync(proj.backlogPath, proj.backlog().replace('Rationale: Unknown — needs review', 'Rationale: White on the brand photo; no token yet.'));
  proj.write('src/lib/Card.tsx', component('', '', "    <i style={{ color: '#fff' }} />"));
  r = await proj.run();
  assert.equal(r.changed, true);
  assert.match(proj.backlog(), /L6 · hardcoded-color\*\* — `color: #fff` uses a literal color\.\n {2}- Rationale: White on the brand photo; no token yet\./);
  assert.equal((await proj.run()).changed, false);
});

test('style-partial: one style object is one block; an object with unread entries is skipped', async () => {
  const styles = {
    styles: {
      'body-md': {
        properties: { 'font-family': 'type-body-family', 'font-size': 'type-body-size', 'font-weight': 'type-body-weight', 'line-height': 'type-body-line' },
      },
    },
  };
  const proj = makeProject({
    'design-system/tokens/styles.json': JSON.stringify(styles),
    'src/lib/Card.tsx': component(
      "    <a style={{ fontSize: 'var(--ds-type-body-size)', fontWeight: 'var(--ds-type-body-weight)' }} />",
      "    <b style={{ fontFamily: 'var(--ds-type-body-family)', fontSize: 'var(--ds-type-body-size)', fontWeight: 'var(--ds-type-body-weight)', lineHeight: 'var(--ds-type-body-line)' }} />",
      // The rest may come from the spread, or from the computed line height.
      "    <i style={{ ...rest, fontSize: 'var(--ds-type-body-size)' }} />",
      "    <u style={{ fontSize: 'var(--ds-type-body-size)', lineHeight: tight ? 1 : undefined }} />",
    ),
  });
  const r = await proj.run();
  assert.deepEqual(
    r.deviations.map((d) => `${d.line} ${d.rule} ${d.detail}`),
    ['4 style-partial `--ds-type-body-size` in `font-size` belongs to style `body-md`, which also sets `font-family`, `line-height`. Use the class `.ds-body-md`.'],
  );
  assert.deepEqual(r.inlineUnchecked, [{ file: 'src/lib/Card.tsx', count: 2 }]);
});

test('a value that cannot be written as CSS is counted, never a parse failure', async () => {
  const proj = makeProject({
    'src/lib/Card.tsx': component(
      "    <div style={{ background: 'url(foo', content: '\"', margin: '1px; } body { color: red', color: '#fff', 'not a property': 1, '': 2 }} />",
    ),
  });
  const r = await proj.run();
  assert.equal(r.code, 0, r.output);
  assert.doesNotMatch(r.output, /could not be parsed/);
  assert.deepEqual(summary(r.deviations), ['hardcoded-color@4']);
  assert.deepEqual(r.inlineUnchecked, [{ file: 'src/lib/Card.tsx', count: 5 }]);
});

test('a .stylelintignore does not hide inline styles; validate.ignore is what leaves a file out', async () => {
  const proj = makeProject({
    'src/lib/Card.tsx': component("    <div style={{ color: '#fff' }} />"),
    '.stylelintignore': '*.tsx\nsrc/**\n',
  });
  assert.deepEqual(summary((await proj.run()).deviations), ['hardcoded-color@4']);
});

test('a file nested too deeply to scan is named in a warning, and the run carries on', async () => {
  const deep = `const x = ${'('.repeat(50000)}1${')'.repeat(50000)};\nexport const A = () => <div style={{ color: '#fff' }} />;\n`;
  const proj = makeProject({ 'src/lib/Deep.tsx': deep, 'src/lib/Card.tsx': component("    <div style={{ color: '#fff' }} />") });
  const r = await proj.run();
  assert.equal(r.code, 0, r.output);
  assert.deepEqual(r.deviations.map((d) => d.file), ['src/lib/Card.tsx']);
  assert.match(r.output, /^warning: src\/lib\/Deep\.tsx is nested too deeply to read, so its inline styles were not checked\.$/m);
});

test('inline styles leave the other outputs alone: --components-json, style attributes in markup', async () => {
  const proj = makeProject({
    'src/lib/Card.tsx': "import { Button } from '@mui/material';\nexport const Card = () => <Button style={{ color: '#fff' }} />;\n",
    'src/lib/A.svelte': '<div style="color: #fff"></div>\n',
  });
  const lines = [];
  assert.equal(await cli(['--components-json'], { cwd: proj.root, log: (l) => lines.push(l) }), 0);
  const report = JSON.parse(lines.join('\n'));
  assert.deepEqual(report.packages, [{ package: '@mui/material', components: ['Button'], files: ['src/lib/Card.tsx'] }]);
  assert.equal(fs.existsSync(proj.backlogPath), false);

  const r = await proj.run();
  assert.deepEqual(
    r.deviations.map((d) => `${d.file}:${d.line} ${d.rule}`).sort(),
    ['src/lib/A.svelte:1 hardcoded-color', 'src/lib/Card.tsx:1 third-party-component', 'src/lib/Card.tsx:2 hardcoded-color'],
  );
});

test('in a project that was set up, the command checks inline styles', async () => {
  const root = await installed({ 'src/Card.tsx': "export const Card = ({ c }) => <div style={{ color: '#fff', padding: c }} />;\n" });
  linkPackages(root);
  const result = spawnSync(process.execPath, [BIN, 'design-validator'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.match(result.stdout, /^ {2}hardcoded-color: 1$/m);
  assert.match(result.stdout, /^ {2}1 inline style value in 1 file was not checked, because it is computed/m);
  assert.match(read(root, 'design-system/deviations-backlog.md'), /### `src\/Card\.tsx`\n\n- \*\*L1 · hardcoded-color\*\* — `color: #fff` uses a literal color\./);
});

// ---- The scanner -------------------------------------------------------------------------

test('findStyleObjects: literal entries with their lines; everything else is counted', () => {
  const text = [
    'const x = (',
    '  <div',
    '    style={{',
    "      color: 'red',",
    '      "background-color": "#fff", // a comment, with a comma',
    '      padding: 8, margin: -2,',
    '      /* gap: 4, */',
    '      top: +1.5,',
    '      width: 1_000, height: 0x10, opacity: 1e-1,',
    '      content: `"a"`,',
    "      fontFamily: 'It\\'s \\u0041',",
    '      zIndex: 2 as number,',
    "      display: 'flex' satisfies string,",
    '    }}',
    '  />',
    ');',
  ].join('\n');
  assert.deepEqual(entries(text), [[
    '4 color="red"',
    '5 background-color="#fff"',
    '6 padding=8',
    '6 margin=-2',
    '8 top=1.5',
    '9 width=1000',
    '9 height=16',
    '9 opacity=0.1',
    '10 content="\\"a\\""',
    '11 fontFamily="It\'s A"',
    '12 zIndex=2',
    '13 display="flex"',
  ]]);
  assert.deepEqual(unchecked(text), [0]);
  assert.equal(findStyleObjects(text)[0].line, 3);
});

test('findStyleObjects: spreads, computed keys, and expressions are counted, not read', () => {
  const text = [
    '<div style={{',
    '  ...base,',
    '  ...(active ? { color: "red" } : {}),',
    '  [name]: 1,',
    '  color,',
    '  a: b,',
    '  c: d.e,',
    '  f: g(1, 2),',
    '  h: i ? "j" : "k",',
    '  l: `${m}px`,',
    '  n: 1 + 2,',
    '  o: "p" + q,',
    '  r: -s,',
    '  t: { u: 1 },',
    '  v: [1, 2],',
    '  w: (4),',
    '  x: 8n,',
    '  y: 1.5.toFixed(),',
    '  z() { return 1; },',
    '  1: 2,',
    '  aa: undefined, bb: null, cc: false, dd: true,',
    '  ee: undefined ?? 4,',
    '}} />',
  ].join('\n');
  assert.deepEqual(entries(text), [[]]);
  assert.deepEqual(unchecked(text), [20]);
});

test('findStyleObjects: only an object literal written in place, on an attribute named style', () => {
  const none = [
    '<div style={styles} />',
    '<div style={active ? { color: "red" } : { color: "blue" }} />',
    '<div style={merge({ color: "red" })} />',
    '<div style="color: red" />',
    '<div sx={{ color: "red" }} css={{ color: "red" }} data-style={{ color: "red" }} styles={{ color: "red" }} />',
    'const style = { color: "red" };',
    'const props = { style: { color: "red" } };',
    'styled.div({ color: "red" });',
    'el.style = { color: "red" };',
    'if (a < style && b > c) { style = {{ color: "red" }} }',
  ];
  for (const text of none) assert.deepEqual(findStyleObjects(text), [], text);

  const found = [
    '<div style={{ color: "red" }} />',
    '<Card style={{ color: "red" }}></Card>',
    '<Dialog.Root style = { { color: "red" } } />',
    '<div style={/* why */ { color: "red" } as React.CSSProperties} />',
    '<div {...props} style={{ color: "red" }} />',
    '<div a="1" b={2} c d={<i />} style={{ color: "red" }} />',
    '<><div style={{ color: "red" }} /></>',
    'const f = () => <div style={{ color: "red" }} />;',
    'x = cond && <div style={{ color: "red" }} />;',
    'function f() { return <div style={{ color: "red" }}>a {b} c</div> }',
  ];
  for (const text of found) assert.deepEqual(entries(text), [['1 color="red"']], text);
});

test('findStyleObjects: strings, templates, comments, regular expressions, and JSX text hide nothing and fake nothing', () => {
  const text = [
    "const a = 'it\\'s <div style={{ color: \"#1\" }} />';",
    'const b = `${`<div style={{ color: "#2" }} />`} ${fn({ a: `}` })}`;',
    'const c = x / 2 / y; // <div style={{ color: "#3" }} />',
    "const d = s.replace(/[/'\"`{]/g, '').split(/<div style={{ color: \"#4\" }}/);",
    'const e = a < b ? c : d > e;',
    'const f = <p>Don\'t {"}"} `tick // not a comment <b style={{ color: "#5" }}>x</b> /* nor this</p>;',
    'const g = <p title=\'a "quoted" > b\' style={{ color: "#6" }}>{/* <i style={{ color: "#7" }} /> */}</p>;',
    'const h = list.map((n) => n < 3 && <i key={n} style={{ color: "#8" }} />);',
  ].join('\n');
  assert.deepEqual(entries(text), [['6 color="#5"'], ['7 color="#6"'], ['8 color="#8"']]);
});

test('findStyleObjects: TypeScript angle brackets are not elements, and nothing after them is lost', () => {
  const text = [
    'type Fn = <T>(x: T) => T;',
    'const id = <T,>(x: T): T => x;',
    'const pick = <T extends object, K extends keyof T>(o: T, k: K) => o[k];',
    'const m = new Map<string, Array<{ style: string }>>();',
    'function Box<T>({ items }: { items: T[] }) {',
    '  const [n] = useState<number>(0);',
    '  if (n < items.length && items.length > 1) return null;',
    '  return <Table<T> rows={items} style={{ width: 100 }} />;',
    '}',
    'export const Page = () => <Box<string> items={[]} />;',
    'export default () => <main style={{ height: 50 }} />;',
  ].join('\n');
  assert.deepEqual(entries(text), [['8 width=100'], ['11 height=50']]);
});

test('findStyleObjects: generic function types do not make the scan slow, and nothing after them is lost', () => {
  const timed = (text) => {
    const start = performance.now();
    const found = entries(text);
    return { found, ms: performance.now() - start };
  };
  // Each `<T>(…) => …` used to be tried as an element, with every later one inside it.
  let text = '';
  for (let k = 0; k < 40; k++) text += `type H${k} = { on: <T>(x: T) => void };\n`;
  text += "export const A = () => <div style={{ color: 'red' }} />;\n";
  let r = timed(text);
  assert.deepEqual(r.found, [['41 color="red"']]);
  assert.ok(r.ms < 1000, `took ${r.ms} ms`);

  // The same for text that only looks like an element and never closes: tried once each.
  text = '';
  for (let k = 0; k < 40; k++) text += `const c${k} = a <b && d > (e);\nlet v${k} = x as <U>y;\n`;
  text += "export const B = () => <div style={{ color: 'blue' }} />;\n";
  r = timed(text);
  assert.deepEqual(r.found, [['81 color="blue"']]);
  assert.ok(r.ms < 1000, `took ${r.ms} ms`);
});

test('findStyleObjects: `<T>(…) =>` is type parameters; an element whose text starts with a bracket is still an element', () => {
  const text = [
    'type A = { on: <T>(x: T) => void; off: <T, U>(x: T, y: U): void };',
    'const f = { g: <T>(x: T): T => x };',
    'export const P = () => <p>(optional) <b style={{ margin: 1 }} /></p>;',
    'export const Q = () => <Trans>(see <i style={{ margin: 2 }}>note</i>)</Trans>;',
    'export const R = () => <Trans>(a) and <i style={{ margin: 3 }} /></Trans>;',
  ].join('\n');
  assert.deepEqual(entries(text), [['3 margin=1'], ['4 margin=2'], ['5 margin=3']]);
});

test('findStyleObjects: text that never closes, or closes too often, ends the scan without a throw', () => {
  for (const text of [
    '<div style={{ color: "red"',
    '<div style={{ color: "red" }',
    '<div style={{ color: ',
    '<div style={{',
    '<div style={{ color: "red", ) }} />',
    '<div style={{ color: "red" ] }} />',
    '}}}) <div style={{ color: "red" }} />',
    '<div style={{ color: `${',
    "<div style={{ color: 'red",
    '<div><p style={{ color: "red" }}></div>',
    '',
  ]) {
    assert.doesNotThrow(() => findStyleObjects(text), text);
  }
  // Text before a stray bracket is still read once the bracket is passed.
  assert.deepEqual(entries('}}}) ; x = <div style={{ color: "red" }} />'), [['1 color="red"']]);
});

// ---- Keys and values ---------------------------------------------------------------------

test('cssProperty: camelCase, vendor prefixes, custom properties, and names that are not properties', () => {
  assert.equal(cssProperty('color'), 'color');
  assert.equal(cssProperty('backgroundColor'), 'background-color');
  assert.equal(cssProperty('borderTopLeftRadius'), 'border-top-left-radius');
  assert.equal(cssProperty('WebkitLineClamp'), '-webkit-line-clamp');
  assert.equal(cssProperty('MozAppearance'), '-moz-appearance');
  assert.equal(cssProperty('msTransform'), '-ms-transform');
  assert.equal(cssProperty('OTransition'), '-o-transition');
  assert.equal(cssProperty('cssFloat'), 'float');
  assert.equal(cssProperty('background-color'), 'background-color');
  assert.equal(cssProperty('--x'), '--x');
  assert.equal(cssProperty('--myVar_1'), '--myVar_1');
  assert.equal(cssProperty('&:hover'), null);
  assert.equal(cssProperty('not a property'), null);
  assert.equal(cssProperty(''), null);
  assert.equal(cssProperty('--'), null);
  assert.equal(cssProperty('--a b'), null);
});

test('cssValue: strings as they are; px on numbers except 0, unitless properties, and custom properties', () => {
  assert.equal(cssValue('color', '#fff'), '#fff');
  assert.equal(cssValue('font-family', '"Inter",\n  sans-serif '), '"Inter", sans-serif');
  assert.equal(cssValue('background', 'url("a;b}c")'), 'url("a;b}c")');
  assert.equal(cssValue('background', 'url(data:image/png;base64,AAAA)'), 'url(data:image/png;base64,AAAA)');
  assert.equal(cssValue('color', ''), '');
  assert.equal(cssValue('color', '  '), '');

  assert.equal(cssValue('padding', 8), '8px');
  assert.equal(cssValue('margin-top', -4), '-4px');
  assert.equal(cssValue('width', 0.5), '0.5px');
  assert.equal(cssValue('padding', 0), '0');
  assert.equal(cssValue('padding', -0), '0');
  assert.equal(cssValue('--x', 8), '8');
  for (const key of REACT_UNITLESS) assert.equal(cssValue(cssProperty(key), 2), '2', key);
  for (const prop of ['opacity', 'z-index', 'font-weight', 'line-height', 'flex', 'flex-grow', 'flex-shrink', 'order', 'zoom']) {
    assert.equal(cssValue(prop, 3), '3', prop);
  }
  assert.equal(cssValue('-webkit-line-clamp', 3), '3');
  assert.equal(cssValue('-ms-flex-positive', 1), '1');
  assert.equal(cssValue('-webkit-margin-start', 1), '1px');

  // Not one declaration: these would close the rule, or never close.
  for (const text of ['url(foo', 'a)', '"open', "it's", 'red; color: blue', 'red } body {', '{', 'a /* b', 'a\\', '(a]']) {
    assert.equal(cssValue('color', text), null, text);
  }
});

test('unquote: the text a string literal stands for', () => {
  assert.equal(unquote('a\\nb\\tc'), 'a\nb\tc');
  assert.equal(unquote("it\\'s \\\"x\\\" \\\\"), 'it\'s "x" \\');
  assert.equal(unquote('\\x41\\u0042\\u{43}\\u{1F600}'), 'ABC\u{1F600}');
  assert.equal(unquote('a\\\nb'), 'ab');
  assert.equal(unquote('\\201C'), '201C');
});

test('toCss: one rule per object, one declaration per line, each mapped to its source line', () => {
  const { css, lines, unchecked: count, declarations } = toCss([
    { line: 3, entries: [{ line: 4, key: 'padding', value: 8 }, { line: 5, key: 'backgroundColor', value: '#fff' }], unchecked: 0 },
    { line: 9, entries: [{ line: 9, key: 'color', value: 'red' }, { line: 9, key: 'bad key', value: 1 }, { line: 9, key: 'top', value: '' }], unchecked: 2 },
    { line: 12, entries: [], unchecked: 1 },
    { line: 14, entries: [{ line: 14, key: 'color', value: '' }], unchecked: 0 },
  ]);
  assert.equal(css, `${INLINE_SELECTOR} {\n  padding: 8px;\n  background-color: #fff;\n}\n${INLINE_OPEN_SELECTOR} {\n  color: red;\n}\n`);
  assert.deepEqual(lines, [3, 4, 5, 3, 9, 9, 9]);
  assert.equal(count, 4);
  assert.equal(declarations, 3);
  assert.deepEqual(toCss([]), { css: '', lines: [], unchecked: 0, declarations: 0 });
});

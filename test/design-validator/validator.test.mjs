import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { cli } from '../../scripts/design-validator/index.mjs';
import { designSystemConfig } from '../../scripts/design-validator/stylelint-config.mjs';
import { MANIFEST, USAGE_MAP, details, makeProject, summary } from './helpers.mjs';

const svelte = (css, markup = '<div class="card"></div>') => `${markup}\n<style>\n${css}\n</style>\n`;

test('clean component: no findings, backlog says so, exit 0', async () => {
  const proj = makeProject({
    'src/lib/Card.svelte': svelte(
      '.card { color: var(--ds-color-on-primary); background: var(--ds-color-primary); padding: var(--ds-spacing-md); gap: 0; }',
    ),
  });
  const r = await proj.run();
  assert.equal(r.code, 0);
  assert.deepEqual(r.deviations, []);
  assert.deepEqual(r.scopingErrors, []);
  assert.match(proj.backlog(), /No deviations\./);
});

test('token files are never scanned', async () => {
  const r = await makeProject().run();
  assert.deepEqual(r.deviations, []);
});

test('hardcoded-color: hex, named, rgb(), shorthands, var() fallbacks; allowed keywords pass', async () => {
  const proj = makeProject({
    'src/lib/A.svelte': svelte(
      [
        '.a {',
        '  color: #fff;',
        '  border: 1px solid red;',
        '  background: var(--ds-color-surface, #000);',
        '  box-shadow: 0 1px 2px rgb(0 0 0 / 20%);',
        '  outline-color: currentcolor;',
        '  border-color: transparent;',
        '  background-color: rgb(from var(--ds-color-primary) r g b / 50%);',
        '}',
      ].join('\n'),
    ),
  });
  const r = await proj.run();
  assert.deepEqual(summary(r.deviations.filter((d) => d.rule === 'hardcoded-color')), [
    'hardcoded-color@4',
    'hardcoded-color@5',
    'hardcoded-color@6',
    'hardcoded-color@7',
  ]);
  assert.ok(details(r.deviations, 'hardcoded-color').includes('`color: #fff` uses a literal color.'));
});

test('raw-spacing, raw-border-radius, raw-font-size: raw lengths, including mixed with a token and in calc()', async () => {
  const proj = makeProject({
    'src/lib/A.svelte': svelte(
      [
        '.a {',
        '  padding: 20px;',
        '  margin: calc(var(--ds-spacing-md) + 4px);',
        '  gap: 0;',
        '  padding-inline: var(--ds-spacing-md);',
        '  border-radius: 8px;',
        '  border-top-left-radius: var(--ds-shape-sm);',
        '  font-size: 1.25rem;',
        '  margin-block: calc(var(--ds-spacing-md) * 2);',
        '}',
      ].join('\n'),
    ),
  });
  const r = await proj.run();
  assert.deepEqual(summary(r.deviations), ['raw-border-radius@8', 'raw-font-size@10', 'raw-spacing@4', 'raw-spacing@5']);
  assert.deepEqual(details(r.deviations, 'raw-spacing'), ['`padding: 20px` uses a raw length.', '`margin: calc(var(--ds-spacing-md) + 4px)` uses a raw length.']);
});

test('non-token-font-family and raw-typography', async () => {
  const proj = makeProject({
    'src/lib/A.svelte': svelte(
      [
        '.a {',
        '  font-family: "Inter", sans-serif;',
        '  font-weight: 600;',
        '  line-height: 1.4;',
        '  letter-spacing: 0.02em;',
        '}',
        '.b {',
        '  font-family: var(--ds-type-body-family);',
        '  font-weight: var(--ds-type-body-weight);',
        '  line-height: var(--ds-type-body-line);',
        '  letter-spacing: 0;',
        '  font-family: inherit;',
        '  font-family: var(--ds-type-body-family), sans-serif;',
        '  font-family: sans-serif;',
        '}',
        '@font-face { font-family: "Inter"; font-weight: 400; src: url(inter.woff2); }',
      ].join('\n'),
    ),
  });
  const r = await proj.run();
  assert.deepEqual(summary(r.deviations), [
    'non-token-font-family@16',
    'non-token-font-family@4',
    'raw-typography@5',
    'raw-typography@6',
    'raw-typography@7',
  ]);
});

test('the `font` shorthand is read part by part: weight, size, line height, and family', async () => {
  const size = 'var(--ds-type-body-size)';
  const family = 'var(--ds-type-body-family)';
  const lines = [
    '.a {',
    '  font: bold 16px/1.5 Arial, sans-serif;', // 4: weight, size, line height, family
    `  font: ${size} ${family};`, // 5
    `  font: var(--ds-type-body-weight) ${size}/var(--ds-type-body-line) ${family}, sans-serif;`, // 6
    '  font: inherit;', // 7
    '  font: caption;', // 8
    '  font: menu;', // 9
    '  font: var(--ds-type-body);', // 10: one token for the whole shorthand
    `  font: 600 ${size} ${family};`, // 11: weight
    `  font: italic small-caps ${size}/20px ${family};`, // 12: line height
    `  font: 1.25rem ${family};`, // 13: size
    `  font: ${size} "Helvetica Neue", Helvetica;`, // 14: family
    `  font: italic ${size}/normal ${family};`, // 15: line height
    `  font: normal ${size} ${family};`, // 16: `normal` names no weight
    '  font: 12px/var(--ds-type-body-line) system-ui;', // 17: size, family
    `  font: calc(${size} * 1.2) ${family};`, // 18
    `  font: calc(1rem + 2px) ${family};`, // 19: size
    '  font: STATUS-BAR;', // 20
    '}',
  ];
  const proj = makeProject({ 'src/lib/A.svelte': svelte(lines.join('\n')), 'src/B.tsx': "export const B = () => <p style={{ font: 'bold 12px Arial' }} />;\n" });
  const r = await proj.run();
  const only = (file) => r.deviations.filter((d) => d.file === file && /^(raw-font-size|raw-typography|non-token-font-family)$/.test(d.rule));
  assert.deepEqual(summary(only('src/lib/A.svelte')), [
    'non-token-font-family@14',
    'non-token-font-family@17',
    'non-token-font-family@4',
    'raw-font-size@13',
    'raw-font-size@17',
    'raw-font-size@19',
    'raw-font-size@4',
    'raw-typography@11',
    'raw-typography@12',
    'raw-typography@15',
    'raw-typography@4',
  ]);
  assert.deepEqual(summary(only('src/B.tsx')), ['non-token-font-family@1', 'raw-font-size@1', 'raw-typography@1']);
  assert.ok(details(r.deviations, 'raw-font-size').includes('`font: bold 16px/1.5 Arial, sans-serif` uses a raw length.'));
  assert.ok(details(r.deviations, 'raw-typography').includes('`font: bold 16px/1.5 Arial, sans-serif` uses a literal value.'));
  assert.ok(details(r.deviations, 'non-token-font-family').includes('`font: bold 16px/1.5 Arial, sans-serif` does not resolve through a token.'));
});

test('raw-spacing reads the old names of the gap properties', async () => {
  const proj = makeProject({
    'src/lib/A.svelte': svelte('.a {\n  grid-gap: 4px;\n  grid-row-gap: 2px 3px;\n  grid-column-gap: 1rem;\n  grid-gap: var(--ds-spacing-md);\n  grid-row-gap: 0;\n}'),
  });
  const r = await proj.run();
  assert.deepEqual(summary(r.deviations.filter((d) => d.rule === 'raw-spacing')), ['raw-spacing@4', 'raw-spacing@5', 'raw-spacing@6']);
});

test('what is inside url() is an address, not a value: a fragment id is no color', async () => {
  const proj = makeProject({
    'src/lib/A.svelte': svelte(
      [
        '.a {',
        '  fill: url(#abc);', // 4: three hex digits, and an id
        '  mask: url(#fade) no-repeat;', // 5: `fade` is four hex digits
        '  background: url(#abc) red;', // 6: the color beside it is still read
        '  filter: URL(#bad);', // 7
        '  background-image: url(sprite.svg#fff), linear-gradient(#000, transparent);', // 8
        '  margin: url(10px);', // 9
        '}',
      ].join('\n'),
    ),
  });
  const r = await proj.run();
  assert.deepEqual(r.deviations.map((d) => `${d.line} ${d.rule} ${d.detail}`), [
    '6 hardcoded-color `background: url(#abc) red` uses a literal color.',
    '8 hardcoded-color `background-image: url(sprite.svg#fff), linear-gradient(#000, transparent)` uses a literal color.',
  ]);
});

test('non-token-variable: definitions and references outside the namespace; allowed patterns pass', async () => {
  const proj = makeProject({
    'src/lib/A.svelte': svelte('.a { --gap: 4px; padding: var(--other-space); margin: var(--tw-space-x); }'),
  });
  const r = await proj.run();
  assert.deepEqual(details(r.deviations, 'non-token-variable'), [
    '`--gap` is a CSS variable outside the token namespace (`--ds-*`).',
    '`--other-space` is a CSS variable outside the token namespace (`--ds-*`).',
  ]);
});

test('local-token-override: literal redefinition in a component; a token-to-token alias passes', async () => {
  const proj = makeProject({
    'src/lib/A.svelte': svelte('.a { --ds-color-surface: #221f17; }\n.b { --ds-color-surface: var(--ds-color-primary); }'),
  });
  const r = await proj.run();
  assert.deepEqual(details(r.deviations, 'local-token-override'), [
    '`--ds-color-surface` redefines a namespace token with a literal value: `#221f17`.',
  ]);
});

test('token usage: wrong property (scope and group), not for direct use, wrong context, unpaired, unclassified', async () => {
  const proj = makeProject({
    'src/lib/A.svelte': svelte(
      [
        '.a { font-size: var(--ds-spacing-md); }',
        '.b { color: var(--ds-ref-blue-500); }',
        '.c { background: var(--ds-color-state-hover); }',
        '.c:hover { background: var(--ds-color-state-hover); }',
        '.d { color: var(--ds-color-on-primary); background: var(--ds-color-surface); }',
        '.e { color: var(--ds-color-on-primary); background: var(--ds-color-primary); }',
        '.f { padding: var(--ds-misc-thing); }',
      ].join('\n'),
    ),
  });
  const r = await proj.run();
  const d = (rule) => details(r.deviations, rule);
  assert.deepEqual(d('token-wrong-property').sort(), [
    '`--ds-spacing-md` in `font-size` is outside group `spacing`.',
    '`--ds-spacing-md` in `font-size` is outside its Figma scopes (`GAP`).',
  ]);
  assert.deepEqual(d('token-not-for-direct-use'), ['`--ds-ref-blue-500` in `color` is not for direct use (group `primitive`).']);
  assert.deepEqual(summary(r.deviations.filter((x) => x.rule === 'token-wrong-context')), ['token-wrong-context@5']);
  assert.deepEqual(d('token-unpaired'), [
    '`--ds-color-on-primary` in `color` is paired with `--ds-color-surface` in `background`, outside the pairs of group `on-color`.',
  ]);
  assert.deepEqual(d('token-unclassified'), ['`--ds-misc-thing` has no restricting Figma scope and no usage-map group.']);
});

test('usage-map warning for a group that matches no token; no manifest turns scope checks off', async () => {
  const r = await makeProject().run();
  assert.match(r.output, /usage-map group `unused` matches no token/);
  const r2 = await makeProject({}, { manifest: null }).run();
  assert.match(r2.output, /No token manifest at src\/styles\/tokens\/manifest\.json, so Figma scope checks are off/);
});

// ---- Scoping ------------------------------------------------------------------------------

test('svelte: <style global> and a bare :global() are scoping errors; nested escapes pass', async () => {
  const proj = makeProject({
    'src/lib/Global.svelte': '<p>x</p>\n<style global>\np { margin: 0; }\n</style>\n',
    'src/lib/Escapes.svelte': svelte(
      [
        ':global(p) { margin: 0; }',
        '.card :global(p) { margin: 0; }',
        ':global(body) .card { margin: 0; }',
        ':global { h2 { margin: 0; } }',
        '.card :global { h3 { margin: 0; } }',
        '.card { & :global(a) { color: var(--ds-color-on-primary); } }',
      ].join('\n'),
    ),
  });
  const r = await proj.run();
  assert.equal(r.code, 1);
  assert.deepEqual(
    r.scopingErrors.map((e) => `${e.file.split('/').pop()}@${e.line} ${e.detail}`).sort(),
    [
      'Escapes.svelte@3 `:global(p)` is not nested under one of the component\'s own selectors.',
      'Escapes.svelte@6 `:global` is not nested under one of the component\'s own selectors.',
      'Global.svelte@3 `<style global>` is not scoped.',
    ],
  );
});

test('vue: a <style> without scoped or module is a scoping error', async () => {
  const proj = makeProject({
    'src/lib/Plain.vue': '<template><div class="a"/></template>\n<style>\n.a { margin: 0; }\n</style>\n',
    'src/lib/Scoped.vue': '<template><div class="a"/></template>\n<style scoped>\n.a { margin: 0; }\n</style>\n',
    'src/lib/Module.vue': '<template><div :class="$style.a"/></template>\n<style module lang="css">\n.a { margin: 0; }\n</style>\n',
  });
  const r = await proj.run();
  assert.deepEqual(
    r.scopingErrors.map((e) => `${e.file.split('/').pop()} ${e.detail}`),
    ['Plain.vue `<style>` is not scoped.'],
  );
});

test('astro: <style is:global> is a scoping error', async () => {
  const proj = makeProject({
    'src/components/Hero.astro': '---\nconst t = 1;\n---\n<h1>x</h1>\n<style is:global>\nh1 { margin: 0; }\n</style>\n',
    'src/components/Ok.astro': '---\n---\n<h1 class="t">x</h1>\n<style>\n.t { margin: 0; }\n</style>\n',
  });
  const r = await proj.run();
  assert.deepEqual(r.scopingErrors.map((e) => e.detail), ['`<style is:global>` is not scoped.']);
});

test('css modules: top-level :global() and a :global switch are errors; nested escapes pass', async () => {
  const proj = makeProject({
    'src/lib/Card.module.css': ['.card { margin: 0; }', '.card :global(.x) { margin: 0; }', ':global(.x) { margin: 0; }', ':global .y { margin: 0; }'].join('\n'),
  });
  const r = await proj.run();
  assert.deepEqual(summary(r.scopingErrors), ['unscoped-style@3', 'unscoped-style@4']);
});

test('astro: <style is:inline> is not scoped either', async () => {
  const proj = makeProject({
    'src/components/Inline.astro': '---\n---\n<h1>x</h1>\n<style is:inline>\nh1 { margin: 0; }\n.x { margin: 0; }\n</style>\n',
    'src/components/Define.astro': '---\nconst c = "red";\n---\n<h1 class="t">x</h1>\n<style define:vars={{ c }}>\n.t { margin: 0; }\n</style>\n',
  });
  const r = await proj.run();
  assert.deepEqual(r.scopingErrors.map((e) => `${e.file}:${e.line} ${e.detail}`), ['src/components/Inline.astro:5 `<style is:inline>` is not scoped.']);
});

test('svelte: a <style> in <svelte:head> is global, so a scoping error', async () => {
  const proj = makeProject({
    'src/lib/Head.svelte': '<svelte:head>\n  <title>x</title>\n  <style>\n    body { margin: 0; }\n  </style>\n</svelte:head>\n<p class="a">x</p>\n<style>\n  .a { margin: 0; }\n</style>\n',
    'src/lib/After.svelte': '<svelte:head><title>x</title></svelte:head>\n<!-- <svelte:head> -->\n<p>x</p>\n<style>\n  p { margin: 0; }\n</style>\n',
  });
  const r = await proj.run();
  assert.deepEqual(r.scopingErrors.map((e) => `${e.file}:${e.line} ${e.detail}`), ['src/lib/Head.svelte:4 `<style>` in `<svelte:head>` is not scoped.']);
});

test('css modules: a selector with no class or id of the module is global, so a scoping error', async () => {
  const css = [
    'h1 { margin: 0; }',
    '.card h2, .card > p { margin: 0; }',
    '.card, li { margin: 0; }',
    '* { margin: 0; }',
    '#main a:hover { margin: 0; }',
    'a:not(.plain) { margin: 0; }',
    ':is(.card, .panel) p { margin: 0; }',
    '.card { h3 { margin: 0; } & > li { margin: 0; } }',
    '@media (width > 40rem) { ul { margin: 0; } .card { margin: 0; } }',
    ':root { color-scheme: dark; }',
    '[data-component="Card"] p { margin: 0; }',
    '[data-open] { margin: 0; }',
    'html[data-theme="dark"] p { margin: 0; }',
    '@keyframes spin { from { rotate: 0deg; } 50% { rotate: 180deg; } to { rotate: 360deg; } }',
    '@font-face { font-family: X; src: url(x.woff2); }',
    '@property --ds-angle { syntax: "<angle>"; inherits: false; initial-value: 0deg; }',
    ':export { gap: 0; }',
    ':local(.card) em { margin: 0; }',
    ':global(.x) p { margin: 0; }',
  ].join('\n');
  const proj = makeProject({
    'src/lib/Card.module.css': css,
    // A Vue <style module> is a CSS module; a scoped block is scoped by the framework.
    'src/lib/Module.vue': '<template><div :class="$style.a"><p>x</p></div></template>\n<style module>\n.a { margin: 0; }\np { margin: 0; }\n</style>\n',
    'src/lib/Scoped.vue': '<template><p>x</p></template>\n<style scoped>\np { margin: 0; }\n</style>\n',
    'src/lib/Card.svelte': svelte('p { margin: 0; }'),
  });
  const r = await proj.run();
  assert.deepEqual(r.scopingErrors.map((e) => `${e.file.split('/').pop()}@${e.line} ${e.detail}`), [
    'Card.module.css@1 `h1` is not nested under one of the component\'s own selectors.',
    'Card.module.css@3 `.card, li` is not nested under one of the component\'s own selectors.',
    'Card.module.css@4 `*` is not nested under one of the component\'s own selectors.',
    'Card.module.css@6 `a:not(.plain)` is not nested under one of the component\'s own selectors.',
    'Card.module.css@9 `ul` is not nested under one of the component\'s own selectors.',
    'Card.module.css@10 `:root` is not nested under one of the component\'s own selectors.',
    'Card.module.css@13 `html[data-theme="dark"] p` is not nested under one of the component\'s own selectors.',
    'Card.module.css@19 `:global(.x) p` is not nested under one of the component\'s own selectors.',
    'Module.vue@4 `p` is not nested under one of the component\'s own selectors.',
  ]);
  assert.equal(r.code, 1);
});

test('a <style> block in a language the validator cannot read is named as not checked, and fails nothing', async () => {
  const proj = makeProject({
    'src/lib/Scss.vue': '<template><div class="a"/></template>\n<style scoped lang="scss">\n// a comment\n.a { .b { color: red; } }\n</style>\n',
    'src/lib/Mixed.svelte': '<div class="a"></div>\n<style lang="less">\n.a { color: red; }\n</style>\n<style lang=\'stylus\'>\n.b\n  color red\n</style>\n<style>\n.c { color: red; }\n</style>\n',
    'src/lib/Sass.astro': '---\n---\n<p class="a">x</p>\n<style lang="sass">\n.a\n  color: red\n</style>\n',
    'src/lib/Type.vue': '<template><i/></template>\n<style scoped type="text/x-scss">\ni { color: red; }\n</style>\n',
    'src/lib/Css.vue': '<template><i class="a"/></template>\n<style scoped lang="css">\n.a { color: red; }\n</style>\n<style scoped lang="postcss">\n.a { margin: 4px; }\n</style>\n<style scoped lang="scss">\n</style>\n',
  });
  const r = await proj.run();
  assert.equal(r.code, 0);
  // What is CSS is checked as ever.
  assert.deepEqual(r.deviations.map((d) => `${d.file}:${d.line} ${d.rule}`), ['src/lib/Css.vue:3 hardcoded-color', 'src/lib/Css.vue:6 raw-spacing', 'src/lib/Mixed.svelte:10 hardcoded-color']);
  const CONTRACT = "the validator contract (design-in-code.md in uxagent's reference docs)";
  const notes = r.output.split('\n').filter((l) => l.includes('not checked'));
  assert.deepEqual(notes, [
    `  src/lib/Mixed.svelte: 2 \`<style>\` blocks written in less and stylus were not checked, because the validator reads CSS only. Check them by hand; see ${CONTRACT}.`,
    `  src/lib/Sass.astro: 1 \`<style>\` block written in sass was not checked, because the validator reads CSS only. Check it by hand; see ${CONTRACT}.`,
    `  src/lib/Scss.vue: 1 \`<style>\` block written in scss was not checked, because the validator reads CSS only. Check it by hand; see ${CONTRACT}.`,
    `  src/lib/Type.vue: 1 \`<style>\` block written in scss was not checked, because the validator reads CSS only. Check it by hand; see ${CONTRACT}.`,
  ]);
  assert.deepEqual(r.styleBlocksUnchecked, [
    { file: 'src/lib/Mixed.svelte', count: 2, languages: ['less', 'stylus'] },
    { file: 'src/lib/Sass.astro', count: 1, languages: ['sass'] },
    { file: 'src/lib/Scss.vue', count: 1, languages: ['scss'] },
    { file: 'src/lib/Type.vue', count: 1, languages: ['scss'] },
  ]);
  assert.doesNotMatch(proj.backlog(), /not checked/);
});

test('a plain stylesheet must keep its rules inside @scope', async () => {
  const proj = makeProject({
    'src/lib/card.css': ['@scope (.card) { p { margin: 0; } }', '.card { margin: 0; }', '@media (width > 40rem) { .card { margin: 0; } }'].join('\n'),
  });
  const r = await proj.run();
  assert.deepEqual(summary(r.scopingErrors), ['unscoped-style@2', 'unscoped-style@3']);
});

test('global stylesheet: element, :root and theme rules pass; component selectors leak; allowed classes pass', async () => {
  const css = [
    'html, body { margin: 0; }',
    ':root[data-theme="dark"] { color-scheme: dark; }',
    'h1, h2 { font-family: var(--ds-type-body-family); }',
    'a:hover { color: var(--ds-color-on-primary); }',
    '.visually-hidden { position: absolute; }',
    '.card { margin: 0; }',
    '[data-component="Button"] { margin: 0; }',
    '#app { margin: 0; }',
    'a:not(.button) { margin: 0; }',
    'html[data-theme="dark"] body { margin: 0; }',
    '@keyframes spin { from { transform: rotate(0); } to { transform: rotate(1turn); } }',
  ].join('\n');
  const proj = makeProject(
    { 'src/styles/global.css': css },
    { config: { allowedGlobalClasses: [{ class: 'visually-hidden', for: 'Text for screen readers only' }] } },
  );
  const r = await proj.run();
  assert.deepEqual(r.scopingErrors.map((e) => `${e.line} ${e.detail}`), [
    '6 `.card` styles a component in the global stylesheet (`.card`).',
    '7 `[data-component="Button"]` styles a component in the global stylesheet (`[data-component]`).',
    '8 `#app` styles a component in the global stylesheet (`#app`).',
    '9 `a:not(.button)` styles a component in the global stylesheet (`.button`).',
  ]);
  // Value rules still apply in the global stylesheet; scoping errors never reach the backlog.
  assert.doesNotMatch(proj.backlog(), /global-component-leak/);
});

test('inline style attributes are not scoping errors, but their values are still checked', async () => {
  const proj = makeProject({ 'src/lib/A.svelte': '<div style="color: #fff"></div>\n' });
  const r = await proj.run();
  assert.deepEqual(r.scopingErrors, []);
  assert.deepEqual(summary(r.deviations), ['hardcoded-color@1']);
});

// ---- Exit codes, backlog, config --------------------------------------------------------

test('exit codes: 0 with deviations, 1 with --strict, 1 on a scoping error', async () => {
  const proj = makeProject({ 'src/lib/A.svelte': svelte('.a { padding: 20px; }') });
  assert.equal((await proj.run()).code, 0);
  assert.equal((await proj.run({ strict: true })).code, 1);
  proj.write('src/lib/B.vue', '<template><i/></template>\n<style>\ni { margin: 0; }\n</style>\n');
  assert.equal((await proj.run()).code, 1);
});

test('backlog: rationale carries forward across line moves, unchanged runs do not rewrite, fixed entries drop', async () => {
  const proj = makeProject({ 'src/lib/A.svelte': svelte('.a { padding: 20px; color: #fff; }') });
  let r = await proj.run();
  assert.equal(r.changed, true);
  let text = proj.backlog();
  assert.match(text, /- \*\*L3 · raw-spacing\*\* — `padding: 20px` uses a raw length\.\n {2}- Rationale: Unknown — needs review/);

  // Write a two-line rationale by hand, then move the code down three lines.
  text = text.replace(
    /(raw-spacing\*\* — .*\n) {2}- Rationale: Unknown — needs review/,
    '$1  - Rationale: The card sits on a fixed grid the spacing scale\n    does not cover yet.',
  );
  fs.writeFileSync(proj.backlogPath, text);
  proj.write('src/lib/A.svelte', svelte('\n\n\n.a { padding: 20px; color: #fff; }'));
  r = await proj.run();
  assert.equal(r.changed, true);
  text = proj.backlog();
  assert.match(text, /L6 · raw-spacing\*\* — `padding: 20px` uses a raw length\.\n {2}- Rationale: The card sits on a fixed grid the spacing scale\n {4}does not cover yet\./);

  r = await proj.run();
  assert.equal(r.changed, false);

  proj.write('src/lib/A.svelte', svelte('\n\n\n.a { padding: var(--ds-spacing-md); color: #fff; }'));
  await proj.run();
  assert.doesNotMatch(proj.backlog(), /raw-spacing|fixed grid/);
  assert.match(proj.backlog(), /\| `hardcoded-color` \| 1 \|/);
});

test('exemptions: a deviation rule can be exempted per file; a scoping rule cannot', async () => {
  const files = { 'src/styles/primitives.css': '@scope (.x) { p { color: #123456; } }' };
  const ok = makeProject(files, { config: { exemptions: [{ files: ['src/styles/primitives.css'], rules: ['hardcoded-color'], why: 'Defines primitives the export lacks.' }] } });
  assert.deepEqual((await ok.run()).deviations, []);
  const bad = makeProject(files, { config: { exemptions: [{ files: ['src/styles/primitives.css'], rules: ['unscoped-style'], why: 'no' }] } });
  const r = await bad.run();
  assert.equal(r.code, 2);
  assert.match(r.output, /Scoping errors can't be exempted/);
});

test('a namespace that is not a prefix stops validate and says what to write', async () => {
  for (const namespace of ['--ds-', '<prefix>', '']) {
    const r = await makeProject({}, { root: { tokens: { namespace } } }).run();
    assert.equal(r.code, 2, namespace);
    assert.match(r.output, /`tokens\.namespace` in \.uxagent\/config\.json .* without its dashes/);
  }
});

test('unparseable CSS stops validate and points to lint', async () => {
  const r = await makeProject({ 'src/lib/broken.css': '@scope (.a) { p { color: red; ' }).run();
  assert.equal(r.code, 2);
  assert.match(r.output, /could not be parsed/);
});

// ---- Project layout and entry points -------------------------------------------------------

test('a missing .uxagent/config.json stops validate with exit code 2', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-validate-none-'));
  const lines = [];
  const { code } = await (await import('../../scripts/design-validator/validate.mjs')).validate({ root: dir, log: (l) => lines.push(l) });
  assert.equal(code, 2);
  assert.match(lines.join('\n'), /No \.uxagent\/config\.json/);
});

test('a missing token usage map stops validate', async () => {
  const proj = makeProject();
  fs.rmSync(path.join(proj.root, 'design-system/token-usage.json'));
  const r = await proj.run();
  assert.equal(r.code, 2);
  assert.match(r.output, /No token usage map at/);
});

test('the token prefix is tokens.namespace in the config, and nothing else', async () => {
  const files = { 'src/lib/A.svelte': svelte('.a { color: var(--zz-color-on-primary); }') };
  // A `namespace` left in the usage map is not read.
  const usageMap = { ...USAGE_MAP, namespace: 'other' };
  const set = await makeProject(files, { root: { tokens: { namespace: 'zz' } }, usageMap, manifest: null }).run();
  assert.deepEqual(set.deviations, []);
  // Not set, or null: the default, `ds`.
  for (const tokens of [undefined, {}, { namespace: null }]) {
    const r = await makeProject(files, { root: tokens ? { tokens } : {}, usageMap, manifest: null }).run();
    assert.equal(r.code, 0);
    assert.deepEqual(details(r.deviations, 'non-token-variable'), ['`--zz-color-on-primary` is a CSS variable outside the token namespace (`--ds-*`).']);
  }
});

test('validate.namespace is not a setting any more', async () => {
  const r = await makeProject({}, { config: { namespace: 'zz' } }).run();
  assert.equal(r.code, 2);
  assert.match(r.output, /`validate` in \.uxagent\/config\.json has an unknown key `namespace`/);
});

test('the root is found from cwd, and a subfolder works', async () => {
  const proj = makeProject({ 'src/lib/A.svelte': svelte('.a { padding: 20px; }') });
  const lines = [];
  const { validate } = await import('../../scripts/design-validator/validate.mjs');
  const r = await validate({ cwd: path.join(proj.root, 'src/lib'), log: (l) => lines.push(l) });
  assert.equal(r.code, 0);
  assert.deepEqual(summary(r.deviations), ['raw-spacing@3']);
});

test('cli: exit codes 0, 1 (--strict and scoping), 2 (no project, bad option, bad config)', async () => {
  const quiet = (cwd) => cli([], { cwd, log: () => {} });
  const proj = makeProject({ 'src/lib/A.svelte': svelte('.a { padding: 20px; }') });
  const opts = { cwd: proj.root, log: () => {} };
  assert.equal(await cli([], opts), 0);
  assert.equal(await cli(['--strict'], opts), 1);
  assert.equal(await cli(['--nope'], opts), 2);
  proj.write('src/lib/B.vue', '<template><i/></template>\n<style>\ni { margin: 0; }\n</style>\n');
  assert.equal(await cli([], opts), 1);
  assert.equal(await quiet(fs.mkdtempSync(path.join(os.tmpdir(), 'ds-validate-none-'))), 2);
  const bad = makeProject({}, { root: { tokens: { namespace: '<prefix>' } } });
  assert.equal(await cli([], { cwd: bad.root, log: () => {} }), 2);
});

test('cli: --help prints the options and exit codes, writes nothing, and needs no project', async () => {
  const none = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-validate-help-'));
  for (const flag of ['--help', '-h']) {
    const lines = [];
    assert.equal(await cli([flag], { cwd: none, log: (l) => lines.push(l) }), 0);
    const help = lines.join('\n');
    assert.match(help, /^Usage: npx uxagent design-validator \[--strict\] \[--app <name>\] \[--components-json\]/);
    for (const option of ['--strict', '--app <name>', '--components-json', 'Exit codes:']) assert.ok(help.includes(option), option);
    // Everything a run checks is named: styles, components, and with Tailwind the classes and the theme.
    for (const part of ['style rules', 'component checks', 'style={{ ... }}', 'Tailwind 4', 'class names', 'validate.tailwind.classes', 'tokens.engine', 'theme.css', 'a setting it cannot use']) assert.ok(help.includes(part), part);
  }
  assert.deepEqual(fs.readdirSync(none), []);
});

test('the manifest path comes from validate.manifest; a manifest that is not valid JSON stops validate', async () => {
  const proj = makeProject();
  proj.write('src/styles/tokens/manifest.json', '{ nope');
  const r = await proj.run();
  assert.equal(r.code, 2);
  assert.match(r.output, /Could not read the token manifest/);
});

test('with no validate.manifest, the manifest is manifest.json in the tokens folder', async () => {
  const options = { config: { manifest: null }, manifest: null };
  const before = await makeProject({}, options).run();
  assert.match(before.output, /No token manifest at design-system\/tokens\/manifest\.json, so Figma scope checks are off/);
  const after = await makeProject({ 'design-system/tokens/manifest.json': JSON.stringify(MANIFEST) }, options).run();
  assert.equal(after.code, 0);
  assert.doesNotMatch(after.output, /No token manifest/);
});

test('the generated stylesheet, tokens.css, is never checked', async () => {
  // The helper project has generated token CSS at src/styles/tokens/tokens.css.
  const config = { tokenFiles: [] };
  const named = await makeProject({}, { config, root: { tokens: { css: 'src/styles/tokens/tokens.css' } } }).run();
  assert.deepEqual(named.deviations, []);
  assert.deepEqual(named.scopingErrors, []);
  const notNamed = await makeProject({}, { config }).run();
  assert.deepEqual([...new Set(notNamed.deviations.map((d) => d.file))], ['src/styles/tokens/tokens.css']);
});

test('the backlog is written where paths.designSystem says', async () => {
  const proj = makeProject({ 'src/lib/A.svelte': svelte('.a { padding: 20px; }') });
  const cfgFile = path.join(proj.root, '.uxagent/config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgFile, 'utf8'));
  cfg.paths = { designSystem: 'ds-docs' };
  fs.writeFileSync(cfgFile, JSON.stringify(cfg));
  fs.cpSync(path.join(proj.root, 'design-system'), path.join(proj.root, 'ds-docs'), { recursive: true });
  const r = await proj.run();
  assert.equal(r.code, 0);
  assert.ok(fs.existsSync(path.join(proj.root, 'ds-docs/deviations-backlog.md')));
  assert.match(r.output, /Backlog updated: ds-docs\/deviations-backlog\.md/);
});

// ---- Component extensions ---------------------------------------------------------------

test('componentExtensions: a custom file type behaves like the framework it maps to', async () => {
  const files = {
    'src/lib/Plain.mdx': '<div class="a"/>\n<style>\n.a { margin: 0; }\n</style>\n',
    'src/lib/Scoped.mdx': '<div class="a"/>\n<style scoped>\n.a { margin: 0; }\n</style>\n',
  };
  const config = { include: ['src/**/*.{css,svelte,vue,astro,mdx}'], componentExtensions: { '.mdx': 'vue' } };
  const r = await makeProject(files, { config }).run();
  assert.deepEqual(r.scopingErrors.map((e) => `${e.file.split('/').pop()} ${e.detail}`), ['Plain.mdx `<style>` is not scoped.']);
  // Without the mapping the file is a plain stylesheet, which must use @scope.
  const r2 = await makeProject(files, { config: { include: config.include } }).run();
  assert.ok(r2.scopingErrors.every((e) => /outside `@scope`/.test(e.detail)));
});

test('componentExtensions: an unknown framework is a config error', async () => {
  const r = await makeProject({}, { config: { componentExtensions: { '.x': 'react' } } }).run();
  assert.equal(r.code, 2);
  assert.match(r.output, /maps \.x to `react`\. Use one of: svelte, vue, astro/);
});

test('designSystemConfig carries the project root and the custom component extensions', () => {
  const proj = makeProject({}, { config: { componentExtensions: { mdx: 'vue' } } });
  const c = designSystemConfig({ root: proj.root, extends: ['./stylelint.config.mjs'] });
  assert.deepEqual(c.extends, ['./stylelint.config.mjs']);
  assert.equal(c.rules['ds/raw-spacing'][1].root, proj.root);
  assert.equal(c.rules['ds/unscoped-style'][1].severity, 'error');
  assert.match(c.overrides[0].files[0], /mdx/);
  assert.throws(() => designSystemConfig({ root: fs.mkdtempSync(path.join(os.tmpdir(), 'ds-validate-none-')) }), /\.uxagent\/config\.json/);
});

test('token-not-for-direct-use: a variable hidden from publishing in Figma, used directly', async () => {
  const manifest = {
    ...MANIFEST,
    '--ds-tracking-small': { type: 'number', hidden: true },
    '--ds-ref-blue-500': { type: 'color', hidden: true },
    // A published token that points at the hidden one is the way to reach it.
    '--ds-type-body-tracking': { type: 'number', aliasOf: '--ds-tracking-small' },
  };
  const proj = makeProject({
    'src/lib/A.svelte': svelte(
      [
        '.a { letter-spacing: var(--ds-tracking-small); }',
        '.b { letter-spacing: var(--ds-type-body-tracking); }',
        '.c { color: var(--ds-ref-blue-500); }',
        '.d { margin: calc(var(--ds-tracking-small) * 2); }',
      ].join('\n'),
    ),
  }, { manifest });
  const r = await proj.run();
  assert.deepEqual(details(r.deviations, 'token-not-for-direct-use').sort(), [
    '`--ds-ref-blue-500` in `color` is not for direct use (hidden from publishing in Figma; group `primitive`).',
    '`--ds-tracking-small` in `letter-spacing` is not for direct use (hidden from publishing in Figma).',
    '`--ds-tracking-small` in `margin` is not for direct use (hidden from publishing in Figma).',
  ]);
  // The generated token CSS, where published tokens alias hidden ones, is never checked.
  assert.ok(!r.deviations.some((x) => x.file.endsWith('tokens.css')));
});

// The Tailwind class rules: primitive-class, arbitrary-value, off-scale-spacing,
// dark-variant-on-semantic, unknown-class (contract: "Tailwind projects" in design-in-code.md).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { details } from './helpers.mjs';
import { GLOBAL_CSS, classFindings, tailwindProject } from './tailwind-helpers.mjs';

const tsx = (classes) => `export const A = () => <div className="${classes}" />;\n`;

test('primitive-class: Tailwind defaults in a semantic namespace, not the theme or keywords', async () => {
  const p = tailwindProject({ 'src/A.tsx': tsx('bg-blue-600 text-white bg-black/50 rounded-lg shadow-md bg-primary rounded-md bg-transparent text-current p-4 text-sm') });
  const r = await p.run();
  assert.equal(r.code, 0);
  assert.deepEqual(classFindings(r), [
    'primitive-class bg-black/50',
    'primitive-class bg-blue-600',
    'primitive-class rounded-lg',
    'primitive-class shadow-md',
    'primitive-class text-white',
  ]);
  assert.deepEqual(details(r.deviations, 'primitive-class').sort(), [
    '`bg-black/50` reads a Tailwind primitive; colour comes from the semantic tier.',
    '`bg-blue-600` reads a Tailwind primitive; colour comes from the semantic tier.',
    '`rounded-lg` reads a Tailwind primitive; radius comes from the semantic tier.',
    '`shadow-md` reads a Tailwind primitive; shadow comes from the semantic tier.',
    '`text-white` reads a Tailwind primitive; colour comes from the semantic tier.',
  ]);
  assert.ok(r.deviations.filter((d) => d.rule === 'primitive-class').every((d) => d.file === 'src/A.tsx' && d.line === 1));
});

test('primitive-class: `semantic` says which namespaces must come from the theme', async () => {
  const p = tailwindProject({ 'src/A.tsx': tsx('bg-blue-600 rounded-lg shadow-md') }, { tailwind: { semantic: ['color'] } });
  assert.deepEqual(classFindings(await p.run()), ['primitive-class bg-blue-600']);
});

test('arbitrary-value: raw values in token categories, with the twin class when there is one', async () => {
  const p = tailwindProject({
    'src/A.tsx': tsx('p-[13px] focus-visible:ring-[3px] bg-[#ff0000] rounded-[2px] text-[0.8rem] min-w-[8rem] transition-[color,box-shadow] bg-[Canvas] p-[--spacing(4)] gap-[var(--gap)]'),
  });
  const r = await p.run();
  assert.deepEqual(classFindings(r), [
    'arbitrary-value bg-[#ff0000]',
    'arbitrary-value focus-visible:ring-[3px]',
    'arbitrary-value p-[13px]',
    'arbitrary-value rounded-[2px]',
    'arbitrary-value text-[0.8rem]',
  ]);
  const d = details(r.deviations, 'arbitrary-value');
  assert.ok(d.includes('`p-[13px]` sets a raw value in a spacing utility.'), d.join('\n'));
  assert.ok(d.includes('`focus-visible:ring-[3px]` sets a raw value in a ring width utility. `focus-visible:ring-3` writes the same CSS.'), d.join('\n'));
  assert.ok(d.includes('`bg-[#ff0000]` sets a raw value in a colour utility.'));
});

test('off-scale-spacing: spacing steps outside the scale, in any utility; `spacingSteps` sets the scale', async () => {
  const files = { 'src/A.tsx': tsx('p-13 -mt-13 size-9 h-[calc(--spacing(5.5))] p-4 p-px p-0 -mt-2') };
  const r = await tailwindProject(files).run();
  assert.deepEqual(classFindings(r), ['off-scale-spacing -mt-13', 'off-scale-spacing h-[calc(--spacing(5.5))]', 'off-scale-spacing p-13']);
  assert.ok(details(r.deviations, 'off-scale-spacing').includes("`p-13` is spacing step 13, which is not on the design system's spacing scale."));
  const own = await tailwindProject(files, { tailwind: { spacingSteps: [0, 2, 4, 5.5, 9, 13] } }).run();
  assert.deepEqual(classFindings(own), []);
});

test('dark-variant-on-semantic: a dark: colour, shadow or radius; not a layout utility', async () => {
  const r = await tailwindProject({ 'src/A.tsx': tsx('dark:bg-primary dark:hover:bg-surface/50 dark:rounded-md dark:hidden dark:p-4') }).run();
  assert.deepEqual(classFindings(r), [
    'dark-variant-on-semantic dark:bg-primary',
    'dark-variant-on-semantic dark:hover:bg-surface/50',
    'dark-variant-on-semantic dark:rounded-md',
  ]);
  assert.ok(details(r.deviations, 'dark-variant-on-semantic').includes("`dark:bg-primary` changes a colour for dark mode in the class. Put the dark value in the theme's Dark mode instead."));
});

test('unknown-class: classes that generate nothing, except markers and known classes', async () => {
  const files = {
    'src/A.tsx': [
      "import { buttonVariants } from './button';",
      "export const A = ({ active }) => <div className={cn('nope group peer/menu group/item origin-top-center toaster animate-in fade-in-0', buttonVariants({ variant: active ? 'outline' : 'ghost' }))} />;",
      '',
    ].join('\n'),
  };
  const r = await tailwindProject(files, { tailwind: { knownClasses: [{ class: 'toaster', for: "Sonner's root" }] } }).run();
  assert.deepEqual(classFindings(r), ['unknown-class nope', 'unknown-class origin-top-center']);
  assert.deepEqual(details(r.deviations, 'unknown-class').sort(), ['`nope` generates no CSS.', '`origin-top-center` generates no CSS.']);
  assert.ok(r.deviations.filter((d) => d.rule === 'unknown-class').every((d) => d.line === 2));
});

test('unknown-class: a class the file\'s own <style> block defines is known, in that file only', async () => {
  const r = await tailwindProject({
    'src/A.vue': '<template>\n  <div class="card p-4"><span :class="{ title: true, stray: on }">x</span></div>\n</template>\n<style scoped>\n.card { margin: 0 }\n.card .title { margin: 0 }\n</style>\n',
    'src/B.svelte': '<div class="card {on ? \'open\' : \'shut\'}" class:active={on}>x</div>\n<style>\n  .open, .active { margin: 0 }\n</style>\n',
    'src/C.astro': '---\n---\n<div class="hero nope">x</div>\n<style>\n  .hero { margin: 0 }\n</style>\n',
  }).run();
  assert.deepEqual(r.deviations.filter((d) => d.rule === 'unknown-class').map((d) => `${d.file}:${d.line} ${d.detail}`).sort(), [
    'src/A.vue:2 `stray` generates no CSS.',
    'src/B.svelte:1 `card` generates no CSS.',
    'src/B.svelte:1 `shut` generates no CSS.',
    'src/C.astro:3 `nope` generates no CSS.',
  ]);
});

test('the shadcn `cn` helper adds nothing to the class lists that were not checked', async () => {
  const r = await tailwindProject({
    'src/lib/utils.ts': 'import { clsx, type ClassValue } from "clsx"\nimport { twMerge } from "tailwind-merge"\n\nexport function cn(...inputs: ClassValue[]) {\n  return twMerge(clsx(inputs))\n}\n',
    'src/A.tsx': tsx('p-4'),
  }).run();
  assert.deepEqual(r.classesUnchecked, []);
  assert.doesNotMatch(r.output, /not checked, because/);
});

test('an exemption with `classes` covers those classes, as written or by their utility', async () => {
  const files = { 'src/ui/A.tsx': tsx('p-13 hover:p-13 p-15 dark:bg-primary') };
  const exemptions = [
    { files: 'src/ui/**', rules: ['off-scale-spacing'], classes: ['p-13'], why: 'upstream' },
    { files: 'src/ui/**', rules: ['dark-variant-on-semantic'], why: 'upstream' },
  ];
  const r = await tailwindProject(files, { config: { exemptions } }).run();
  assert.deepEqual(classFindings(r), ['off-scale-spacing p-15']);
});

test('Vue, HTML, Svelte, cva and @apply are read', async () => {
  const r = await tailwindProject({
    'src/A.vue': '<template>\n  <div class="p-13" :class="[active && \'bg-blue-600\', { \'nope\': x }]"></div>\n</template>\n<script setup>\nconst active = true\n</script>\n',
    'src/index.html': '<!doctype html>\n<body class="text-white"></body>\n',
    'src/B.svelte': '<div class:p-15={on}></div>\n',
    'src/variants.ts': "import { cva } from 'class-variance-authority';\nexport const v = cva('p-13', {\n  variants: { tone: { loud: 'bg-blue-600' } },\n  defaultVariants: { tone: 'loud' },\n});\n",
    'src/extra.css': '.x { @apply rounded-lg; }\n',
  }).run();
  assert.deepEqual(r.deviations.filter((d) => d.file !== 'src/index.css').map((d) => `${d.file}:${d.line} ${d.rule}`).sort(), [
    'src/A.vue:2 off-scale-spacing',
    'src/A.vue:2 primitive-class',
    'src/A.vue:2 unknown-class',
    'src/B.svelte:1 off-scale-spacing',
    'src/extra.css:1 primitive-class',
    'src/index.html:2 primitive-class',
    'src/variants.ts:2 off-scale-spacing',
    'src/variants.ts:3 primitive-class',
  ]);
});

test('class lists built at run time are counted, never evaluated', async () => {
  const r = await tailwindProject({ 'src/A.tsx': 'export const A = ({ styles, n }) => <div className={cn(styles, `p-${n} p-13`)} />;\n' }).run();
  assert.deepEqual(classFindings(r), ['off-scale-spacing p-13']);
  assert.deepEqual(r.classesUnchecked, [{ file: 'src/A.tsx', count: 2 }]);
  assert.match(r.output, /2 class lists in 1 file were not checked, because they are built at run time/);
});

test('without the engine or the opt-in, the classes are not checked, and the summary offers it', async () => {
  const p = tailwindProject({ 'src/A.tsx': tsx('bg-blue-600 nope') }, { tailwind: { classes: null } });
  const r = await p.run();
  assert.deepEqual(classFindings(r), []);
  assert.match(r.output, /The app `web` uses Tailwind, but its classes aren't checked\. To check them, set `validate\.tailwind\.classes` to true/);
});

test('an app whose package.json does not list tailwindcss is not checked', async () => {
  const p = tailwindProject({ 'src/A.tsx': tsx('bg-blue-600'), 'package.json': '{"name":"app"}' });
  assert.deepEqual(classFindings(await p.run()), []);
});

test('Tailwind 3, or Tailwind not installed, stops the run with exit 2 and says why', async () => {
  const old = tailwindProject({ 'src/A.tsx': tsx('p-4'), 'node_modules/tailwindcss/package.json': JSON.stringify({ name: 'tailwindcss', version: '3.4.17' }) }, { link: false });
  const r = await old.run();
  assert.equal(r.code, 2);
  assert.match(r.output, /design-validator: the app `web` uses Tailwind 3\.4\.17\. The Tailwind checks need Tailwind 4, whose theme is CSS\./);
  const none = await tailwindProject({ 'src/A.tsx': tsx('p-4') }, { link: false }).run();
  assert.equal(none.code, 2);
  assert.match(none.output, /lists tailwindcss in its package\.json, but it is not installed\. Install the app's dependencies/);
});

test('class findings go to the backlog, and --strict fails on them', async () => {
  const p = tailwindProject({ 'src/A.tsx': tsx('p-13') });
  const r = await p.run({ strict: true });
  assert.equal(r.code, 1);
  assert.match(p.backlog(), /\*\*L1 · off-scale-spacing\*\* — `p-13` is spacing step 13/);
});

test('an @apply of a Tailwind default in the global stylesheet still lets every class be checked', async () => {
  const css = `${GLOBAL_CSS}\n.legacy { @apply bg-blue-600 p-4; }\n`;
  const r = await tailwindProject({ 'src/A.tsx': tsx('rounded-lg bg-primary p-13') }, { css }).run();
  assert.deepEqual(classFindings(r), ['off-scale-spacing p-13', 'primitive-class bg-blue-600', 'primitive-class rounded-lg']);
  assert.doesNotMatch(r.output, /were not checked/);
});

test('an @apply in a stylesheet the global one imports turns off only primitive-class, and says so', async () => {
  const css = `@import "tailwindcss";\n@import "./legacy.css";\n@theme inline { --color-primary: #123456; }\n`;
  const r = await tailwindProject({ 'src/legacy.css': '.legacy { @apply bg-blue-600; }\n', 'src/A.tsx': tsx('rounded-lg p-13 nope') }, { css }).run();
  assert.deepEqual(classFindings(r), ['off-scale-spacing p-13', 'unknown-class nope']);
  assert.match(r.output, /In the app `web`, `primitive-class` was not checked: .*the other class rules ran/);
});

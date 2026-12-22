// Finding class lists in source files (class-names.mjs).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findClasses, splitClasses } from '../../scripts/design-validator/class-names.mjs';

const list = (text, ext = '.tsx', opts) => findClasses(text, ext, opts).classes.map((c) => c.cls);

test('a class list splits on whitespace outside brackets', () => {
  assert.deepEqual(splitClasses("  p-2 [&_svg:not([class*='size-'])]:size-4\n  h-[calc(100%_-_2px)] ").map((c) => c.cls), [
    'p-2', "[&_svg:not([class*='size-'])]:size-4", 'h-[calc(100%_-_2px)]',
  ]);
});

test('JSX: className strings, braces, template literals, and the lines', () => {
  const r = findClasses("const a = <div className=\"p-2 m-1\" />;\nconst b = <i className={'p-3'} />;\nconst c = <b className={`p-4 ${x} p-5`} />;\n", '.tsx');
  assert.deepEqual(r.classes, [
    { cls: 'p-2', line: 1 }, { cls: 'm-1', line: 1 }, { cls: 'p-3', line: 2 }, { cls: 'p-4', line: 3 }, { cls: 'p-5', line: 3 },
  ]);
  assert.equal(r.unchecked, 1);
});

test('cn and friends: strings through &&, ||, ??, ? :, arrays and object keys; not comparisons or other calls', () => {
  const text = "cn('a', on && 'b', x || 'c', y ?? 'd', z ? 'e' : 'f', ['g', 'h'], { 'i j': on, k: off }, variant === 'ghost' && 'l', buttonVariants({ variant: 'outline' }), className)";
  assert.deepEqual(list(text, '.ts'), ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l']);
  for (const fn of ['clsx', 'classnames', 'cx', 'twMerge', 'twJoin']) assert.deepEqual(list(`${fn}('p-1')`, '.ts'), ['p-1']);
  assert.deepEqual(list("myCn('p-1')", '.ts'), []);
  assert.deepEqual(list("myCn('p-1')", '.ts', { functions: ['myCn'] }), ['p-1']);
});

test('cva and tv: the base, variant values and compound classes, never defaultVariants', () => {
  const text = `const v = cva("base", {
  variants: { size: { sm: "h-8", lg: ["h-10", "px-6"] } },
  compoundVariants: [{ size: "sm", class: "rounded-md" }],
  defaultVariants: { size: "sm" },
});
const t = tv({ base: "tv-base", slots: { icon: "size-4" }, variants: { tone: { loud: { icon: "text-primary" } } } });
`;
  assert.deepEqual(list(text, '.ts'), ['base', 'h-8', 'h-10', 'px-6', 'rounded-md', 'tv-base', 'size-4', 'text-primary']);
});

test('what is built at run time is counted: a variable, a call it does not know, a ${…}', () => {
  const r = findClasses("const a = <div className={styles} />;\nconst b = <div className={cn(make(), 'p-2', `p-${n}`)} />;\nconst c = <div className={cn(props.className, labelClassName, defaultClassNames.root)} />;\n", '.tsx');
  assert.deepEqual(r.classes.map((c) => c.cls), ['p-2']);
  assert.equal(r.unchecked, 3);
});

test('String.raw keeps its backslashes', () => {
  assert.deepEqual(list('cn(String.raw`rtl:**:[.rdp-button\\_next>svg]:rotate-180`)', '.ts'), ['rtl:**:[.rdp-button\\_next>svg]:rotate-180']);
});

test('Vue, Svelte, Astro, HTML and @apply', () => {
  assert.deepEqual(list('<template><div class="a" :class="[on && \'b\', { c: x }]" v-bind:class="\'d\'"></div></template>', '.vue'), ['a', 'b', 'c', 'd']);
  assert.deepEqual(list('<div class="a" class:active={on} class:b></div>', '.svelte'), ['a', 'active', 'b']);
  assert.deepEqual(list("---\nconst x = 1;\n---\n<div class:list={['a', { b: x }]}></div>", '.astro'), ['a', 'b']);
  assert.deepEqual(list('<!-- class="no" -->\n<p class="a b"></p>', '.html'), ['a', 'b']);
  const css = findClasses('.x { @apply p-2 hover:p-3; }\n/* @apply no; */\n.y {\n  @apply m-1 !important;\n}\n', '.css');
  assert.deepEqual(css.classes, [{ cls: 'p-2', line: 1 }, { cls: 'hover:p-3', line: 1 }, { cls: 'm-1', line: 4 }]);
});

test('comments are not read', () => {
  assert.deepEqual(list("// cn('no')\n/* <div className=\"no\" /> */\ncn('yes')", '.tsx'), ['yes']);
});

test('@apply in a component\'s <style> block, and concatenation with a value built at run time', () => {
  const vue = '<template>\n  <div class="p-4" />\n</template>\n<style scoped>\n.x { @apply bg-blue-600 rounded-lg; }\n</style>\n';
  assert.deepEqual(findClasses(vue, '.vue').classes.map((c) => `${c.cls}:${c.line}`).sort(), ['bg-blue-600:5', 'p-4:2', 'rounded-lg:5']);
  const plus = findClasses('export const A = () => <div className={"p-4 bg-" + color + "-500 m-2"} />;\n', '.tsx');
  assert.deepEqual(plus.classes.map((c) => c.cls), ['p-4', 'm-2']);
  assert.equal(plus.unchecked, 1);
  assert.deepEqual(findClasses('const a = cn("p-4 " + "m-2");\n', '.ts').classes.map((c) => c.cls), ['p-4', 'm-2']);
});

test('Svelte: `{…}` in a quoted class value is an expression, never a class', () => {
  const r = findClasses(
    [
      '<script>let active = true;</script>',
      '<button class="p-4 {active ? \'bg-primary\' : \'bg-surface\'} rounded-md">x</button>',
      '<div class="p-2 {cls}">y</div>',
      '<p class="m-1 bg-{tone}-500 {size}-lg m-2">z</p>',
      '<i class="p-3 {open ? "is-open" : \'\'} p-5"></i>',
      "<b class='m-3 {cn(\"m-4\", extra)}'></b>",
      '',
    ].join('\n'),
    '.svelte',
  );
  assert.deepEqual(r.classes.map((c) => `${c.cls}:${c.line}`), [
    'p-4:2', 'rounded-md:2', 'bg-primary:2', 'bg-surface:2',
    'p-2:3',
    'm-1:4', 'm-2:4',
    'p-3:5', 'p-5:5', 'is-open:5',
    'm-3:6', 'm-4:6',
  ]);
  // `{cls}`, `bg-{tone}-500`, `{size}-lg`, and `extra` are built at run time.
  assert.equal(r.unchecked, 4);
});

test('other templating in a class value is counted, and a brace that never closes is read as before', () => {
  const html = findClasses('<p class="btn {{ extra }} p-2">x</p>\n<p class="a {% if on %}b{% endif %} c">y</p>\n', '.html');
  assert.deepEqual(html.classes.map((c) => c.cls), ['btn', 'p-2', 'a', 'c']);
  assert.equal(html.unchecked, 3);
  const open = findClasses('<p class="a {b">x</p>\n<p class="c">y</p>\n', '.html');
  assert.deepEqual(open.classes.map((c) => c.cls), ['a', '{b', 'c']);
  // In JSX a quoted className is a plain string.
  assert.deepEqual(list('const a = <div className="p-2 m-1" />;'), ['p-2', 'm-1']);
});

test('the definition of a class function is not a class list built at run time', () => {
  const shadcn = 'import { clsx, type ClassValue } from "clsx"\nimport { twMerge } from "tailwind-merge"\n\nexport function cn(...inputs: ClassValue[]) {\n  return twMerge(clsx(inputs))\n}\n';
  assert.deepEqual(findClasses(shadcn, '.ts'), { classes: [], unchecked: 0, defined: new Set() });
  for (const text of [
    'export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));\n',
    'export const cn = (...inputs: ClassValue[]) =>\n  twMerge(clsx(inputs));\n',
    'const cn = (...inputs) => {\n  return twMerge(clsx(inputs));\n};\n',
    'export const cn = function (...inputs) { return twMerge(clsx(inputs)); };\n',
    'export default function cx(...args) { return classnames(args); }\n',
    'function cn<T extends ClassValue>(...inputs: T[]): string {\n  return twMerge(clsx(inputs));\n}\n',
    'const cx = (a, b) => clsx(a, b)\n',
  ]) {
    assert.equal(findClasses(text, '.ts').unchecked, 0, text);
  }
  // A literal in the helper is still read, and code after the definition is read as ever.
  const after = findClasses("function cn(...inputs) {\n  return twMerge('antialiased', clsx(inputs));\n}\nexport const a = cn('p-2', props.size);\nexport const b = cn(make());\n", '.ts');
  assert.deepEqual(after.classes.map((c) => `${c.cls}:${c.line}`), ['antialiased:2', 'p-2:4']);
  assert.equal(after.unchecked, 2);
  // A project's own class function, too.
  assert.equal(findClasses('export function classes(...parts) { return clsx(parts); }\n', '.ts', { functions: ['classes'] }).unchecked, 0);
});

test('the classes a component file\'s own <style> blocks define', () => {
  const vue = '<template><div class="card p-4"></div></template>\n<style scoped>\n.card { margin: 0 }\n.card > .title:hover, .a.b::before { margin: .5rem }\n/* .not-this { } */\n@media (min-width: 10.5px) { .wide { margin: 0 } }\n.sm\\:stack { background: url(img.png) }\n:global(.outer) .inner { margin: 0 }\n</style>\n<style>\n.second { .nested { margin: 0 } }\n</style>\n';
  assert.deepEqual([...findClasses(vue, '.vue').defined].sort(), ['a', 'b', 'card', 'inner', 'nested', 'outer', 'second', 'sm:stack', 'title', 'wide']);
  assert.deepEqual([...findClasses('<div class="x"></div>\n<style>\n  .x { color: red; }\n</style>\n', '.svelte').defined], ['x']);
  assert.deepEqual([...findClasses('---\n---\n<div class="x"></div>\n<style>\n  .x, .y { color: red; }\n</style>\n', '.astro').defined], ['x', 'y']);
  assert.deepEqual([...findClasses('.x { color: red }', '.css').defined], []);
  assert.deepEqual([...findClasses('const css = ".x { color: red }";', '.tsx').defined], []);
});

test('a class read from a CSS module is not a class list built at run time', () => {
  const r = findClasses(
    "import s from './A.module.css';\nimport * as t from './B.module.scss';\nimport other from './other';\nexport const A = () => <div className={s.card}><p className={`${s.title} p-4`}>x</p><i className={cn(t['my-icon'], 'p-2', other.x)} /><b className={`${s.a}-${n} m-1`} /></div>;\n",
    '.tsx',
  );
  assert.deepEqual(r.classes.map((c) => c.cls), ['p-4', 'p-2', 'm-1']);
  // `other.x` and `${s.a}-${n}` are counted (the second once per `${…}` that is not a module read).
  assert.equal(r.unchecked, 2);
  assert.equal(findClasses('<template><div :class="[$style.card, \'p-2\']"></div></template>\n<style module>\n.card { margin: 0 }\n</style>\n', '.vue').unchecked, 0);
});

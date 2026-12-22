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

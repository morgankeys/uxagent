// What `stack-setup` adds to a prototype in a workspace started from a starter design
// system with its default stack (`starter` in the config, `stack: "default"`).
//
// The starter's theme is built on Tailwind, so every prototype gets Tailwind v4, the
// fonts, and a global stylesheet that loads the theme, whatever its stack. A React
// prototype also gets the starter's components, helpers, components.json, and the `@`
// alias they import through. Everything comes from the starter's folder in the installed
// uxagent package (starters/<name>/), which this reads as data.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PKG = path.dirname(fileURLToPath(import.meta.resolve('uxagent/package.json')));

// The starter's React stack: its stack.json, with `dir` and the starter's `title`. Null in
// a workspace with no starter, or one whose stack is not the default.
export function starterStack(config) {
  const recorded = config.starter;
  if (!recorded || recorded.stack !== 'default') return null;
  const file = path.join(PKG, 'starters', recorded.name, 'starter.json');
  if (!fs.existsSync(file)) return null;
  const starter = JSON.parse(fs.readFileSync(file, 'utf8'));
  const rel = starter.stacks?.default?.react;
  if (!rel) return null;
  const dir = path.resolve(path.dirname(file), rel);
  return { ...JSON.parse(fs.readFileSync(path.join(dir, 'stack.json'), 'utf8')), title: starter.title, dir };
}

// Where each of the starter's components is in a React prototype: [{ name, copy }], with
// `copy` from the prototype's folder. The registry records them (registry.mjs).
export const componentFiles = (starter) => starter.components
  .map((name) => ({ name, copy: `src/components/ui/${name}.tsx` }))
  .filter((c) => fs.existsSync(path.join(starter.dir, 'files', c.copy)));

// The starter's supplemental stylesheet as `from`, a folder, imports it. Null when the
// project has none.
export function starterSupplemental(config, from) {
  if (config.starter?.stack !== 'default') return null;
  const rel = `${config.paths.supplemental}/${config.starter.name}.css`;
  return fs.existsSync(config.abs(rel)) ? path.posix.relative(from, rel) : null;
}

// The same template language as setup's: `{{name}}`, and
// `/* if:flag */ … /* else */ … /* endif */`.
export function render(text, vars = {}, flags = {}) {
  return text
    .replace(/^\/\* if:(\w+) \*\/\n([\s\S]*?)(?:^\/\* else \*\/\n([\s\S]*?))?^\/\* endif \*\/\n/gm, (_, flag, yes, no = '') => (flags[flag] ? yes : no))
    .replace(/\{\{(\w+)\}\}/g, (match, name) => vars[name] ?? match);
}

// A tsconfig as the scaffolder writes it: JSON with comments.
const readJsonc = (file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''));

// Adds the starter to a freshly prepared prototype in `dir`. `stack` is stack-setup's
// stack (stacks.mjs); `tokens` says where the theme is from the global stylesheet, and
// whether it exists yet. Returns the lines for "What it did".
export function addStarter(dir, stack, starter, tokens) {
  const did = [];
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), text);
  };
  const template = (name) => fs.readFileSync(path.join(starter.dir, 'templates', name), 'utf8');
  const react = stack.id === 'react';

  const pkgFile = path.join(dir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
  const wanted = Object.entries(starter.dependencies).filter(([name]) => react || starter.styling.includes(name));
  pkg.dependencies = { ...pkg.dependencies, ...Object.fromEntries(wanted) };
  fs.writeFileSync(pkgFile, `${JSON.stringify(pkg, null, 2)}\n`);

  // The stack's Vite config, with Tailwind's plugin. React's also maps `@` to src/, which
  // the components import through.
  write('vite.config.ts', template(`vite.config.${stack.id}.ts`));
  write(stack.globalStylesheet, render(template('index.css'), { theme: tokens.tokens, supplemental: tokens.supplemental }, { theme: tokens.ready, supplemental: Boolean(tokens.supplemental) }));
  did.push(`Added Tailwind v4 and the fonts of the ${starter.title} starter's theme, and wrote ${stack.globalStylesheet} to load them and the theme`);

  if (react) {
    const files = path.join(starter.dir, 'files');
    const walk = (rel) => fs.readdirSync(path.join(files, rel), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.posix.join(rel, e.name)) : [path.posix.join(rel, e.name)]));
    for (const rel of walk('.').map((r) => r.replace(/^\.\//, ''))) write(rel, fs.readFileSync(path.join(files, rel), 'utf8'));
    write('components.json', render(template('components.json'), { css: stack.globalStylesheet }));
    // The `@` alias, for TypeScript and for the shadcn CLI, which reads it from tsconfig.json.
    for (const name of ['tsconfig.json', 'tsconfig.app.json']) {
      const file = path.join(dir, name);
      if (!fs.existsSync(file)) continue;
      const json = readJsonc(file);
      json.compilerOptions = { ...json.compilerOptions, paths: { ...json.compilerOptions?.paths, '@/*': ['./src/*'] } };
      fs.writeFileSync(file, `${JSON.stringify(json, null, 2)}\n`);
    }
    did.push(`Copied the ${starter.title} starter's ${starter.components.length} components into src/components/ui/, with src/lib/, src/hooks/, components.json, and the \`@\` alias`);
  }
  return did;
}

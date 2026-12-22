// Builds the design-system Stylelint config. The validator uses it, and so can an editor
// (see editor-config.mjs). `lint`'s own config never
// loads it.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findRoot, loadConfig, ConfigError } from 'uxagent/config';
import { GATE_RULES, INLINE_RULES, STYLE_RULES, resolveComponentExtensions } from './settings.mjs';

const pluginPath = fileURLToPath(new URL('./plugin.mjs', import.meta.url));

// Stylelint loads a custom syntax given by name from where Stylelint is, and postcss-html
// is not one of its dependencies. Where nothing is hoisted (a pnpm workspace) Stylelint
// cannot see it, so the path is found from here, where uxagent's peer dependencies are.
// If it is not installed, the name is left for Stylelint to report.
function postcssHtml() {
  try {
    return fileURLToPath(import.meta.resolve('postcss-html'));
  } catch {
    return 'postcss-html';
  }
}

// `root` is the project root; when omitted it is found from the current folder.
export function designSystemConfig({ root, extends: base } = {}) {
  const projectRoot = root ? path.resolve(root) : findRoot();
  if (!projectRoot) {
    throw new ConfigError('No .uxagent/config.json found here or in a parent folder. Run `npx uxagent setup` first.');
  }
  const rules = {};
  for (const id of STYLE_RULES) {
    rules[`ds/${id}`] = [true, { root: projectRoot, severity: GATE_RULES.includes(id) ? 'error' : 'warning' }];
  }
  // Component files (and HTML) carry their styles in <style> blocks, which postcss-html reads.
  const extensions = Object.keys(resolveComponentExtensions(loadConfig({ root: projectRoot }).validate))
    .map((e) => e.slice(1));
  return {
    ...(base ? { extends: base } : {}),
    plugins: [pluginPath],
    rules,
    overrides: [{ files: [`**/*.{${[...new Set([...extensions, 'html'])].join(',')}}`], customSyntax: postcssHtml() }],
  };
}

// The config for the CSS the validator builds from inline styles in JSX (inline-styles.mjs):
// the deviation rules alone, each told that what it reads is an inline style. An editor
// never loads it, because the editor's Stylelint does not read JSX.
export function inlineStyleConfig({ root }) {
  const rules = {};
  for (const id of INLINE_RULES) rules[`ds/${id}`] = [true, { root: path.resolve(root), inline: true, severity: 'warning' }];
  return { plugins: [pluginPath], rules };
}

// The language of a <style> block, the way postcss-html reads it: from `type="text/x-scss"`
// or `lang="scss"`, else CSS.
function blockLanguage(attrs) {
  const value = (name) => new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(attrs)?.slice(1).find((v) => v !== undefined);
  const lang = /^\w+\/(?:x-)?(\w+)$/.exec(value('type') ?? '')?.[1] ?? /^(\w+)(?:\?.+)?$/.exec(value('lang') ?? '')?.[1] ?? 'css';
  const name = lang.toLowerCase();
  if (name === 'postcss') return 'css';
  if (name === 'styl') return 'stylus';
  return name === 'sss' ? 'sugarss' : name;
}

// The <style> blocks of a component file that Stylelint never sees: postcss-html leaves out
// a block written in a language it has no parser for (`lang="scss"`, `less`, `sass`,
// `stylus`), so no rule runs on it. Returns the language of each such block, in file order.
// `text` is the file's content. A block that is empty is not one.
export async function unreadStyleBlocks(file, text) {
  const blocks = [];
  const markup = text.replace(/<!--[\s\S]*?-->/g, (m) => ' '.repeat(m.length));
  for (const m of markup.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style\s*>/gi)) {
    const language = blockLanguage(m[1]);
    const start = m.index + m[0].indexOf('>') + 1;
    if (language !== 'css' && m[2].trim()) blocks.push({ language, start, end: start + m[2].length });
  }
  if (!blocks.length) return [];
  // What postcss-html did read, when a project has the parser for a language installed.
  let read = [];
  try {
    const syntax = (await import(pathToFileURL(postcssHtml()).href)).default;
    read = syntax.parse(text, { from: file }).nodes.filter((root) => !root.source?.inline).map((root) => root.source?.start?.offset ?? -1);
  } catch {
    // It could not be asked: the languages above are the ones it needs a parser for.
  }
  return blocks.filter((b) => !read.some((offset) => offset >= b.start && offset <= b.end)).map((b) => b.language);
}

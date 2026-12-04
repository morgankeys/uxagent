// Builds the design-system Stylelint config. The validator uses it, and so can an editor
// (see editor-config.mjs). `lint`'s own config never
// loads it.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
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

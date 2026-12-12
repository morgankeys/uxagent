// Compound styles: `design-system/tokens/styles.json`, written by the figma-styles skill
// from the Figma file's saved styles. Each style names the token variables that make it
// up; the build writes one utility class per style into the token CSS, so a class sets
// all of them together through var() references.
//
//   {
//     "styles": {
//       "body-md": {                          the class is .<namespace>-body-md
//         "figma": "Body/Medium",             the style's name in Figma (optional)
//         "kind": "text",                     text, effect, color, or grid (optional)
//         "description": "Default body copy", (optional)
//         "properties": {                     CSS property → token, written after the prefix
//           "font-size": "type-body-md-size",
//           "font-weight": "type-body-md-weight",
//           "line-height": "type-body-md-line-height"
//         },
//         "unbound": { "letter-spacing": "0.2px" }   settings Figma fixes without a variable
//       }                                            (optional; recorded, not written)
//     }
//   }
import fs from 'node:fs';
import { PipelineError } from './errors.mjs';
import { cssPrefix } from './tokens.mjs';

export const STYLE_NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const PROPERTY = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const STYLE_KEYS = ['figma', 'kind', 'description', 'properties', 'unbound'];
const KINDS = ['text', 'effect', 'color', 'grid'];

// The styles file, checked. Returns [] when it does not exist. `rel` names it in messages.
export function readStyles(file, rel) {
  if (!fs.existsSync(file)) return [];
  let json;
  try {
    json = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    throw new PipelineError(`${rel} is not valid JSON: ${err.message}`, 2);
  }
  const bad = (msg) => new PipelineError(`${rel}: ${msg}`, 2);
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw bad('it should hold an object with `styles`.');
  const extra = Object.keys(json).filter((k) => k !== 'styles' && !k.startsWith('$'));
  if (extra.length) throw bad(`unknown key${extra.length === 1 ? '' : 's'} ${extra.map((k) => `\`${k}\``).join(', ')}. The file holds \`styles\`.`);
  const styles = json.styles ?? {};
  if (typeof styles !== 'object' || Array.isArray(styles)) throw bad('`styles` should map each style\'s name to its settings.');
  const out = [];
  for (const [name, style] of Object.entries(styles)) {
    if (!STYLE_NAME.test(name)) throw bad(`the style name \`${name}\` should be lowercase words joined by dashes, like \`body-md\`. It becomes the class name.`);
    if (!style || typeof style !== 'object' || Array.isArray(style)) throw bad(`the style \`${name}\` should be an object with \`properties\`.`);
    const unknown = Object.keys(style).filter((k) => !STYLE_KEYS.includes(k) && !k.startsWith('$'));
    if (unknown.length) throw bad(`the style \`${name}\` has the unknown key${unknown.length === 1 ? '' : 's'} ${unknown.map((k) => `\`${k}\``).join(', ')}. Use: ${STYLE_KEYS.join(', ')}.`);
    if (style.kind !== undefined && !KINDS.includes(style.kind)) throw bad(`the style \`${name}\` has kind \`${style.kind}\`. Use one of: ${KINDS.join(', ')}.`);
    const props = style.properties;
    if (!props || typeof props !== 'object' || Array.isArray(props) || !Object.keys(props).length) {
      throw bad(`the style \`${name}\` needs \`properties\`: each CSS property it sets, with the token it takes.`);
    }
    for (const [prop, token] of Object.entries(props)) {
      if (!PROPERTY.test(prop)) throw bad(`the style \`${name}\` sets \`${prop}\`, which is not a CSS property name.`);
      if (typeof token !== 'string' || !token.trim()) throw bad(`the style \`${name}\` gives \`${prop}\` no token.`);
      if (token.startsWith('--') || token.startsWith('var(')) {
        throw bad(`the style \`${name}\` gives \`${prop}\` the value \`${token}\`. Write the token after the prefix, e.g. \`type-body-size\` for --<namespace>-type-body-size.`);
      }
    }
    const unbound = style.unbound ?? {};
    if (typeof unbound !== 'object' || Array.isArray(unbound)) throw bad(`the style \`${name}\`'s \`unbound\` should map a CSS property to the value Figma gives it.`);
    out.push({ name, figma: style.figma, properties: { ...props }, unbound: { ...unbound } });
  }
  return out;
}

// Tokens a style names that are not in the build: one problem line each.
export function styleProblems(styles, namespace, names, rel) {
  const problems = [];
  for (const s of styles) {
    for (const [prop, token] of Object.entries(s.properties)) {
      if (!names.has(`${cssPrefix(namespace)}${token}`)) {
        problems.push(`${rel}: the style \`${s.name}\` sets ${prop} from \`${token}\`, but the export has no ${cssPrefix(namespace)}${token}. Correct the style, or export the variable.`);
      }
    }
  }
  return problems;
}

export const className = (namespace, name) => (namespace ? `${namespace}-${name}` : name);

// The CSS for the style classes, or '' when there are none. With Tailwind each style is a
// custom utility (`@utility <name>`), so variants like `md:` and `hover:` work on it.
export function renderStyles(styles, namespace, rel, engine = null) {
  if (!styles.length) return '';
  const blocks = styles.map((s) => {
    const label = s.figma ? ` /* ${String(s.figma).replace(/\*\//g, '* /')} */` : '';
    const decls = Object.entries(s.properties).map(([prop, token]) => `  ${prop}: var(${cssPrefix(namespace)}${token});`);
    const head = engine === 'tailwind' ? `@utility ${className(namespace, s.name)}` : `.${className(namespace, s.name)}`;
    return `${head} {${label}\n${decls.join('\n')}\n}`;
  });
  return `/* Styles from ${rel}: one ${engine === 'tailwind' ? 'Tailwind utility' : 'utility class'} per compound style. */\n${blocks.join('\n\n')}`;
}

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
//     },
//     "shadows": {                            Figma's shadow effect styles (optional)
//       "md": {                               the variable is --<namespace>-shadow-md
//         "figma": "shadow/md",               (optional)
//         "description": "Raised cards",      (optional)
//         "layers": [                         one per drop or inner shadow, top first
//           { "x": 0, "y": 4, "blur": 6, "spread": -1, "color": "#0000001A" },
//           { "x": 0, "y": 0, "blur": 0, "spread": 3, "token": "color-ring", "inset": true }
//         ]                                   a colour is a hex value, or the token Figma
//       }                                     binds it to, written after the prefix
//     }
//   }
//
// A shadow is one value made of several numbers and colours, which Figma variables can't
// hold, so it comes from the effect style. The build writes each as a variable, and with
// Tailwind bridges it to Tailwind's --shadow-<name>, so shadow-md reads the theme.
import fs from 'node:fs';
import { PipelineError } from './errors.mjs';

export const STYLE_NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const PROPERTY = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const STYLE_KEYS = ['figma', 'kind', 'description', 'properties', 'unbound'];
const KINDS = ['text', 'effect', 'color', 'grid'];
const FILE_KEYS = ['styles', 'shadows'];
export const SHADOW_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SHADOW_KEYS = ['figma', 'description', 'layers'];
const LAYER_KEYS = ['x', 'y', 'blur', 'spread', 'color', 'token', 'inset'];
const HEX = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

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
  const extra = Object.keys(json).filter((k) => !FILE_KEYS.includes(k) && !k.startsWith('$'));
  if (extra.length) throw bad(`unknown key${extra.length === 1 ? '' : 's'} ${extra.map((k) => `\`${k}\``).join(', ')}. The file holds \`styles\` and \`shadows\`.`);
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

// The shadows in the styles file, checked: [{ name, figma, description, layers }]. [] when
// the file or its `shadows` does not exist.
export function readShadows(file, rel) {
  if (!fs.existsSync(file)) return [];
  const json = JSON.parse(fs.readFileSync(file, 'utf8')); // readStyles has checked it parses
  const bad = (msg) => new PipelineError(`${rel}: ${msg}`, 2);
  const shadows = json?.shadows ?? {};
  if (!shadows || typeof shadows !== 'object' || Array.isArray(shadows)) throw bad('`shadows` should map each shadow\'s name to its layers.');
  const out = [];
  for (const [name, shadow] of Object.entries(shadows)) {
    const where = `the shadow \`${name}\``;
    if (!SHADOW_NAME.test(name)) throw bad(`the shadow name \`${name}\` should be lowercase words or numbers joined by dashes, like \`md\` or \`2xl\`. It becomes --<namespace>-shadow-${name.toLowerCase()}.`);
    if (!shadow || typeof shadow !== 'object' || Array.isArray(shadow)) throw bad(`${where} should be an object with \`layers\`.`);
    const unknown = Object.keys(shadow).filter((k) => !SHADOW_KEYS.includes(k) && !k.startsWith('$'));
    if (unknown.length) throw bad(`${where} has the unknown key${unknown.length === 1 ? '' : 's'} ${unknown.map((k) => `\`${k}\``).join(', ')}. Use: ${SHADOW_KEYS.join(', ')}.`);
    if (!Array.isArray(shadow.layers) || !shadow.layers.length) throw bad(`${where} needs \`layers\`: one object per shadow in the Figma effect style.`);
    const layers = shadow.layers.map((layer, i) => {
      const at = `layer ${i + 1} of ${where}`;
      if (!layer || typeof layer !== 'object' || Array.isArray(layer)) throw bad(`${at} should be an object with x, y, blur, spread, and a color or token.`);
      const extraKeys = Object.keys(layer).filter((k) => !LAYER_KEYS.includes(k) && !k.startsWith('$'));
      if (extraKeys.length) throw bad(`${at} has the unknown key${extraKeys.length === 1 ? '' : 's'} ${extraKeys.map((k) => `\`${k}\``).join(', ')}. Use: ${LAYER_KEYS.join(', ')}.`);
      for (const k of ['x', 'y', 'blur', 'spread']) {
        if (layer[k] !== undefined && (typeof layer[k] !== 'number' || !Number.isFinite(layer[k]))) throw bad(`${at} gives \`${k}\` the value ${JSON.stringify(layer[k])}. Write the number of pixels Figma shows, like 4.`);
      }
      if (layer.blur < 0) throw bad(`${at} has a negative blur. Figma's blur is 0 or more.`);
      if ((layer.color === undefined) === (layer.token === undefined)) throw bad(`${at} needs either \`color\` (a hex value such as #0000001A) or \`token\` (the colour variable Figma binds it to), not ${layer.color === undefined ? 'neither' : 'both'}.`);
      if (layer.color !== undefined && (typeof layer.color !== 'string' || !HEX.test(layer.color))) throw bad(`${at} gives \`color\` the value ${JSON.stringify(layer.color)}. Write it as hex, like #0000001A.`);
      if (layer.token !== undefined && (typeof layer.token !== 'string' || !layer.token.trim() || layer.token.startsWith('--') || layer.token.startsWith('var('))) {
        throw bad(`${at} gives \`token\` the value ${JSON.stringify(layer.token)}. Write the token after the prefix, e.g. \`color-ring\` for --<namespace>-color-ring.`);
      }
      if (layer.inset !== undefined && typeof layer.inset !== 'boolean') throw bad(`${at} gives \`inset\` a value that is not true or false.`);
      return { x: layer.x ?? 0, y: layer.y ?? 0, blur: layer.blur ?? 0, spread: layer.spread ?? 0, color: layer.color?.toLowerCase(), token: layer.token, inset: Boolean(layer.inset) };
    });
    out.push({ name, figma: shadow.figma, description: shadow.description, layers });
  }
  return out;
}

export const shadowVariable = (namespace, name) => `--${namespace}-shadow-${name}`;

const px = (n) => (n === 0 ? '0' : `${n}px`);

// The CSS value of a shadow: its layers, comma-separated, as box-shadow takes them.
export function shadowValue(shadow, namespace) {
  return shadow.layers
    .map((l) => [l.inset ? 'inset' : null, px(l.x), px(l.y), px(l.blur), px(l.spread), l.token ? `var(--${namespace}-${l.token})` : l.color].filter(Boolean).join(' '))
    .join(', ');
}

// Problems with the shadows against the build: a colour token that isn't in it, or a
// variable from the export that already has a shadow's name.
export function shadowProblems(shadows, namespace, names, rel) {
  const problems = [];
  for (const s of shadows) {
    const v = shadowVariable(namespace, s.name);
    if (names.has(v)) problems.push(`${rel}: the shadow \`${s.name}\` would write ${v}, which the export already has as a variable. Rename one of them.`);
    for (const l of s.layers) {
      if (l.token && !names.has(`--${namespace}-${l.token}`)) {
        problems.push(`${rel}: the shadow \`${s.name}\` takes its colour from \`${l.token}\`, but the export has no --${namespace}-${l.token}. Correct the shadow, or export the variable.`);
      }
    }
  }
  return problems;
}

// The CSS for the shadows, or '' when there are none: the variables under :root, and with
// Tailwind the bridge to Tailwind's --shadow-<name>, so shadow-<name> reads the theme.
export function renderShadows(shadows, namespace, rel, engine = null) {
  if (!shadows.length) return '';
  const decls = shadows.map((s) => {
    const label = s.figma ? ` /* ${String(s.figma).replace(/\*\//g, '* /')} */` : '';
    return `  ${shadowVariable(namespace, s.name)}: ${shadowValue(s, namespace)};${label}`;
  });
  const parts = [`/* Shadows from ${rel}: Figma's effect styles. */\n:root {\n${decls.join('\n')}\n}`];
  if (engine === 'tailwind') {
    const bridge = shadows.map((s) => `  --shadow-${s.name}: var(${shadowVariable(namespace, s.name)});`);
    parts.push(`/* Bridge: Tailwind's shadow names, for utilities like shadow-md. */\n@theme inline {\n${bridge.join('\n')}\n}`);
  }
  return parts.join('\n\n');
}

// The manifest entries for the shadows, keyed by variable.
export function shadowManifest(shadows, namespace, engine = null) {
  const out = {};
  for (const s of shadows) {
    const e = { type: 'shadow', collection: 'Effect styles' };
    if (s.description) e.description = s.description;
    if (s.figma) e.figma = s.figma;
    if (engine === 'tailwind') e.bridge = [`--shadow-${s.name}`];
    out[shadowVariable(namespace, s.name)] = e;
  }
  return out;
}

// Tokens a style names that are not in the build: one problem line each.
export function styleProblems(styles, namespace, names, rel) {
  const problems = [];
  for (const s of styles) {
    for (const [prop, token] of Object.entries(s.properties)) {
      if (!names.has(`--${namespace}-${token}`)) {
        problems.push(`${rel}: the style \`${s.name}\` sets ${prop} from \`${token}\`, but the export has no --${namespace}-${token}. Correct the style, or export the variable.`);
      }
    }
  }
  return problems;
}

export const className = (namespace, name) => `${namespace}-${name}`;

// The CSS for the style classes, or '' when there are none. With Tailwind each style is a
// custom utility (`@utility <name>`), so variants like `md:` and `hover:` work on it.
export function renderStyles(styles, namespace, rel, engine = null) {
  if (!styles.length) return '';
  const blocks = styles.map((s) => {
    const label = s.figma ? ` /* ${String(s.figma).replace(/\*\//g, '* /')} */` : '';
    const decls = Object.entries(s.properties).map(([prop, token]) => `  ${prop}: var(--${namespace}-${token});`);
    const head = engine === 'tailwind' ? `@utility ${className(namespace, s.name)}` : `.${className(namespace, s.name)}`;
    return `${head} {${label}\n${decls.join('\n')}\n}`;
  });
  return `/* Styles from ${rel}: one ${engine === 'tailwind' ? 'Tailwind utility' : 'utility class'} per compound style. */\n${blocks.join('\n\n')}`;
}

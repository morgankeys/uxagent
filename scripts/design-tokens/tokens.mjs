// Reads Figma variable exports (DTCG-style JSON) into a flat list of tokens, and turns
// each token's value into CSS.
//
// The export, as this reads it:
// - One folder per collection under `unpacked/`, one `<Mode>.tokens.json` file per mode.
// - Groups nest as objects. A token is an object with `$value`; `$type` may sit on the
//   token or on an enclosing group.
// - `$type` is `color`, `number`, or `string` (anything else is skipped and reported).
// - A colour `$value` is { colorSpace, components, alpha, hex }. `components` is an
//   object ({ red, green, blue }) or an array ([r, g, b]), each 0 to 1.
// - An alias is a `$value` string `{group.token}`, naming a token by its path.
// - `$description` and `$extensions` → `com.figma.scopes` come along. Scopes are also
//   read from `$extensions` → `com.figma` → `scopes`, a shape some exports use.
import { unitFor } from './units.mjs';

export const MODE_FILE = /\.tokens\.json$/i;

// `On Primary` → `on-primary`, `onPrimary` → `on-primary`, `Body/Large` → `body-large`.
export function kebab(text) {
  return String(text)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const cssName = (namespace, path) => `--${namespace}-${path.map(kebab).filter(Boolean).join('-')}`;

export const modeName = (file) => file.split('/').pop().replace(MODE_FILE, '');

const ALIAS = /^\{([^{}]+)\}$/;

function scopesOf(ext = {}) {
  const s = ext['com.figma.scopes'] ?? ext['com.figma']?.scopes;
  return Array.isArray(s) ? s.map(String) : undefined;
}

// Walk one mode file. Returns [{ path: [...], type, value, description, scopes, aliasPath }].
export function walk(json, inheritedType, path = [], out = []) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return out;
  const type = json.$type ?? inheritedType;
  if ('$value' in json) {
    const raw = json.$value;
    const m = typeof raw === 'string' ? raw.match(ALIAS) : null;
    out.push({
      path,
      type,
      value: m ? undefined : raw,
      aliasPath: m ? m[1].split('.') : undefined,
      description: typeof json.$description === 'string' && json.$description.trim() ? json.$description.trim() : undefined,
      scopes: scopesOf(json.$extensions),
    });
    return out;
  }
  for (const [key, child] of Object.entries(json)) {
    if (key.startsWith('$')) continue;
    walk(child, type, [...path, key], out);
  }
  return out;
}

// sources: [{ collection, mode, file, json }]. Returns
//   { tokens: [{ name, short, collection, mode, type, value, alias, description, scopes, file }],
//     skipped: [{ name, type, file }], problems: [string] }
// where `alias` is the CSS name of the target token when the value is an alias.
export function collect(sources, namespace) {
  const tokens = [];
  const skipped = [];
  const problems = [];
  // Path lookup for aliases: by collection first, then across collections.
  const byCollection = new Map();
  const anywhere = new Map();
  const owner = new Map(); // css name → collection, to catch two collections writing one name

  for (const src of sources) {
    for (const t of walk(src.json)) {
      const name = cssName(namespace, t.path);
      const entry = { ...t, name, short: name.slice(namespace.length + 3), collection: src.collection, mode: src.mode, file: src.file };
      if (!['color', 'number', 'string'].includes(t.type)) {
        skipped.push({ name, type: t.type ?? 'no $type', file: src.file });
        continue;
      }
      const prev = owner.get(name);
      if (prev && prev !== src.collection) {
        problems.push(`${name} is defined in both the ${prev} and ${src.collection} collections. Rename one in Figma so each token has its own name.`);
        continue;
      }
      owner.set(name, src.collection);
      tokens.push(entry);
      const key = t.path.join('.');
      if (!byCollection.has(src.collection)) byCollection.set(src.collection, new Map());
      byCollection.get(src.collection).set(key, name);
      if (!anywhere.has(key)) anywhere.set(key, name);
    }
  }

  for (const t of tokens) {
    if (!t.aliasPath) continue;
    const key = t.aliasPath.join('.');
    t.alias = byCollection.get(t.collection)?.get(key) ?? anywhere.get(key);
    if (!t.alias) {
      // A target outside the export (another library file, say). Figma may name it in
      // `com.figma.aliasData`; without the target's value there is nothing to write.
      problems.push(`${t.name} (${t.collection}, ${t.mode}) points to {${key}}, which is not in any exported collection. Export the collection that holds it too.`);
    } else if (t.alias === t.name) {
      problems.push(`${t.name} (${t.collection}, ${t.mode}) points to itself.`);
      t.alias = undefined;
    }
  }
  return { tokens: tokens.filter((t) => !t.aliasPath || t.alias), skipped, problems };
}

// ---- values ---------------------------------------------------------------------------

const to255 = (f) => Math.max(0, Math.min(255, Math.round(Number(f) * 255)));

function rgbFromComponents(c) {
  if (Array.isArray(c)) return c.length >= 3 && c.slice(0, 3).every((x) => Number.isFinite(Number(x))) ? c.slice(0, 3).map(to255) : null;
  if (c && typeof c === 'object' && ['red', 'green', 'blue'].every((k) => Number.isFinite(Number(c[k])))) {
    return [c.red, c.green, c.blue].map(to255);
  }
  return null;
}

function rgbFromHex(hex) {
  const m = typeof hex === 'string' && hex.match(/^#?([0-9a-f]{6})([0-9a-f]{2})?$/i);
  if (!m) return null;
  return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
}

// Alpha as written after the slash: Figma's float, trimmed to four places, but never
// rounded up to 1 (that would make a translucent token opaque).
export function formatAlpha(a) {
  const short = String(Number(Number(a).toFixed(4)));
  return Number(short) < 1 && Number(short) > 0 ? short : String(a);
}

// The colour transform. This is where the alpha rule lives:
//   alpha 1 (or none)  → the six-digit hex
//   alpha < 1          → rgb(r g b / a), RGB from `components`, never from `hex`
// Throws with a readable message when the value cannot be read.
export function formatColor(value) {
  if (typeof value === 'string') return value; // already CSS, from a hand-written source
  if (!value || typeof value !== 'object') throw new Error('is not a colour object');
  const alpha = value.alpha === undefined ? 1 : Number(value.alpha);
  if (!Number.isFinite(alpha)) throw new Error('has an alpha that is not a number');
  const srgb = !value.colorSpace || String(value.colorSpace).toLowerCase() === 'srgb';
  if (alpha >= 1) {
    const rgb = rgbFromHex(value.hex) ?? rgbFromComponents(value.components);
    if (!rgb) throw new Error('has neither a hex nor readable components');
    if (typeof value.hex === 'string' && /^#?[0-9a-f]{6}$/i.test(value.hex)) return `#${value.hex.replace('#', '').toUpperCase()}`;
    return `#${rgb.map((n) => n.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  }
  // Components hold sRGB channels only when the colour space is sRGB. For another space
  // the hex is Figma's sRGB rendering, so its channels are used, still with the alpha.
  const rgb = (srgb ? rgbFromComponents(value.components) : null) ?? rgbFromHex(value.hex);
  if (!rgb) throw new Error('is translucent but has no readable components');
  return `rgb(${rgb.join(' ')} / ${formatAlpha(alpha)})`;
}

const cssString = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\a ')}"`;

// The CSS value of one token. `formatColorFn` is swappable so tests can prove the alpha
// guard catches a broken colour transform.
export function formatValue(token, { formatColorFn = formatColor } = {}) {
  if (token.alias) return `var(${token.alias})`;
  switch (token.type) {
    case 'color':
      return formatColorFn(token.value);
    case 'number': {
      const n = Number(token.value);
      if (!Number.isFinite(n)) throw new Error('is not a number');
      const text = String(Number(n.toFixed(4)));
      return text + (n === 0 ? '' : unitFor({ name: token.short, scopes: token.scopes, value: n }));
    }
    case 'string':
      return cssString(token.value);
    default:
      throw new Error(`has type ${token.type}`);
  }
}

// True when a source colour value is translucent (the tokens the alpha guard protects).
export const isTranslucent = (t) => t.type === 'color' && !t.alias && t.value && typeof t.value === 'object' && t.value.alpha !== undefined && Number(t.value.alpha) < 1;

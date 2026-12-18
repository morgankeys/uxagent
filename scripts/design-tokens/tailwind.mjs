// The Tailwind engine (`tokens.engine: "tailwind"`).
//
// Tailwind already defines its own palette, spacing, radius, and type scale, so the
// collection in Figma that mirrors them (named `Tailwind`) is implicit: it is never
// exported, written, or configured. It is a picker for designers: a variable in another
// collection that aliases one of it is written as a literal value, so updating Tailwind
// can never change a theme (UXA-33). The value comes, in order, from:
//   - shadcn's theme (shadcn-theme.json), when the variable is one of shadcn's
//     (`color/primary`) and still has shadcn's value: `oklch(0.205 0 0)`
//   - uxagent's mapping of Tailwind (tailwind-figma.json), found from the target's Figma
//     path by the rules in tailwindTarget below: `Tailwind/color/blue/600` is
//     `oklch(54.6% 0.245 262.881)`
//   - the value in the export.
// A variable with a value of its own that is one of shadcn's, with shadcn's value, is
// written as shadcn writes it too.
//
// Everything is written under the namespace (`--ds-color-primary`), and a bridge gives a
// name in one of Tailwind's theme namespaces (`--color-*`, `--radius-*`, `--text-*`)
// Tailwind's name, for utilities:
//   @theme inline { --color-primary: var(--ds-color-primary); }   bg-primary
// Nothing gets a bare name: shadcn's own (`--primary`, `--radius`) are not written, and its
// components read the theme through the namespace (`var(--ds-color-popover)`).
import fs from 'node:fs';
import path from 'node:path';

// The Figma collection that mirrors Tailwind's defaults.
export const TAILWIND_COLLECTION = 'Tailwind';
export const isTailwindCollection = (name) => String(name).toLowerCase() === TAILWIND_COLLECTION.toLowerCase();

// Tailwind v4's theme namespaces: a variable named `--<namespace>-*` in `@theme` makes
// utilities (`bg-*`, `rounded-*`, `text-*`).
export const TAILWIND_NAMESPACES = [
  'color', 'font', 'text', 'font-weight', 'tracking', 'leading', 'breakpoint', 'container', 'spacing',
  'radius', 'shadow', 'inset-shadow', 'drop-shadow', 'text-shadow', 'blur', 'perspective', 'aspect', 'ease', 'animate',
  'ring-width', 'border-width', 'outline-width',
];
export const inTailwindNamespace = (name) => name === '--spacing' || TAILWIND_NAMESPACES.some((ns) => name.startsWith(`--${ns}-`));

const seg = (s) => String(s).trim().toLowerCase().replace(/\s+/g, '-');
const step = (s) => seg(s).replace(/_/g, '.');

// The CSS for a variable in the Tailwind collection, from its Figma path. Returns
// { css, variable, rule } or undefined when no rule names it. `variable` is the Tailwind
// variable the CSS reads (checked against the installed theme), or null.
//   color/<palette>/<shade>   var(--color-<palette>-<shade>)     color/white: var(--color-white)
//   spacing/<n>               calc(var(--spacing) * <n>)         spacing/2_5 is 2.5; spacing/px is 1px
//   radius/full               calc(infinity * 1px)               Tailwind's own rounded-full
//   line-height/<size>        var(--text-<size>--line-height)    the line height of text-<size>
//   <namespace>/<name...>     var(--<namespace>-<name>)          radius, text, font-weight, font, ...
export function tailwindTarget(figmaPath) {
  const parts = figmaPath.map(seg).filter(Boolean);
  if (parts.length < 2) return undefined;
  const [group, ...rest] = parts;
  if (group === 'spacing' && rest.length === 1) {
    if (rest[0] === 'px') return { css: '1px', variable: null, rule: 'spacing/px' };
    const n = step(rest[0]);
    if (!/^\d+(\.\d+)?$/.test(n)) return undefined;
    return { css: `calc(var(--spacing) * ${n})`, variable: '--spacing', rule: 'spacing', factor: Number(n) };
  }
  if (group === 'radius' && rest.length === 1 && rest[0] === 'full') return { css: 'calc(infinity * 1px)', variable: null, rule: 'radius/full' };
  if (group === 'line-height' && rest.length === 1) {
    const v = `--text-${rest[0]}--line-height`;
    return { css: `var(${v})`, variable: v, rule: 'line-height', size: `--text-${rest[0]}` };
  }
  if (!TAILWIND_NAMESPACES.includes(group)) return undefined;
  const v = `--${group}-${rest.map(step).join('-')}`;
  return { css: `var(${v})`, variable: v, rule: group };
}

// ---- the bridge -------------------------------------------------------------------------

// The variables shadcn's theme defines, by their bare names (`--primary`). The build writes
// none of them: the theme's own are `--<namespace>-color-primary` and `--<namespace>-radius`.
// Used to find an export's own prefix, and to write shadcn's values.
export const SHADCN_NAMES = [
  'background', 'foreground', 'card', 'card-foreground', 'popover', 'popover-foreground',
  'primary', 'primary-foreground', 'secondary', 'secondary-foreground', 'muted', 'muted-foreground',
  'accent', 'accent-foreground', 'destructive', 'destructive-foreground', 'border', 'input', 'ring',
  'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5',
  'sidebar', 'sidebar-foreground', 'sidebar-primary', 'sidebar-primary-foreground', 'sidebar-accent',
  'sidebar-accent-foreground', 'sidebar-border', 'sidebar-ring', 'radius',
];

// shadcn's bare name for a token, from its name without the namespace prefix:
// `color-primary` → `primary`, `radius` → `radius`, else undefined.
export function shadcnNameOf(rest) {
  const plain = rest.startsWith('color-') ? rest.slice(6) : rest;
  if (!SHADCN_NAMES.includes(plain)) return undefined;
  return plain === 'radius' ? (rest === 'radius' ? plain : undefined) : rest.startsWith('color-') ? plain : undefined;
}

// The names to map onto one written token. `rest` is the token's name without the
// namespace prefix (`color-primary`). Returns { theme?: '--color-primary' } for a name in a
// Tailwind namespace.
export function bridgeNames(rest) {
  const out = {};
  if (inTailwindNamespace(`--${rest}`)) out.theme = `--${rest}`;
  return out;
}

// ---- literal values --------------------------------------------------------------------

let shadcn;
export function shadcnTheme() {
  if (!shadcn) shadcn = JSON.parse(fs.readFileSync(new URL('./shadcn-theme.json', import.meta.url), 'utf8'));
  return shadcn;
}

// A CSS colour `oklch(L C H / A%)` or `#rrggbb[aa]` as [r, g, b, alpha 0–1], or undefined.
function rgbaOf(value) {
  const v = String(value).trim();
  const rgb = oklchToRgb(v) ?? hexRgb(v);
  if (!rgb) return undefined;
  let alpha = 1;
  const a = v.match(/\/\s*([\d.]+)(%?)\s*\)$/);
  if (a) alpha = a[2] ? Number(a[1]) / 100 : Number(a[1]);
  const h = v.match(/^#[0-9a-f]{6}([0-9a-f]{2})$/i);
  if (h) alpha = parseInt(h[1], 16) / 255;
  return [...rgb, alpha];
}

// A token's Figma value as [r, g, b, alpha], or undefined when it is not a colour.
function tokenRgba(token) {
  const rgb = figmaRgb(token);
  if (!rgb) return undefined;
  const v = token.value;
  let alpha = 1;
  if (v && typeof v === 'object' && Number.isFinite(Number(v.alpha))) alpha = Number(v.alpha);
  else if (typeof v === 'string') alpha = rgbaOf(v)?.[3] ?? 1;
  return [...rgb, alpha];
}

// shadcn's own value for a token, when the token is one of shadcn's variables (`rest` is
// its name without the namespace prefix) and its Figma value is shadcn's, in either mode.
// Colours agree to one step per channel; a radius in pixels agrees with shadcn's rem.
export function shadcnLiteral(rest, token) {
  const name = shadcnNameOf(rest);
  if (!name) return undefined;
  const theme = shadcnTheme();
  for (const mode of ['light', 'dark']) {
    const value = theme[mode]?.[name];
    if (value === undefined) continue;
    if (token.type === 'color') {
      const want = rgbaOf(value);
      const got = tokenRgba(token);
      if (want && got && want.slice(0, 3).every((c, i) => Math.abs(c - got[i]) <= 1) && Math.abs(want[3] - got[3]) <= 0.01) return value;
    } else if (token.type === 'number') {
      const px = pxOf(value);
      if (px !== undefined && Math.abs(px - Number(token.value)) < 0.01) return value;
    }
  }
  return undefined;
}

// The literal value of an alias to Tailwind (`target` from tailwindTarget) in uxagent's
// mapping of Tailwind, or undefined when the mapping doesn't have it.
export function tailwindLiteral(target) {
  const entry = mappedValue(target.path);
  if (!entry || entry.tailwind === undefined || entry.tailwind === null) return undefined;
  if (target.rule === 'spacing') {
    const m = String(entry.tailwind).match(/^(-?[\d.]+)(rem|px)$/);
    if (!m) return undefined;
    return `${Number((Number(m[1]) * target.factor).toFixed(4))}${m[2]}`;
  }
  return String(entry.tailwind);
}

// ---- the installed Tailwind ---------------------------------------------------------------

// Tailwind's default theme, read from the project's tailwindcss package. Returns
// { file, version, decls: { '--name': 'value' } } or undefined when it is not installed.
export function readTailwindTheme(root) {
  let dir = path.resolve(root);
  for (;;) {
    const pkgDir = path.join(dir, 'node_modules', 'tailwindcss');
    const file = path.join(pkgDir, 'theme.css');
    if (fs.existsSync(file)) {
      let version;
      try {
        version = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8')).version;
      } catch {
        version = undefined;
      }
      const text = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      const decls = {};
      for (const m of text.matchAll(/(--[A-Za-z0-9_.\\-]+)\s*:\s*([^;]+);/g)) decls[m[1].replace(/\\/g, '')] = m[2].trim();
      return { file, version, decls };
    }
    const up = path.dirname(dir);
    if (up === dir) return undefined;
    dir = up;
  }
}

// ---- comparing Figma's value with Tailwind's ---------------------------------------------

// uxagent's mapping of Tailwind's variables to their exact Figma values, written by
// tools/tailwind-figma.mjs from the shadcn starter's Figma file. Figma's values must equal
// it exactly (no tolerance), and the installed Tailwind's values are compared with it to
// notice a Tailwind release that changed a default.
let mapping;
export function tailwindFigmaMapping() {
  if (!mapping) mapping = JSON.parse(fs.readFileSync(new URL('./tailwind-figma.json', import.meta.url), 'utf8'));
  return mapping;
}

// The mapping's entry for a Figma path in the Tailwind collection
// (`Tailwind/color/blue/600` or `color/blue/600`), or undefined.
export function mappedValue(figmaPath) {
  const key = String(figmaPath).split('/').filter(Boolean);
  if (isTailwindCollection(key[0])) key.shift();
  return tailwindFigmaMapping().values[key.join('/')];
}

// A token's Figma value against the mapping: undefined when they agree, else the
// difference. `entry` is mappedValue(...).
export function compareWithMapping(token, entry) {
  const now = figmaValueOf(token);
  if (now === null || now === undefined) return undefined;
  if (token.type === 'color' ? String(now).toUpperCase() === String(entry.figma).toUpperCase() : Number(now) === Number(entry.figma)) return undefined;
  return `${now} in Figma, ${entry.figma} in uxagent's mapping of Tailwind ${tailwindFigmaMapping().tailwind}`;
}

const lin = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

// `oklch(57.7% 0.245 27.325)` → [r, g, b] 0–255, clipped to sRGB. Undefined if not OKLCH.
export function oklchToRgb(value) {
  const m = String(value).trim().match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+|none)\s+([\d.]+|none)(?:deg)?\s*(?:\/\s*[\d.%]+\s*)?\)$/i);
  if (!m) return undefined;
  const L = m[2] ? Number(m[1]) / 100 : Number(m[1]);
  const C = m[3] === 'none' ? 0 : Number(m[3]);
  const h = ((m[4] === 'none' ? 0 : Number(m[4])) * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l_ = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  return rgb.map((c) => Math.round(Math.max(0, Math.min(1, lin(Math.max(0, Math.min(1, c))))) * 255));
}

const hexRgb = (hex) => {
  const h = String(hex).replace('#', '');
  if (/^[0-9a-f]{3}$/i.test(h)) return [...h].map((c) => parseInt(c + c, 16));
  if (/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return undefined;
};

// A CSS length in Tailwind's theme as pixels: `0.25rem` → 4, `2px` → 2, `0` → 0.
export function pxOf(value) {
  const m = String(value).trim().match(/^(-?[\d.]+)(rem|px)?$/);
  if (!m) return undefined;
  return Number(m[1]) * (m[2] === 'rem' ? 16 : 1);
}

// `calc(1.25 / 0.875)` or `1.5` → the number.
function ratioOf(value) {
  const v = String(value).trim();
  const calc = v.match(/^calc\(\s*([\d.]+)\s*\/\s*([\d.]+)\s*\)$/);
  if (calc) return Number(calc[1]) / Number(calc[2]);
  return /^[\d.]+$/.test(v) ? Number(v) : undefined;
}

// How far Figma's value for an aliased Tailwind variable is from the installed Tailwind's.
// `figma` is the token's resolved value from the export. Returns a description of the
// difference, or undefined when they agree or can't be compared.
// Colours differ when a channel is more than COLOR_TOLERANCE apart: Tailwind's palette is
// OKLCH, and the Figma mirror holds it converted to sRGB, so small rounding is expected.
export const COLOR_TOLERANCE = 3;
export function compareWithTailwind(target, token, decls) {
  if (!target.variable) return undefined;
  const tw = decls[target.variable];
  if (tw === undefined) return undefined;
  if (token.type === 'color') {
    const want = oklchToRgb(tw) ?? hexRgb(tw);
    const v = token.value;
    const got = v && typeof v === 'object'
      ? hexRgb(v.hex) ?? (Array.isArray(v.components) ? v.components.map((c) => Math.round(c * 255)) : undefined)
      : hexRgb(v);
    if (!want || !got) return undefined;
    if (want.every((c, i) => Math.abs(c - got[i]) <= COLOR_TOLERANCE)) return undefined;
    const hex = (rgb) => `#${rgb.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
    return `${hex(got)} in Figma, ${tw} (${hex(want)}) in Tailwind`;
  }
  if (token.type !== 'number') return undefined;
  const n = Number(token.value);
  if (!Number.isFinite(n)) return undefined;
  let expected;
  if (target.rule === 'spacing') {
    const unit = pxOf(tw);
    expected = unit === undefined ? undefined : unit * target.factor;
  } else if (target.rule === 'line-height') {
    // Tailwind writes a ratio of the font size; Figma holds pixels (or a small ratio).
    const ratio = ratioOf(tw);
    const size = pxOf(decls[target.size] ?? '');
    if (ratio === undefined) return undefined;
    expected = n <= 4 ? ratio : size === undefined ? undefined : ratio * size;
  } else if (target.rule === 'font-weight') {
    expected = Number(tw);
  } else {
    expected = pxOf(tw);
  }
  if (expected === undefined || !Number.isFinite(expected)) return undefined;
  if (Math.abs(expected - n) < 0.01) return undefined;
  const show = (x) => String(Number(x.toFixed(3)));
  return `${show(n)} in Figma, ${show(expected)} in Tailwind (${tw})`;
}

// ---- for `--check`: values to show, and the closest Tailwind colour ---------------------

const toHex = (rgb) => `#${rgb.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`;

// A Figma token's value [r, g, b] 0–255, or undefined when it is not a colour.
function figmaRgb(token) {
  const v = token.value;
  if (v && typeof v === 'object') {
    if (v.hex) return hexRgb(v.hex);
    const c = Array.isArray(v.components) ? v.components : v.components && [v.components.red, v.components.green, v.components.blue];
    return c ? c.map((x) => Math.round(x * 255)) : undefined;
  }
  return hexRgb(v);
}

// A token's Figma value as shown to people: a colour as hex, a number or text as it is.
export function figmaValueOf(token) {
  if (token.type === 'color') {
    const rgb = figmaRgb(token);
    return rgb ? toHex(rgb) : null;
  }
  return token.value ?? null;
}

// A Tailwind theme value as hex, following one `var()` within the theme. Undefined if it
// is not a colour this reads.
export function hexOf(value, decls = {}) {
  const v = String(value).trim();
  const ref = v.match(/^var\((--[\w-]+)\)$/);
  if (ref && decls[ref[1]]) return hexOf(decls[ref[1]], {});
  const rgb = oklchToRgb(v) ?? hexRgb(v);
  return rgb ? toHex(rgb) : undefined;
}

// sRGB [r, g, b] 0–255 → OKLab [L, a, b].
function oklab(rgb) {
  const [r, g, b] = rgb.map((c) => {
    const x = c / 255;
    return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

// The installed Tailwind colour closest to a token's Figma value, by OKLab distance, other
// than `except` (the variable it was meant to be). Returns { variable, figma, hex } with
// `figma` the path in the Tailwind collection, or undefined.
export function nearestColor(token, decls, except) {
  const want = figmaRgb(token);
  if (!want) return undefined;
  const target = oklab(want);
  let best;
  for (const [name, value] of Object.entries(decls)) {
    if (!name.startsWith('--color-') || name === except) continue;
    const rgb = oklchToRgb(value) ?? hexRgb(value);
    if (!rgb) continue;
    const d = oklab(rgb).reduce((sum, x, i) => sum + (x - target[i]) ** 2, 0);
    if (!best || d < best.d) best = { d, variable: name, rgb };
  }
  if (!best) return undefined;
  return { variable: best.variable, figma: `${TAILWIND_COLLECTION}/color/${best.variable.slice('--color-'.length).replace(/-/g, '/')}`, hex: toHex(best.rgb) };
}

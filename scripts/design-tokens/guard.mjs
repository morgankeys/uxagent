// The alpha regression guard. After the CSS is written, read it back and check that every
// source colour with alpha < 1 came out with an alpha channel. Never simplify, remove, or
// bypass this check: if it fails, fix the colour transform in tokens.mjs.
import { isTranslucent } from './tokens.mjs';

// { selector: { '--name': 'value' } } from generated CSS. Comments are dropped first.
export function readDeclarations(css) {
  const out = {};
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const block of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = block[1].trim();
    const decls = (out[selector] ??= {});
    for (const d of block[2].matchAll(/(--[A-Za-z0-9_-]+)\s*:\s*([^;]+);/g)) decls[d[1]] = d[2].trim();
  }
  return out;
}

const num = (s) => (s.trim().endsWith('%') ? parseFloat(s) / 100 : parseFloat(s));

// The alpha a CSS colour value carries, or undefined when it carries none.
export function alphaOf(value) {
  const v = value.trim().toLowerCase();
  const hex = v.match(/^#([0-9a-f]{3,8})$/);
  if (hex) {
    const h = hex[1];
    if (h.length === 8) return parseInt(h.slice(6), 16) / 255;
    if (h.length === 4) return parseInt(h[3] + h[3], 16) / 255;
    return undefined;
  }
  const fn = v.match(/^(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\((.*)\)$/);
  if (!fn) return undefined;
  const body = fn[2];
  if (body.includes('/')) return num(body.split('/').pop());
  const commas = body.split(',');
  if ((fn[1] === 'rgba' || fn[1] === 'hsla') && commas.length === 4) return num(commas[3]);
  return undefined;
}

// tokens: the collected source tokens. selectorFor(token) → the selector it was written
// under. Returns [{ name, collection, mode, expected, found }] for each failure.
export function checkAlpha(tokens, css, selectorFor) {
  const decls = readDeclarations(css);
  const failures = [];
  for (const t of tokens) {
    if (!isTranslucent(t)) continue;
    const found = decls[selectorFor(t)]?.[t.name];
    const a = found === undefined ? undefined : alphaOf(found);
    if (a === undefined || !(a < 1)) {
      failures.push({ name: t.name, collection: t.collection, mode: t.mode, expected: Number(t.value.alpha), found: found ?? '(missing)' });
    }
  }
  return failures;
}

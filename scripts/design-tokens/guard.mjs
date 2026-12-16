// The alpha regression guard. After the CSS is written, read it back and check that every
// colour with alpha < 1 in Figma came out with an alpha channel, wherever it was written
// (under :root, a selector, or a media query) and however it was written (a value, or a
// var() alias, which is followed to the value it ends at). Never simplify, remove, or
// bypass this check: if it fails, fix the colour transform in tokens.mjs.
import { isTranslucent } from './tokens.mjs';

// { key: { '--name': 'value' } } from generated CSS, where key is the selector, or
// `@media <query> | <selector>` for a block inside a media query (settings.mjs targetKey).
// Comments are dropped first. Blocks with the same key are merged.
export function readDeclarations(css) {
  const out = {};
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const stack = []; // enclosing headers
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '{') {
      stack.push(text.slice(start, i).trim());
      start = i + 1;
    } else if (c === '}') {
      const header = stack.pop();
      // Tailwind's `@theme` and `@theme inline` blocks are read as one block, `@theme`.
      const theme = header !== undefined && /^@theme\b/.test(header);
      if (header !== undefined && (theme || !header.startsWith('@'))) {
        const media = stack.map((h) => h.match(/^@media\s+(.+)$/i)?.[1].trim()).filter(Boolean);
        const key = theme ? '@theme' : media.length ? `@media ${media.join(' and ')} | ${header}` : header;
        const decls = (out[key] ??= {});
        for (const d of text.slice(start, i).matchAll(/(--[A-Za-z0-9_-]+)\s*:\s*([^;]+);/g)) decls[d[1]] = d[2].trim();
      }
      start = i + 1;
    } else if (c === ';' && !stack.length) {
      start = i + 1;
    }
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

const VAR = /^var\(\s*(--[A-Za-z0-9_-]+)\s*(?:,.*)?\)$/;

// Follow var() from a declaration in block `key` to the value it ends at: the target in
// the same block, else under :root, else in `@theme`. Returns the final value, or a description of where
// the chain broke.
export function resolveValue(decls, key, value) {
  let v = value;
  const seen = new Set();
  for (let hops = 0; hops < 20; hops++) {
    const m = v.match(VAR);
    if (!m) return v;
    if (seen.has(m[1])) return `${value} (loops)`;
    seen.add(m[1]);
    const next = decls[key]?.[m[1]] ?? decls[':root']?.[m[1]] ?? decls['@theme']?.[m[1]];
    if (next === undefined) return `${v} (${m[1]} is not defined)`;
    v = next;
  }
  return `${value} (too many hops)`;
}

// tokens: the collected source tokens. keysFor(token) → the block keys it was written
// under. Returns [{ name, collection, mode, where, expected, found }] for each failure.
export function checkAlpha(tokens, css, keysFor) {
  const decls = readDeclarations(css);
  const failures = [];
  for (const t of tokens) {
    if (!isTranslucent(t)) continue;
    for (const key of keysFor(t)) {
      const written = decls[key]?.[t.name];
      const found = written === undefined ? undefined : resolveValue(decls, key, written);
      const a = found === undefined ? undefined : alphaOf(found);
      if (a === undefined || !(a < 1)) {
        const shown = written === undefined ? '(missing)' : written === found ? written : `${written} → ${found}`;
        failures.push({ name: t.name, collection: t.collection, mode: t.mode, where: key, expected: t.sourceAlpha, found: shown });
      }
    }
  }
  return failures;
}

// Maps the project's token files onto the groups DESIGN.md has: colors, typography, rounded,
// spacing. Motion and anything unrecognized are kept for the prose tables, not the front
// matter. Deterministic: the same files give the same result, in file order.
import { defaultMode, kebab, readTokens, readTypographyTokens } from "./read-docs.mjs";

const DIMENSION = /^-?\d*\.?\d+(px|em|rem)$/;
const SEGMENT = {
  rounded: /^(radius|radii|rounded|corner|corners)$/i,
  spacing: /^(space|spaces|spacing)$/i,
  motion: /^(duration|durations|delay|delays|easing|easings|motion|transition|transitions|timing)$/i,
  type: /^(font|fonts|typography|typescale|type|text|leading|tracking)$/i,
};
const TYPE_PROPERTY = [
  ["fontFamily", /^(font|family|font-family|typeface)$/],
  ["fontSize", /^(size|font-size)$/],
  ["fontWeight", /^(weight|font-weight)$/],
  ["lineHeight", /^(line-height|leading)$/],
  ["letterSpacing", /^(letter-spacing|tracking)$/],
];
const TYPE_ORDER = TYPE_PROPERTY.map(([name]) => name);
const GENERIC_TYPE_SEGMENT = /^(typescale|typography|type|font|fonts|text)$/;

const hex2 = (n) => Math.round(Math.min(1, Math.max(0, n)) * 255).toString(16).padStart(2, "0").toUpperCase();

// A CSS color as DESIGN.md wants it: hex, with alpha kept as an 8-digit hex.
export function toHex(css) {
  const value = String(css).trim();
  let m = /^#([0-9a-f]{3,4})$/i.exec(value);
  if (m) return `#${[...m[1]].map((c) => c + c).join("").toUpperCase()}`;
  if (/^#([0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) return value.toUpperCase();
  m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:\s*[/,]\s*([\d.]+%?))?\s*\)$/i.exec(value);
  if (m) {
    const rgb = [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("").toUpperCase();
    if (m[4] === undefined) return `#${rgb}`;
    const alpha = m[4].endsWith("%") ? Number.parseFloat(m[4]) / 100 : Number(m[4]);
    return alpha >= 1 ? `#${rgb}` : `#${rgb}${hex2(alpha)}`;
  }
  return value;
}

const ALIAS = /^var\(--([\w-]+)\)$/;

// The value of a token in one mode, following aliases. null when it cannot be resolved.
function resolve(token, mode, byName, depth = 0) {
  if (!token || depth > 10) return null;
  const css = token.modes ? token.modes[mode] ?? Object.values(token.modes)[0] : token.css;
  const alias = typeof css === "string" ? ALIAS.exec(css) : null;
  return alias ? resolve(byName.get(alias[1]), mode, byName, depth + 1) : css ?? null;
}

function groupOf(token) {
  if (token.type === "color") return "colors";
  const segments = token.path.split(".");
  if (segments.some((s) => SEGMENT.rounded.test(s))) return "rounded";
  if (segments.some((s) => SEGMENT.spacing.test(s))) return "spacing";
  if (segments.some((s) => SEGMENT.motion.test(s))) return "motion";
  if (segments.some((s) => SEGMENT.type.test(s)) || /^(font|line-height|letter-spacing)/.test(kebab(segments.slice(-1)))) return "type";
  return "other";
}

// Drops the group's own name from the front of a token name: `color-primary` is `primary`.
function trimName(name, pattern) {
  const parts = name.split("-");
  while (parts.length > 1 && pattern.test(parts[0])) parts.shift();
  return parts.join("-");
}

const unquote = (value) => String(value).replace(/^"(.*)"$/s, "$1");

function dimension(value) {
  if (value && typeof value === "object" && "value" in value) return `${value.value}${value.unit ?? "px"}`;
  return typeof value === "number" ? `${value}px` : String(value);
}

function typographyFromComposite(raw) {
  const props = {};
  const family = Array.isArray(raw.fontFamily) ? raw.fontFamily[0] : raw.fontFamily;
  if (family) props.fontFamily = String(family);
  if (raw.fontSize !== undefined) props.fontSize = dimension(raw.fontSize);
  const weight = Number(raw.fontWeight);
  if (raw.fontWeight !== undefined && Number.isFinite(weight)) props.fontWeight = weight;
  if (raw.lineHeight !== undefined) props.lineHeight = typeof raw.lineHeight === "number" ? raw.lineHeight : dimension(raw.lineHeight);
  if (raw.letterSpacing !== undefined) props.letterSpacing = dimension(raw.letterSpacing);
  return props;
}

const isDimension = (v) => typeof v === "string" && DIMENSION.test(v);

// { colors, typography, rounded, spacing, motion, other, modeNames, defaultMode, warnings }.
// colors, rounded, spacing, motion, and other are lists of { key, value, modes? }; `modes`
// maps a mode name to its value when the token has more than one. typography is a list of
// { key, props }.
export function designTokens(config) {
  const warnings = [];
  const tokens = readTokens(config, (message) => {
    if (!/type typography$/.test(message)) warnings.push(message);
  });
  const modeNames = [];
  for (const token of tokens) {
    for (const mode of Object.keys(token.modes ?? {})) if (!modeNames.includes(mode)) modeNames.push(mode);
  }
  const mode = modeNames.length ? defaultMode(modeNames) : null;
  if (mode) modeNames.sort((a, b) => (a === mode ? -1 : b === mode ? 1 : 0)); // the default first; sort is stable
  const byName = new Map(tokens.map((token) => [token.name, token]));

  const out = { colors: [], typography: [], rounded: [], spacing: [], motion: [], other: [] };
  const seen = { colors: new Set(), rounded: new Set(), spacing: new Set(), motion: new Set(), other: new Set() };
  const typeAtoms = new Map();

  const add = (group, key, token) => {
    if (seen[group].has(key)) {
      warnings.push(`two ${group} tokens are both called ${key}; kept the first`);
      return;
    }
    const value = resolve(token, mode, byName);
    if (value === null) {
      warnings.push(`skipped ${token.path}: its alias does not resolve`);
      return;
    }
    const modes = token.modes
      ? Object.fromEntries(modeNames.filter((name) => token.modes[name] !== undefined)
        .map((name) => [name, resolve(token, name, byName)]))
      : null;
    seen[group].add(key);
    const shown = group === "motion" && /(^|\.)(duration|durations|delay|delays)(\.|$)/i.test(token.path) ? value.replace(/^(-?[\d.]+)px$/, "$1ms") : value;
    out[group].push({ key, path: token.path, value: group === "colors" ? toHex(shown) : shown, ...(modes && Object.keys(modes).length > 1
      ? { modes: group === "colors" ? Object.fromEntries(Object.entries(modes).map(([m, v]) => [m, toHex(v)])) : modes }
      : {}) });
  };

  for (const token of tokens) {
    const group = groupOf(token);
    if (group === "colors") add("colors", trimName(token.name, /^colors?$/), token);
    else if (group === "rounded" || group === "spacing") {
      const value = resolve(token, mode, byName);
      if (isDimension(value)) add(group, trimName(token.name, SEGMENT[group]), token);
      else add("other", token.name, token);
    } else if (group === "motion") add("motion", token.name, token);
    else if (group === "type") {
      const segments = token.path.split(".");
      const last = kebab([segments.at(-1)]);
      const property = TYPE_PROPERTY.find(([, pattern]) => pattern.test(last));
      const style = kebab(segments.slice(0, -1)
        .filter((s, i) => !(i === 0 && GENERIC_TYPE_SEGMENT.test(kebab([s])))));
      const value = resolve(token, mode, byName);
      if (property && style && value !== null) {
        const props = typeAtoms.get(style) ?? {};
        props[property[0]] = value;
        typeAtoms.set(style, props);
      } else add("other", token.name, token);
    } else add("other", token.name, token);
  }

  const seenStyles = new Set();
  for (const [key, atoms] of typeAtoms) {
    const props = {};
    if (atoms.fontFamily !== undefined) props.fontFamily = unquote(atoms.fontFamily);
    if (isDimension(atoms.fontSize)) props.fontSize = atoms.fontSize;
    if (atoms.fontWeight !== undefined && Number.isFinite(Number(atoms.fontWeight))) props.fontWeight = Number(atoms.fontWeight);
    if (atoms.lineHeight !== undefined && (isDimension(atoms.lineHeight) || Number.isFinite(Number(atoms.lineHeight)))) {
      // A unitless number is a multiplier in DESIGN.md. Figma exports pixels, so a big one is px.
      const lineHeight = isDimension(atoms.lineHeight) ? atoms.lineHeight : Number(atoms.lineHeight);
      props.lineHeight = typeof lineHeight === "number" && lineHeight > 4 ? `${lineHeight}px` : lineHeight;
    }
    if (isDimension(atoms.letterSpacing)) props.letterSpacing = atoms.letterSpacing;
    else if (atoms.letterSpacing !== undefined && Number.isFinite(Number(atoms.letterSpacing))) props.letterSpacing = `${Number(atoms.letterSpacing)}px`;
    if (props.fontSize === undefined && props.fontFamily === undefined) continue;
    seenStyles.add(key);
    out.typography.push({ key, props });
  }
  for (const token of readTypographyTokens(config)) {
    const key = trimName(kebab(token.segments), SEGMENT.type);
    if (seenStyles.has(key)) {
      warnings.push(`two typography tokens are both called ${key}; kept the first`);
      continue;
    }
    seenStyles.add(key);
    out.typography.push({ key, props: typographyFromComposite(token.raw) });
  }
  for (const entry of out.typography) {
    entry.props = Object.fromEntries(TYPE_ORDER.filter((name) => entry.props[name] !== undefined).map((name) => [name, entry.props[name]]));
  }

  return { ...out, modeNames, defaultMode: mode, warnings };
}

export const tokenCount = (tokens) =>
  ["colors", "typography", "rounded", "spacing", "motion", "other"].reduce((n, group) => n + tokens[group].length, 0);

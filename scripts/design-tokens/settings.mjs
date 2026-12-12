// Settings: one plain object that changes names and modes without editing the script.
//
// {
//   "engine": null,                 the styling engine that provides the primitive tier:
//                                   "tailwind", or null for none (see below)
//   "namespace": "ds",              every variable starts with --<namespace>- (default ds)
//   "webNames": true,               use the web names the export declares (default true)
//   "webNamePrefix": null,          the prefix those web names carry, swapped for the
//                                   namespace; null finds it, "" says there is none
//   "collections": {
//     "<collection>": {             the collection's name: its zip's file name
//       "tier": "primitive",        "primitive": the engine's own values, mirrored in
//                                   Figma; read to resolve aliases, never written.
//                                   "semantic" (default): the design system's own, written
//       "prefix": "sys-color",      put after the namespace in derived names
//       "dropGroups": ["Schemes"],  leading groups left out of derived names
//       "exclude": ["Old/*"],       variables not written; `*` is any one group or name
//       "webNames": true,           overrides the top-level webNames for this collection
//       "defaultMode": "Light",     the mode under :root
//       "modes": {                  where the other modes go (default: a data attribute)
//         "Dark": "[data-theme=\"dark\"]",                    a selector
//         "Medium": "@media (min-width: 37.5em)",             :root inside a media query
//         "Wide": { "media": "(min-width: 60em)", "selector": ":root" },
//         "Auto": ["@media (prefers-color-scheme: dark)", "[data-theme=\"dark\"]"],
//         "Baseline": null                                    not written
//       }
//     }
//   }
// }
//
// A derived name is --<namespace>-<prefix>-<path without dropped groups>. A web name
// (`com.figma.codeSyntax.WEB`) replaces the derived name, with its own prefix swapped for
// the namespace.
//
// With "engine": "tailwind" the names have no namespace: a web name is used exactly as
// Figma declares it (`var(--primary)` is --primary), because Tailwind and the components
// built on it (shadcn) read those names. Collections marked "tier": "primitive" mirror
// Tailwind's defaults, which Tailwind already defines, so they are not written; the
// semantic tier points at them with var(--color-neutral-900) and the like.
import fs from 'node:fs';
import { PipelineError } from './errors.mjs';

const TOP = ['engine', 'namespace', 'webNames', 'webNamePrefix', 'collections'];
const COLLECTION = ['tier', 'prefix', 'dropGroups', 'exclude', 'webNames', 'defaultMode', 'modes'];
export const ENGINES = ['tailwind'];
export const TIERS = ['primitive', 'semantic'];
const NAME = /^[A-Za-z][A-Za-z0-9-]*$/;

const fail = (where, msg) => {
  throw new PipelineError(`${where}: ${msg}`, 2);
};

const stringList = (where, v) => {
  if (!Array.isArray(v) || !v.every((s) => typeof s === 'string' && s.trim())) fail(where, 'should be a list of names.');
  return v.map((s) => s.trim());
};

const bare = (where, s) => {
  if (/[{};]/.test(s)) fail(where, `\`${s}\` cannot hold {, }, or ;.`);
  return s.trim();
};

// One mode target, as { media, selector }.
function target(where, v) {
  if (typeof v === 'string') {
    const s = bare(where, v);
    if (!s) fail(where, 'is empty.');
    const m = s.match(/^@media\s+(.+)$/i);
    return m ? { media: m[1].trim(), selector: ':root' } : { selector: s };
  }
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const extra = Object.keys(v).filter((k) => k !== 'media' && k !== 'selector');
    if (extra.length) fail(where, `has unknown key ${extra.join(', ')}. Use media and selector.`);
    if (v.media !== undefined && typeof v.media !== 'string') fail(where, 'media should be a string.');
    if (v.selector !== undefined && typeof v.selector !== 'string') fail(where, 'selector should be a string.');
    const media = v.media ? bare(where, v.media).replace(/^@media\s+/i, '') : undefined;
    const selector = v.selector ? bare(where, v.selector) : ':root';
    if (!media && !v.selector) fail(where, 'needs media, selector, or both.');
    return media ? { media, selector } : { selector };
  }
  fail(where, 'should be a selector, "@media <query>", { "media", "selector" }, a list of those, or null.');
}

// Checks the shape and returns a normalized copy:
// { engine: null | 'tailwind', namespace?, webNames, webNamePrefix?, collections: { name: {
//   tier, prefix?, dropGroups, exclude, webNames?, defaultMode?, modes: { mode: [{ media?,
//   selector }] } } } }
// A mode mapped to null has an empty list.
export function normalizeSettings(raw = {}, where = 'settings') {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail(where, 'should be a JSON object.');
  const unknown = Object.keys(raw).filter((k) => !TOP.includes(k) && !k.startsWith('$'));
  if (unknown.length) fail(where, `unknown key ${unknown.join(', ')}. The keys are ${TOP.join(', ')}.`);
  const out = { engine: null, webNames: true, collections: {} };
  if (raw.engine !== undefined && raw.engine !== null) {
    if (!ENGINES.includes(raw.engine)) fail(where, `engine \`${raw.engine}\` is not one uxagent knows. Use ${ENGINES.map((e) => `"${e}"`).join(', ')}, or null.`);
    out.engine = raw.engine;
  }
  if (raw.namespace !== undefined) out.namespace = checkNamespace(raw.namespace, `${where}: namespace`);
  if (raw.webNames !== undefined) {
    if (typeof raw.webNames !== 'boolean') fail(where, 'webNames should be true or false.');
    out.webNames = raw.webNames;
  }
  if (raw.webNamePrefix !== undefined && raw.webNamePrefix !== null) {
    if (typeof raw.webNamePrefix !== 'string') fail(where, 'webNamePrefix should be a string, "" for none, or null to find it.');
    const p = raw.webNamePrefix.replace(/^-+|-+$/g, '');
    if (p && !NAME.test(p)) fail(where, `webNamePrefix \`${raw.webNamePrefix}\` is not a CSS name.`);
    out.webNamePrefix = p;
  }
  const cols = raw.collections ?? {};
  if (!cols || typeof cols !== 'object' || Array.isArray(cols)) fail(where, 'collections should be an object keyed by collection name.');
  for (const [name, c] of Object.entries(cols)) {
    const at = `${where}: collections.${name}`;
    if (!c || typeof c !== 'object' || Array.isArray(c)) fail(at, 'should be an object.');
    const bad = Object.keys(c).filter((k) => !COLLECTION.includes(k));
    if (bad.length) fail(at, `unknown key ${bad.join(', ')}. The keys are ${COLLECTION.join(', ')}.`);
    const cs = { tier: 'semantic', dropGroups: [], exclude: [], modes: {} };
    if (c.tier !== undefined) {
      if (!TIERS.includes(c.tier)) fail(at, `tier should be ${TIERS.map((t) => `"${t}"`).join(' or ')}.`);
      cs.tier = c.tier;
    }
    if (c.prefix !== undefined) {
      if (typeof c.prefix !== 'string') fail(at, 'prefix should be a string.');
      const p = c.prefix.replace(/^-+|-+$/g, '');
      if (p && !NAME.test(p)) fail(at, `prefix \`${c.prefix}\` is not a CSS name. Use letters, digits, and dashes.`);
      if (p) cs.prefix = p;
    }
    if (c.dropGroups !== undefined) cs.dropGroups = stringList(`${at}.dropGroups`, c.dropGroups);
    if (c.exclude !== undefined) cs.exclude = stringList(`${at}.exclude`, c.exclude);
    if (c.webNames !== undefined) {
      if (typeof c.webNames !== 'boolean') fail(at, 'webNames should be true or false.');
      cs.webNames = c.webNames;
    }
    if (c.defaultMode !== undefined) {
      if (typeof c.defaultMode !== 'string' || !c.defaultMode.trim()) fail(at, 'defaultMode should be a mode name.');
      cs.defaultMode = c.defaultMode.trim();
    }
    if (c.modes !== undefined) {
      if (!c.modes || typeof c.modes !== 'object' || Array.isArray(c.modes)) fail(at, 'modes should be an object keyed by mode name.');
      for (const [mode, v] of Object.entries(c.modes)) {
        const mw = `${at}.modes.${mode}`;
        cs.modes[mode] = v === null ? [] : (Array.isArray(v) ? v : [v]).map((x) => target(mw, x));
        const keys = cs.modes[mode].map(targetKey);
        if (new Set(keys).size !== keys.length) fail(mw, 'names the same target twice.');
      }
    }
    out.collections[name] = cs;
  }
  return out;
}

export function checkNamespace(given, where = '--namespace') {
  const ns = String(given).replace(/^-+|-+$/g, '');
  if (!NAME.test(ns)) throw new PipelineError(`${where} \`${given}\` is not a usable CSS name. Use letters, digits, and dashes, e.g. ds.`, 2);
  return ns;
}

// Where a declaration block sits, as one string: the selector, or `@media <q> | <selector>`.
// The alpha guard reads the CSS back into the same keys.
export const targetKey = (t) => (t.media ? `@media ${t.media} | ${t.selector}` : t.selector);

// Read a settings file. `rel` turns the path into one for messages.
export function readSettings(file, rel = (p) => p) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    throw new PipelineError(`Cannot read the settings file ${rel(file)}.`, 2);
  }
  let json;
  try {
    json = JSON.parse(text);
  } catch (err) {
    throw new PipelineError(`${rel(file)} is not valid JSON: ${err.message}`, 2);
  }
  return normalizeSettings(json, rel(file));
}

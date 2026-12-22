// Reads Figma variable exports (DTCG-style JSON) into a flat list of tokens, names each
// one, resolves aliases, and turns each value into CSS.
//
// The export, as this reads it (checked against real Figma exports):
// - One folder per collection under `unpacked/`, one `<Mode>.tokens.json` file per mode.
//   The file's root `$extensions["com.figma.modeName"]` names the mode; the file name is
//   the fallback.
// - Groups nest as objects. A token is an object with `$value`; `$type` may sit on the
//   token or on an enclosing group, and `$extensions["com.figma.type"]` is the fallback.
// - `$type` is `color`, `number`, or `string` (anything else is skipped and reported).
// - A colour `$value` is { colorSpace, components, alpha, hex }. `components` is an array
//   [r, g, b] (what Figma writes) or an object { red, green, blue }, each 0 to 1. `hex` is
//   six digits and never carries the alpha.
// - Aliases come in two forms:
//     a `$value` string `{Group.Token}`, naming a token in the same file by its path
//     (a name can hold a dot itself, so `{spacing.0.5}` is `spacing/0.5`); and
//     `$extensions["com.figma.aliasData"]` with `targetVariableSetName` (the collection)
//     and `targetVariableName` (the path, `/`-separated), on a token whose `$value` is
//     already resolved. The ids in aliasData point into the library and do not match the
//     exported `com.figma.variableId`s, so the target is found by collection and path.
// - `$extensions["com.figma.codeSyntax"].WEB` is the variable's web name, e.g.
//   `var(--acme-sys-spacing-sm)`. Not every variable has one, and two variables can
//   declare the same one.
// - `$extensions["com.figma.hiddenFromPublishing"]` marks a variable hidden from the
//   library's consumers in Figma. It is still written (other variables can alias it)
//   and is marked `hidden` in the manifest.
// - `$description` and `$extensions["com.figma.scopes"]` come along. Scopes are also
//   read from `$extensions["com.figma"].scopes`, a shape some exports use.
import { win32 } from 'node:path';
import { unitRule, weightFor } from './units.mjs';
import { isTailwindCollection, SHADCN_NAMES, tailwindTarget, TAILWIND_NAMESPACES } from './tailwind.mjs';

export const DEFAULT_NAMESPACE = 'ds';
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

const joinKebab = (parts) => parts.map(kebab).filter(Boolean).join('-');

// A mode file's name without its folders and `.tokens.json`. The build passes the path as
// the operating system writes it and the review as git does, so either slash ends a
// folder: `win32.basename` splits at both, on every system.
export const modeName = (file) => win32.basename(file).replace(MODE_FILE, '');

// The mode a file holds: the name it declares, else its file name.
export function modeOf(json, file) {
  const declared = json?.$extensions?.['com.figma.modeName'];
  return typeof declared === 'string' && declared.trim() ? declared.trim() : modeName(file);
}

const ALIAS = /^\{([^{}]+)\}$/;
const FIGMA_TYPES = { color: 'color', number: 'number', float: 'number', string: 'string', boolean: 'boolean' };

function scopesOf(ext = {}) {
  const s = ext['com.figma.scopes'] ?? ext['com.figma']?.scopes;
  return Array.isArray(s) ? s.map(String) : undefined;
}

// `var(--x)`, `var(--x, 4px)`, or `--x` → `x`. Anything else (a Sass variable, a JS path)
// is not a CSS name and gives undefined.
export function parseWebName(raw) {
  if (typeof raw !== 'string') return undefined;
  const s = raw.trim();
  const m = s.match(/^var\(\s*--([A-Za-z0-9_-]+)\s*(?:,.*)?\)$/) ?? s.match(/^--([A-Za-z0-9_-]+)$/);
  return m ? m[1] : undefined;
}

function aliasDataOf(ext = {}) {
  const a = ext['com.figma.aliasData'];
  if (!a || typeof a.targetVariableName !== 'string' || typeof a.targetVariableSetName !== 'string') return undefined;
  return { collection: a.targetVariableSetName, path: a.targetVariableName.split('/').map((s) => s.trim()) };
}

// Walk one mode file. Returns [{ path, type, value, aliasPath, aliasData, webName, hidden,
// description, scopes }].
export function walk(json, inheritedType, path = [], out = []) {
  if (!json || typeof json !== 'object' || Array.isArray(json)) return out;
  const type = json.$type ?? inheritedType;
  if ('$value' in json) {
    const ext = json.$extensions ?? {};
    const raw = json.$value;
    const m = typeof raw === 'string' ? raw.match(ALIAS) : null;
    const web = ext['com.figma.codeSyntax']?.WEB;
    out.push({
      path,
      type: type ?? FIGMA_TYPES[String(ext['com.figma.type'] ?? '').toLowerCase()],
      value: m ? undefined : raw,
      aliasPath: m ? m[1].split('.') : undefined,
      aliasData: m ? undefined : aliasDataOf(ext),
      webName: typeof web === 'string' ? web : undefined,
      hidden: ext['com.figma.hiddenFromPublishing'] === true || undefined,
      description: typeof json.$description === 'string' && json.$description.trim() ? json.$description.trim() : undefined,
      scopes: scopesOf(ext),
    });
    return out;
  }
  for (const [key, child] of Object.entries(json)) {
    if (key.startsWith('$')) continue;
    walk(child, type, [...path, key], out);
  }
  return out;
}

// `*` matches any one group or name; anything else matches that name exactly.
const matchesPattern = (pattern, path) => {
  const parts = pattern.split('/').map((s) => s.trim());
  return parts.length === path.length && parts.every((p, i) => p === '*' || p === path[i]);
};

// Leading groups listed in `drop` are left out, as long as a name remains.
export function dropLeading(path, drop = []) {
  let p = path;
  while (p.length > 1 && drop.includes(p[0])) p = p.slice(1);
  return p;
}

// The prefix the export's web names carry, which the namespace replaces.
// - A string in the settings (`webNamePrefix`) is used as given; "" means none.
// - Otherwise, when every declared web name starts with the same first segment, and
//   either that segment is the namespace or the names come from two or more
//   collections, that segment is the prefix. One collection alone is not enough to tell
//   a project prefix (`acme-spacing-sm`, `acme-spacing-md`) from a group name
//   (`spacing-sm`, `spacing-md`), so then nothing is stripped. With the Tailwind engine
//   it can: there the names after the prefix are Tailwind's and shadcn's, so a shared
//   first segment that is not one of those (`ds-color-primary`) is the prefix.
export function findWebPrefix(webNames, namespace, setting, engine = null) {
  if (typeof setting === 'string') return { prefix: setting, how: 'settings' };
  if (!webNames.length) return { prefix: '', how: 'none' };
  const firsts = new Set(webNames.map((w) => w.name.split('-')[0]));
  const collections = new Set(webNames.map((w) => w.collection));
  const [first] = firsts;
  const engineKnows = engine === 'tailwind' && !TAILWIND_NAMESPACES.some((ns) => ns.split('-')[0] === first) && !SHADCN_NAMES.some((n) => n.split('-')[0] === first);
  if (firsts.size === 1 && webNames.every((w) => w.name.includes('-')) && (first === namespace || collections.size > 1 || engineKnows)) {
    return { prefix: first, how: 'found' };
  }
  return { prefix: '', how: 'none' };
}

const colSettings = (settings, collection) => settings?.collections?.[collection] ?? { dropGroups: [], exclude: [], modes: {} };

// sources: [{ collection, mode, file, json }]. settings: normalized (settings.mjs).
// Returns {
//   tokens: [{ name, unitName, collection, mode, type, value, alias, aliasKind, sourceAlpha,
//              named, hidden, description, scopes, file, path }],
//   skipped: [{ name, type, file }], excluded: [{ name, collection }],
//   problems: [string], notes: [string],
//   webPrefix: { prefix, how }, literalAliases: [{ name, collection, target }] }
// `alias` is the CSS name of the target when the value is an alias (`aliasKind` says
// which form); `named` is 'web' or 'derived'.
// `leftover` ([{ collection, folder }], from the build) lists the collections read from a
// folder under `unpacked/` that no zip feeds any more, so a clash with one can say so.
export function collect(sources, namespace, settings = {}, { leftover = [] } = {}) {
  const raw = [];
  const skipped = [];
  const excluded = [];
  const problems = [];
  const notes = [];
  const badWeb = new Set();

  for (const src of sources) {
    const cs = colSettings(settings, src.collection);
    for (const t of walk(src.json)) {
      const label = t.path.join('/');
      if (!['color', 'number', 'string'].includes(t.type)) {
        skipped.push({ name: `${src.collection}/${label}`, type: t.type ?? 'no $type', file: src.file });
        continue;
      }
      if (cs.exclude.some((p) => matchesPattern(p, t.path))) {
        if (!excluded.some((e) => e.collection === src.collection && e.name === label)) excluded.push({ name: label, collection: src.collection });
        continue;
      }
      const useWeb = cs.webNames ?? settings.webNames ?? true;
      let web;
      if (useWeb && t.webName !== undefined) {
        web = parseWebName(t.webName);
        if (!web && !badWeb.has(`${src.collection}/${label}`)) {
          badWeb.add(`${src.collection}/${label}`);
          notes.push(`${src.collection}/${label} declares the web name \`${t.webName}\`, which is not a CSS variable; its name was derived from its path.`);
        }
      }
      raw.push({ ...t, web, collection: src.collection, mode: src.mode, file: src.file });
    }
  }

  // Names.
  const webPrefix = findWebPrefix(
    raw.filter((t) => t.web).map((t) => ({ name: t.web, collection: t.collection })),
    namespace,
    settings.webNamePrefix,
    settings.engine ?? null,
  );
  // A web name that more than one variable declares does not say which of them it means.
  // None of them gets it: each is named from its path, so no token is lost and none is
  // picked by guesswork. The build says which, and how to settle it.
  const claims = new Map(); // declared web name → the variables that declare it
  for (const t of raw) {
    if (!t.web) continue;
    if (!claims.has(t.web)) claims.set(t.web, new Set());
    claims.get(t.web).add(`${t.collection}/${t.path.join('/')}`);
  }
  const shared = new Map(); // the CSS name nobody got → the variables that declared it
  const nameless = new Set(); // variables whose path leaves no CSS name
  for (const t of raw) {
    let rest;
    if (t.web) {
      const p = webPrefix.prefix;
      rest = p && t.web.startsWith(`${p}-`) ? t.web.slice(p.length + 1) : t.web;
      if (claims.get(t.web).size > 1) {
        shared.set(`--${namespace}-${rest}`, [...claims.get(t.web)]);
        rest = undefined;
      }
    }
    if (rest) {
      t.name = `--${namespace}-${rest}`;
      t.named = 'web';
    } else {
      const cs = colSettings(settings, t.collection);
      const own = joinKebab(dropLeading(t.path, cs.dropGroups));
      // A CSS name keeps only unaccented Latin letters and digits, so a name written
      // without any (`色`) leaves nothing, and `--<namespace>-` alone names no token.
      if (!own) nameless.add(`${t.collection}/${t.path.join('/')}`);
      t.name = `--${namespace}-${[cs.prefix, own].filter(Boolean).join('-')}`;
      t.named = 'derived';
    }
    t.unitName = joinKebab(t.path);
  }
  for (const label of nameless) {
    problems.push(`${label} has no letters or digits a CSS name can keep, so it has no name of its own. Give it a web name (code syntax) in Figma, or leave it out with \`exclude\` in the settings.`);
  }

  if (shared.size) {
    const [name, who] = [...shared][0];
    const count = [...shared.values()].reduce((n, list) => n + list.length, 0);
    notes.push(`${shared.size === 1 ? 'One web name is' : `${shared.size} web names are each`} declared by more than one variable${shared.size === 1 ? '' : ', for example'}: ${name}, by ${who.join(' and ')}. A name can only belong to one, so ${count === 2 ? 'both' : `all ${count}`} were named from their path instead. To use the declared name, give each variable its own web name (code syntax) in Figma, or leave out the one you do not need with \`exclude\` in the settings.`);
  }

  // Clashes: one name from two collections, or from two variables in one mode.
  const owner = new Map(); // name → collection
  const perMode = new Map(); // collection|mode|name → path label
  const stale = new Map(); // a clash with a leftover folder: `first|second` → { first, second, old, names }
  const tokens = [];
  for (const t of raw) {
    const label = t.path.join('/');
    if (nameless.has(`${t.collection}/${label}`)) continue;
    const prev = owner.get(t.name);
    if (prev && prev !== t.collection) {
      // A collection renamed in Figma leaves its old folder behind, holding every name the
      // new one has. That is one thing to fix, so it is one problem, not one per token.
      const old = leftover.find((l) => l.collection === prev) ?? leftover.find((l) => l.collection === t.collection);
      if (old) {
        const key = `${prev}|${t.collection}`;
        if (!stale.has(key)) stale.set(key, { first: prev, second: t.collection, old, names: new Set() });
        stale.get(key).names.add(t.name);
        continue;
      }
      problems.push(`${t.name} is defined in both the ${prev} and ${t.collection} collections. Rename one in Figma, or give the collections a prefix in the settings, so each token has its own name.`);
      continue;
    }
    const key = `${t.collection}|${t.mode}|${t.name}`;
    const other = perMode.get(key);
    if (other !== undefined && other !== label) {
      problems.push(`${t.collection}/${other} and ${t.collection}/${label} both become ${t.name}. Rename one in Figma, give one its own web name (code syntax) there, or exclude one in the settings.`);
      continue;
    }
    owner.set(t.name, t.collection);
    perMode.set(key, label);
    tokens.push(t);
  }
  for (const { first, second, old, names } of stale.values()) {
    const [name] = names;
    const more = names.size > 1 ? `, and so ${names.size === 2 ? 'is 1 more name' : `are ${names.size - 1} more names`}` : '';
    problems.push(`${name} is defined in both the ${first} and ${second} collections${more}. ${old.folder}/ has no zip (there is no ${old.collection}.zip), so it is probably left over from a collection that was renamed or removed in Figma: delete that folder and run this again. If both collections are meant to be there, rename one in Figma, or give the collections a prefix in the settings, so each token has its own name.`);
  }

  // Lookups for aliases, by collection and `/`-joined path.
  const byCollection = new Map(); // collection → path → name
  const byMode = new Map(); // collection|mode|path → token
  const anywhere = new Map(); // path → name
  const collections = new Map(); // lower-case name → name
  // A `{Group.Name}` reference joins a path with dots, and a variable's own name can hold
  // one (`0.5`), so the text alone does not say where the groups end: `{spacing.0.5}` is
  // `spacing/0.5`, or `spacing/0/5`. These find the variables a reference can mean.
  const byReference = new Map(); // collection → reference text → [path]
  const anyReference = new Map(); // reference text → [path]
  for (const t of tokens) {
    const key = t.path.join('/');
    if (!byCollection.has(t.collection)) byCollection.set(t.collection, new Map());
    if (!byCollection.get(t.collection).has(key)) {
      const ref = t.path.join('.');
      if (!byReference.has(t.collection)) byReference.set(t.collection, new Map());
      for (const refs of [byReference.get(t.collection), anyReference]) refs.set(ref, [...(refs.get(ref) ?? []), t.path]);
    }
    byCollection.get(t.collection).set(key, t.name);
    byMode.set(`${t.collection}|${t.mode}|${key}`, t);
    if (!anywhere.has(key)) anywhere.set(key, t.name);
    collections.set(t.collection.toLowerCase(), t.collection);
  }
  // The variable a reference means: one in the same collection before one in another, and
  // of several, the path with the most groups (every dot a group, when that exists).
  const most = (paths) => paths && [...paths].sort((a, b) => b.length - a.length)[0];
  for (const t of tokens) {
    if (!t.aliasPath) continue;
    const ref = t.aliasPath.join('.');
    t.aliasPath = most(byReference.get(t.collection)?.get(ref)) ?? most(anyReference.get(ref)) ?? t.aliasPath;
  }
  const excludedKeys = new Set(excluded.map((e) => `${e.collection}|${e.name}`));

  const literalAliases = [];
  const suffixMatched = new Map(); // collection → (alias-data path → exported path)
  for (const t of tokens) {
    if (t.aliasPath) {
      const key = t.aliasPath.join('/');
      t.alias = byCollection.get(t.collection)?.get(key) ?? anywhere.get(key);
      t.aliasKind = 'reference';
      if (!t.alias) {
        const why = excludedKeys.has(`${t.collection}|${key}`) ? 'which the settings exclude' : 'which is not in any exported collection';
        problems.push(`${t.name} (${t.collection}, ${t.mode}) points to {${t.aliasPath.join('.')}}, ${why}. Export the collection that holds it too.`);
      } else if (t.alias === t.name) {
        problems.push(`${t.name} (${t.collection}, ${t.mode}) points to itself.`);
        t.alias = undefined;
      }
    } else if (t.aliasData) {
      // The value is already resolved, so a target outside the export is not a problem:
      // the resolved value is written instead.
      const target = collections.get(t.aliasData.collection.toLowerCase());
      const want = t.aliasData.path.join('/');
      // With the Tailwind engine, the Tailwind collection mirrors Tailwind's own theme: an
      // alias to it is written as a literal value (tailwind.mjs).
      if (!target && settings.engine === 'tailwind' && isTailwindCollection(t.aliasData.collection)) {
        const tw = tailwindTarget(t.aliasData.path);
        if (tw) {
          t.engineAlias = { ...tw, path: `${t.aliasData.collection}/${want}` };
          t.aliasKind = 'engine';
        } else {
          problems.push(`${t.name} (${t.collection}, ${t.mode}) points to ${t.aliasData.collection}/${want}, which has no name in Tailwind's theme. Point it at a Tailwind variable (color/<palette>/<shade>, spacing/<n>, radius/<size>, text/<size>, line-height/<size>, font-weight/<name>), or give it its own value.`);
        }
        continue;
      }
      let name = target && byCollection.get(target).get(want);
      if (!name && target) {
        // The alias data can name the target by a shorter path than the export uses
        // (`25` for `Scale/25`). One variable whose path ends that way is the target.
        const hits = [...byCollection.get(target)].filter(([key]) => key.endsWith(`/${want}`));
        if (hits.length === 1) {
          name = hits[0][1];
          if (!suffixMatched.has(target)) suffixMatched.set(target, new Map());
          suffixMatched.get(target).set(want, hits[0][0]);
        }
      }
      if (name && name !== t.name) {
        t.alias = name;
        t.aliasKind = 'aliasData';
      } else {
        literalAliases.push({ name: t.name, collection: t.collection, target: `${t.aliasData.collection}/${t.aliasData.path.join('/')}` });
      }
    }
  }

  for (const [target, m] of suffixMatched) {
    const [[want, found]] = m;
    notes.push(`${m.size} alias target${m.size === 1 ? '' : 's'} in ${target} matched by the end of the path (Figma's alias data names \`${want}\`; the export has \`${found}\`).`);
  }

  // The alpha each colour has in Figma, following `{...}` references to the value.
  for (const t of tokens) {
    if (t.type !== 'color') continue;
    let cur = t;
    for (let hops = 0; cur && cur.value === undefined && cur.aliasPath && hops < 20; hops++) {
      const key = cur.aliasPath.join('/');
      cur = byMode.get(`${cur.collection}|${cur.mode}|${key}`) ?? tokens.find((x) => x.name === cur.alias && x.value !== undefined);
    }
    const v = cur?.value;
    if (v && typeof v === 'object' && v.alpha !== undefined && Number.isFinite(Number(v.alpha))) t.sourceAlpha = Number(v.alpha);
  }

  return { tokens: tokens.filter((t) => !t.aliasPath || t.alias), skipped, excluded, problems: [...new Set(problems)], notes, webPrefix, literalAliases };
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

const trim = (n) => String(Number(n.toFixed(4)));

// The CSS value of one token. `formatColorFn` is swappable so tests can prove the alpha
// guard catches a broken colour transform.
export function formatValue(token, { formatColorFn = formatColor } = {}) {
  if (token.alias) return `var(${token.alias})`;
  const name = token.unitName ?? token.name ?? '';
  switch (token.type) {
    case 'color':
      return formatColorFn(token.value);
    case 'number': {
      const n = Number(token.value);
      if (!Number.isFinite(n)) throw new Error('is not a number');
      const rule = unitRule({ name, scopes: token.scopes, value: n });
      const v = rule.factor === undefined ? n : n * rule.factor;
      return trim(v) + (Number(trim(v)) === 0 ? '' : rule.unit);
    }
    case 'string': {
      const weight = weightFor({ name, scopes: token.scopes, value: token.value });
      return weight === undefined ? cssString(token.value) : String(weight);
    }
    default:
      throw new Error(`has type ${token.type}`);
  }
}

// True for a colour that is translucent in Figma, whether it is written as a value or as
// an alias (the tokens the alpha guard protects).
export const isTranslucent = (t) => t.type === 'color' && Number.isFinite(t.sourceAlpha) && t.sourceAlpha < 1;

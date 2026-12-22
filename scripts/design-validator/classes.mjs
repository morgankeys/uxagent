// The Tailwind class rules (contract: "Tailwind projects" in design-in-code.md in
// agents/reference/): `primitive-class`, `arbitrary-value`, `off-scale-spacing`,
// `dark-variant-on-semantic`, `unknown-class`, and `bare-theme-variable` (a class reading
// one of shadcn's bare names; the style rules report it in CSS). They run per app, in every
// app that uses Tailwind, when `validate.tailwind.classes` is on (by default with `tokens.engine`
// "tailwind"). Every class is judged by the app's own Tailwind (lib/tailwind.mjs), never by a
// copy of Tailwind's tables.
import fs from 'node:fs';
import path from 'node:path';
import { listSourceFiles } from './components.mjs';
import { MARKUP_EXTENSIONS, SCRIPT_EXTENSIONS, findClasses } from './class-names.mjs';
import { TailwindError, classJudge, isMarker, loadTailwind, tailwindApps } from './lib/tailwind.mjs';
import { literalColors, varNames } from './lib/values.mjs';
import { bareThemeDetail, bareThemeName, isAllowedVariable, isExempt, utilityOf } from './settings.mjs';

const code = (s) => `\`${s}\``;
const posix = (p) => p.split(path.sep).join('/');

// CSS system colours: forced-colours support, not design choices.
const SYSTEM_COLORS = new Set([
  'canvas', 'canvastext', 'linktext', 'visitedtext', 'activetext', 'buttonface', 'buttontext', 'buttonborder',
  'field', 'fieldtext', 'highlight', 'highlighttext', 'selecteditem', 'selecteditemtext', 'mark', 'marktext',
  'graytext', 'accentcolor', 'accentcolortext',
]);

// The token categories `arbitrary-value` checks, by the properties a class's CSS sets, in
// the order they are tried (a ring sets box-shadow too).
const CATEGORIES = [
  ['ring width', /^--tw-(inset-)?ring-shadow$|^--tw-ring-offset-width$/],
  ['shadow', /^--tw-(inset-|drop-|text-)?shadow$|^text-shadow$/],
  ['colour', /(^|-)color$|^fill$|^stroke$|^--tw-gradient-(from|via|to)$|^background$/],
  ['spacing', /^(padding|margin)(-|$)|^(row-|column-)?gap$/],
  ['radius', /^border(-[a-z]+)*-radius$/],
  ['type', /^font-(size|weight|family)$|^--tw-font-weight$|^line-height$|^--tw-leading$|^letter-spacing$|^--tw-tracking$/],
  ['border width', /^border(-[a-z]+)*-width$/],
  ['outline width', /^outline-width$/],
];

// What each semantic namespace looks like in generated CSS, for `dark-variant-on-semantic`.
const SEMANTIC_PROPS = {
  color: ['a colour', /(^|-)color$|^fill$|^stroke$|^--tw-gradient-(from|via|to)$/],
  radius: ['a radius', /^border(-[a-z]+)*-radius$/],
  shadow: ['a shadow', /^--tw-(inset-)?shadow$|^box-shadow$/],
  'inset-shadow': ['a shadow', /^--tw-inset-shadow$/],
  'drop-shadow': ['a shadow', /^--tw-drop-shadow$/],
  'text-shadow': ['a shadow', /^--tw-text-shadow$|^text-shadow$/],
};

const WORD = { color: 'colour', radius: 'radius', shadow: 'shadow', 'inset-shadow': 'shadow', 'drop-shadow': 'shadow', 'text-shadow': 'shadow' };

const declarations = (css) => [...css.matchAll(/(--[\w-]+|[a-z-]+)\s*:\s*([^;{}]+);/g)].map((m) => ({ prop: m[1], value: m[2].trim() }));

// The parts of a class: its variants (`dark`, `hover`) and its utility, without `!`.
function partsOf(cls) {
  const utility = utilityOf(cls);
  const variants = cls.slice(0, cls.length - utility.length).split(':').filter(Boolean);
  return { variants, utility: utility.replace(/^!|!$/g, '') };
}

// The bracketed value of an arbitrary class (`p-[13px]` → `13px`; `[padding:13px]` → `13px`),
// with underscores read as spaces, or undefined.
function arbitraryValue(utility) {
  const prop = /^\[([a-zA-Z-]+):(.+)\]$/.exec(utility);
  if (prop) return { value: prop[2].replace(/_/g, ' ') };
  const m = /^-?[a-z][a-z0-9-]*?-\[(.+)\](\/.+)?$/.exec(utility);
  if (!m) return undefined;
  return { value: m[1].replace(/_/g, ' '), prefix: utility.slice(0, utility.indexOf('-[')) };
}

// Strips var(…), --spacing(…), --theme(…), and --value(…) from a value: what is left is what
// does not read the theme.
function withoutThemeReads(value) {
  let out = value;
  for (;;) {
    const m = /(var|--spacing|--theme|--value|--alpha)\(/.exec(out);
    if (!m) return out;
    let depth = 0;
    let j = m.index + m[0].length - 1;
    for (; j < out.length; j++) {
      if (out[j] === '(') depth++;
      else if (out[j] === ')' && --depth === 0) break;
    }
    out = `${out.slice(0, m.index)} ${out.slice(j + 1)}`;
  }
}

function hasLiteral(value, allowed) {
  if (allowed.has(value.trim().toLowerCase())) return false;
  const rest = withoutThemeReads(value);
  if (/\d/.test(rest)) return true;
  const colors = literalColors(rest, allowed).filter((c) => !SYSTEM_COLORS.has(c.toLowerCase()));
  return colors.length > 0;
}

// Runs the class rules on every app that uses Tailwind. Returns
// { deviations, unchecked: [{ file, count }], notes: [line], error } where `error` is a
// message that stops the run (exit 2).
export async function checkClasses(settings) {
  const out = { deviations: [], unchecked: [], notes: [], apps: [] };
  const apps = tailwindApps(settings).filter((a) => !settings.scope || a.name === settings.scope.app);
  if (!apps.length) return out;
  const hidden = hiddenNames(settings);
  for (const app of apps) {
    if (!app.entries.length) {
      out.notes.push(`The app \`${app.name}\` lists tailwindcss, but none of its global stylesheets imports it, so its classes were not checked. Record its global stylesheet in \`validate.globalStylesheets\`, or set \`validate.tailwind.entry\`.`);
      continue;
    }
    let tailwind;
    try {
      tailwind = await loadTailwind(app);
    } catch (err) {
      if (err instanceof TailwindError) return { ...out, error: err.message };
      throw err;
    }
    let judge;
    try {
      judge = await classJudge({
        tailwind,
        entryFile: path.join(settings.root, app.entries[0]),
        semantic: [...settings.tailwind.semantic],
        hiddenNames: hidden,
      });
    } catch (err) {
      // The stylesheet doesn't compile (an import not there yet, such as a theme not built).
      out.notes.push(`The classes of the app \`${app.name}\` were not checked: Tailwind could not compile ${app.entries[0]} (${String(err.message).split('\n')[0]}). Fix that, then run it again.`);
      continue;
    }
    if (judge.primitiveError) out.notes.push(`In the app \`${app.name}\`, \`primitive-class\` was not checked: without Tailwind's default values, a stylesheet ${app.entries[0]} imports no longer compiles (${judge.primitiveError}). That is usually an \`@apply\` of a Tailwind default in an imported file; the other class rules ran.`);
    out.apps.push(app.name);
    await checkApp(settings, app, judge, out);
  }
  return out;
}

// The bridge names of tokens the manifest marks hidden, in Tailwind's namespaces: the second
// compiler leaves them out, so a class reading one is a primitive.
function hiddenNames(settings) {
  const out = [];
  for (const entry of Object.values(settings.manifest ?? {})) {
    if (!entry?.hidden || !Array.isArray(entry.bridge)) continue;
    for (const name of entry.bridge) if (/^--[a-z]+-/.test(name)) out.push(name);
  }
  return out;
}

async function checkApp(settings, app, judge, out) {
  const scoped = { ...settings, sourceFolders: [app.folder] };
  const extensions = [...SCRIPT_EXTENSIONS, ...MARKUP_EXTENSIONS, ...Object.keys(settings.componentExtensions), '.css'];
  const isTokenFile = (rel) => settings.tokenFiles.some((g) => path.matchesGlob(rel, g));
  const found = [];
  // The classes each component file's own <style> blocks define: known in that file.
  const ownClasses = new Map();
  for (const file of listSourceFiles(scoped, extensions)) {
    const rel = posix(path.relative(settings.root, file));
    if (isTokenFile(rel)) continue;
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    const { classes, unchecked, defined } = findClasses(text, path.extname(file), { functions: settings.tailwind.classFunctions });
    if (unchecked) out.unchecked.push({ file: rel, count: unchecked });
    if (defined.size) ownClasses.set(rel, defined);
    for (const c of classes) found.push({ ...c, file: rel });
  }
  if (!found.length) return;

  const judged = judge.build(found.map((f) => f.cls));
  // Twins: the bare-number form of an arbitrary class, built once for all of them.
  const twins = new Map();
  for (const cls of judged.keys()) {
    const a = arbitraryValue(partsOf(cls).utility);
    const n = a?.prefix && /^(-?\d*\.?\d+)(px)?$/.exec(a.value.trim());
    if (n) twins.set(cls, `${a.prefix}-${n[1]}`);
  }
  const twinCss = twins.size ? judge.build([...new Set(twins.values())]) : new Map();
  const namespaces = new Map();

  const seen = new Set();
  const add = (f, rule, detail) => {
    if (isExempt(settings, f.file, rule, f.cls)) return;
    const k = `${f.file}|${f.line}|${rule}|${detail}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.deviations.push({ file: f.file, line: f.line, rule, detail });
  };

  for (const f of found) {
    const { css, primitive } = judged.get(f.cls);
    const { variants, utility } = partsOf(f.cls);
    if (css === null) {
      if (!isMarker(f.cls) && !settings.tailwind.knownClasses.has(f.cls) && !ownClasses.get(f.file)?.has(f.cls)) add(f, 'unknown-class', `${code(f.cls)} generates no CSS.`);
      continue;
    }
    const decls = declarations(css);

    for (const name of new Set(decls.flatMap((d) => varNames(d.value)))) {
      const token = bareThemeName(settings, name);
      if (token && !isAllowedVariable(settings, name)) add(f, 'bare-theme-variable', `${code(f.cls)}: ${bareThemeDetail(settings, name, token)}`);
    }

    if (primitive) {
      if (!namespaces.has(f.cls)) namespaces.set(f.cls, await judge.namespaceOf(f.cls));
      const word = WORD[namespaces.get(f.cls)] ?? namespaces.get(f.cls) ?? 'this value';
      add(f, 'primitive-class', `${code(f.cls)} reads a Tailwind primitive; ${word} comes from the semantic tier.`);
    }

    const arbitrary = arbitraryValue(utility);
    if (arbitrary) {
      const category = CATEGORIES.find(([, re]) => decls.some((d) => re.test(d.prop)))?.[0];
      if (category && hasLiteral(arbitrary.value, settings.allowedValues)) {
        const twin = twins.get(f.cls);
        const twinRules = twin && twinCss.get(twin)?.css;
        const same = twinRules && normalizeRules(twinRules) === normalizeRules(css);
        add(f, 'arbitrary-value', `${code(f.cls)} sets a raw value in a ${category} utility.${same ? ` ${code(variants.length ? `${variants.join(':')}:${twin}` : twin)} writes the same CSS.` : ''}`);
      }
    }

    for (const m of css.matchAll(/var\(--spacing\)\s*\*\s*(-?[\d.]+)/g)) {
      const step = Math.abs(Number(m[1]));
      if (!settings.tailwind.spacingSteps.has(step)) {
        add(f, 'off-scale-spacing', `${code(f.cls)} is spacing step ${step}, which is not on the design system's spacing scale.`);
        break;
      }
    }

    if (variants.includes('dark')) {
      const what = [...settings.tailwind.semantic]
        .map((ns) => SEMANTIC_PROPS[ns])
        .find((p) => p && decls.some((d) => p[1].test(d.prop)));
      if (what) add(f, 'dark-variant-on-semantic', `${code(f.cls)} changes ${what[0]} for dark mode in the class. Put the dark value in the theme's Dark mode instead.`);
    }
  }
}

// The declarations of a class's rules, without its selectors, for comparing two classes.
const normalizeRules = (css) => declarations(css).map((d) => `${d.prop}:${d.value}`).sort().join(';');

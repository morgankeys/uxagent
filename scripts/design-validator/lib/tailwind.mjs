// The project's own Tailwind, for the class checks (contract: "Tailwind projects" in
// design-in-code.md in agents/reference/). Which apps use Tailwind, which stylesheet each
// compiles from, and what each class generates.
//
// Tailwind is never imported by name: a project without Tailwind must not need it, so it
// is not in the validator's `requires`. It is loaded by path from the app's folder
// (`createRequire`, then `import()` of the resolved file), the way the validator reads any
// project file, so an app in a monorepo uses its own copy.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

export class TailwindError extends Error {}

// The packages are named through these constants, never in an import or a require of a
// literal: they are the project's, resolved from its app folder, and not uxagent's
// dependencies (test/setup/packages.test.mjs checks that every literal one is).
const TAILWIND = 'tailwindcss';
const TAILWIND_NODE = '@tailwindcss/node';

const TAILWIND_IMPORT = /@import\s+(["'])tailwindcss(?:\/[^"']*)?\1[^;]*;/;
const MARKERS = /^(group|peer)(\/[\w-]+)?$/;

const readJson = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return undefined;
  }
};
const posix = (p) => p.split(path.sep).join('/');

// The nearest package.json at or above `dir`, up to `root`, or undefined.
function nearestPackage(dir, root) {
  for (let d = dir; ; d = path.dirname(d)) {
    const pkg = readJson(path.join(d, 'package.json'));
    if (pkg) return pkg;
    if (d === root || path.dirname(d) === d || !d.startsWith(root)) return undefined;
  }
}

// Whether the app's package.json lists tailwindcss.
export function listsTailwind(appDir, root) {
  const pkg = nearestPackage(appDir, root);
  return Boolean(pkg?.dependencies?.tailwindcss || pkg?.devDependencies?.tailwindcss);
}

// Whether a stylesheet imports Tailwind (`@import "tailwindcss"` or `@import "tailwindcss/…"`).
export function importsTailwind(file) {
  try {
    return TAILWIND_IMPORT.test(fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''));
  } catch {
    return false;
  }
}

// The stylesheets an app's classes compile from: `validate.tailwind.entry` if set, else its
// global stylesheets and the one components.json names (at the project root or the app's),
// each inside the app's folder and importing Tailwind. Root-relative paths.
export function entriesFor({ root, folder, globalStylesheets, entry }) {
  const inApp = (rel) => folder === '.' || rel === folder || rel.startsWith(`${folder}/`);
  let candidates = entry;
  if (!candidates) {
    candidates = [...globalStylesheets];
    for (const dir of new Set(['.', folder])) {
      const css = readJson(path.join(root, dir, 'components.json'))?.tailwind?.css;
      if (typeof css === 'string' && css) candidates.push(posix(path.normalize(path.join(dir, css))));
    }
  }
  return [...new Set(candidates)].filter((rel) => !rel.includes('*') && inApp(rel) && importsTailwind(path.join(root, rel)));
}

// Every app that uses Tailwind: its package.json lists tailwindcss and one of its
// stylesheets imports it. Each: { name, folder, dir, entries }. `folder` is root-relative.
export function tailwindApps(settings) {
  const out = [];
  for (const app of settings.apps) {
    const dir = path.resolve(settings.root, app.path);
    if (!fs.existsSync(dir) || !listsTailwind(dir, settings.root)) continue;
    const entries = entriesFor({ root: settings.root, folder: app.path, globalStylesheets: settings.globalStylesheets, entry: settings.tailwind.entry });
    out.push({ name: app.name, folder: app.path, dir, entries });
  }
  return out;
}

// The app's Tailwind: { version, file, compile(css, base) }. Throws a TailwindError when it is
// not installed or not Tailwind 4.
export async function loadTailwind(app) {
  const require = createRequire(path.join(app.dir, 'package.json'));
  let pkgFile;
  try {
    pkgFile = require.resolve(`${TAILWIND}/package.json`);
  } catch {
    throw new TailwindError(`the app \`${app.name}\` lists tailwindcss in its package.json, but it is not installed. Install the app's dependencies, then run it again.`);
  }
  const { version } = readJson(pkgFile) ?? {};
  if (!/^4\./.test(version ?? '')) {
    throw new TailwindError(`the app \`${app.name}\` uses Tailwind ${version}. The Tailwind checks need Tailwind 4, whose theme is CSS.`);
  }
  const pkgDir = path.dirname(pkgFile);
  // Prefer @tailwindcss/node, which every Tailwind 4 build tool depends on: it resolves
  // @import and @plugin as the project's build does.
  try {
    const node = await import(pathToFileURL(require.resolve(TAILWIND_NODE)).href);
    return { version, file: pkgFile, compile: (css, base) => node.compile(css, { base, onDependency() {} }) };
  } catch {
    // Not installed: tailwindcss's own compile, with a stylesheet loader written here.
  }
  const tw = await import(pathToFileURL(require.resolve(TAILWIND)).href);
  return {
    version,
    file: pkgFile,
    compile: (css, base) => tw.compile(css, {
      base,
      loadStylesheet: async (id, from) => loadStylesheet(id, from, pkgDir),
      loadModule: async (id) => {
        throw new TailwindError(`the stylesheet loads the plugin \`${id}\`, which needs @tailwindcss/node. Install it in the app (any Tailwind 4 build tool brings it).`);
      },
    }),
  };
}

function loadStylesheet(id, from, tailwindDir) {
  let file;
  if (id === 'tailwindcss') file = path.join(tailwindDir, 'index.css');
  else if (id.startsWith('tailwindcss/')) {
    const sub = id.slice('tailwindcss/'.length);
    file = path.join(tailwindDir, sub.endsWith('.css') ? sub : `${sub}.css`);
  } else if (id.startsWith('.') || path.isAbsolute(id)) file = path.resolve(from, id);
  else {
    const require = createRequire(path.join(from, 'index.css'));
    try {
      const pkgFile = require.resolve(`${id.split('/').slice(0, id.startsWith('@') ? 2 : 1).join('/')}/package.json`);
      const pkg = readJson(pkgFile) ?? {};
      const sub = id.split('/').slice(id.startsWith('@') ? 2 : 1).join('/');
      file = path.join(path.dirname(pkgFile), sub || pkg.style || 'index.css');
    } catch {
      file = require.resolve(id);
    }
  }
  return { path: file, base: path.dirname(file), content: fs.readFileSync(file, 'utf8') };
}

// ---- what a class generates ------------------------------------------------------------------

// CSS's escape for an identifier, as Tailwind writes class selectors.
export function escapeClass(value) {
  let out = '';
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    const code = value.charCodeAt(i);
    if (code === 0) out += '\uFFFD';
    else if ((code >= 1 && code <= 31) || code === 127 || (i === 0 && /\d/.test(c)) || (i === 1 && /\d/.test(c) && value[0] === '-')) {
      out += `\\${code.toString(16)} `;
    } else if (i === 0 && c === '-' && value.length === 1) out += `\\${c}`;
    else if (code >= 128 || /[\w-]/.test(c)) out += c;
    else out += `\\${c}`;
  }
  return out;
}

// The top-level rules of Tailwind's output (inside `@layer`), each { selector, css }.
function rulesOf(css) {
  const out = [];
  const walk = (text, from, to) => {
    let i = from;
    let start = from;
    while (i < to) {
      const c = text[i];
      if (c === '\\') {
        i += 2;
      } else if (c === '"' || c === "'") {
        i++;
        while (i < to && text[i] !== c) i += text[i] === '\\' ? 2 : 1;
        i++;
      } else if (c === ';') {
        start = ++i;
      } else if (c === '{') {
        const prelude = text.slice(start, i).trim();
        let depth = 1;
        let j = i + 1;
        while (j < to && depth) {
          const d = text[j];
          if (d === '\\') j++;
          else if (d === '"' || d === "'") {
            j++;
            while (j < to && text[j] !== d) j += text[j] === '\\' ? 2 : 1;
          } else if (d === '{') depth++;
          else if (d === '}') depth--;
          j++;
        }
        if (prelude.startsWith('@') && !/^@(-[a-z]+-)?(keyframes|property|font-face|counter-style|page)\b/.test(prelude)) walk(text, i + 1, j - 1);
        else if (!prelude.startsWith('@')) out.push({ selector: prelude, css: text.slice(i + 1, j - 1) });
        i = j;
        start = j;
      } else if (c === '}') {
        start = ++i;
      } else i++;
    }
  };
  walk(css, 0, css.length);
  return out;
}

// For each class, the CSS of the rules whose selector holds it, or null when none does.
export function attribute(css, classes) {
  const wanted = new Map(classes.map((c) => [`.${escapeClass(c)}`, c]));
  const out = new Map(classes.map((c) => [c, null]));
  for (const rule of rulesOf(css)) {
    for (const [sel, cls] of wanted) {
      let at = rule.selector.indexOf(sel);
      while (at >= 0) {
        const after = rule.selector[at + sel.length];
        if (after === undefined || !/[\w-]|\\/.test(after)) {
          out.set(cls, `${out.get(cls) ?? ''}${rule.css}\n`);
          break;
        }
        at = rule.selector.indexOf(sel, at + 1);
      }
    }
  }
  return out;
}

export const isMarker = (cls) => MARKERS.test(cls);

// Compiles an app's entry twice: as it is, and without Tailwind's own values in the
// namespaces that must be semantic (and without the bridge names of hidden tokens). A class
// that generates CSS with the first and nothing with the second reads a primitive.
// Returns { build(classes) → Map(class → { css, primitive }), namespaceOf(class) }.
export async function classJudge({ tailwind, entryFile, semantic, hiddenNames = [] }) {
  const text = entryFile ? fs.readFileSync(entryFile, 'utf8') : '@import "tailwindcss";';
  const base = entryFile ? path.dirname(entryFile) : process.cwd();
  // The second compiler has no primitives, so an `@apply bg-blue-600` in the stylesheet
  // would stop it. Its @apply lines are left out there: it only needs the theme. (The
  // classes an @apply names are checked like any other, from the stylesheet's text.)
  const applyFree = stripApply(text);
  const without = (namespaces, extra = []) => {
    const reset = `\n@theme { ${namespaces.map((ns) => `--${ns}-*: initial;`).join(' ')} }\n`;
    const m = TAILWIND_IMPORT.exec(applyFree);
    const at = m ? m.index + m[0].length : 0;
    const tail = extra.length ? `\n@theme { ${extra.map((n) => `${n}: initial;`).join(' ')} }\n` : '';
    return `${applyFree.slice(0, at)}${reset}${applyFree.slice(at)}${tail}`;
  };
  const full = await tailwind.compile(text, base);
  // A stylesheet it imports can still @apply a primitive. Then the primitive test is off
  // for this app (`primitiveError` says why), and every other class rule still runs.
  let strict = null;
  let primitiveError = null;
  try {
    strict = await tailwind.compile(without([...semantic], hiddenNames), base);
  } catch (err) {
    primitiveError = String(err.message).split('\n')[0];
  }
  const single = new Map();
  return {
    primitiveError,
    build(classes) {
      const list = [...new Set(classes)];
      const a = attribute(full.build(list), list);
      const b = strict ? attribute(strict.build(list), list) : null;
      return new Map(list.map((c) => [c, { css: a.get(c), primitive: Boolean(b) && a.get(c) !== null && b.get(c) === null }]));
    },
    // The semantic namespace a primitive class reads: the one whose removal alone makes it
    // generate nothing.
    async namespaceOf(cls) {
      for (const ns of semantic) {
        if (!single.has(ns)) single.set(ns, await tailwind.compile(without([ns], hiddenNames), base));
        const css = attribute(single.get(ns).build([cls]), [cls]).get(cls);
        if (css === null) return ns;
      }
      return undefined;
    },
  };
}

// The stylesheet without its `@apply …;` declarations, comments and strings left alone.
export function stripApply(css) {
  return css.replace(/(\/\*[\s\S]*?\*\/|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|@apply\b[^;{}]*;?/g, (m, keep) => keep ?? '');
}

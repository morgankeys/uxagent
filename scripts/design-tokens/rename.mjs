// `design-tokens rename-namespace --from <old> --to <new> <folder>...`: carries a change of
// token namespace through the code that uses the tokens, so `var(--old-color-primary)`
// becomes `var(--new-color-primary)`.
//
// It is literal: it rewrites only whole custom-property names that start with exactly
// `--<old>-`. `--older-x`, `block--old-x` (a BEM modifier), and `x--old-y` are left alone.
// It skips node_modules, folders whose name starts with a dot, files it cannot read as
// text, and the generated token files (rerun the build to regenerate those).
//
// The build puts the namespace in two more places: the attribute a mode goes under
// (`data-<old>-<collection>`) and the class of a compound style (`<old>-<style>`). Those
// are not rewritten, because an attribute or a class with that start is not always the
// build's. They are counted and listed, for a person to change.
import fs from 'node:fs';
import path from 'node:path';
import { PipelineError } from './errors.mjs';
import { HEADER_MARK } from './build.mjs';

// Files that can hold token references.
export const TEXT_EXT = new Set([
  '.css', '.scss', '.sass', '.less', '.pcss', '.postcss', '.styl',
  '.html', '.htm', '.svelte', '.vue', '.astro',
  '.js', '.mjs', '.cjs', '.jsx', '.ts', '.mts', '.cts', '.tsx',
  '.md', '.mdx', '.json', '.yml', '.yaml', '.txt',
]);

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// The pattern for whole custom-property names with exactly this prefix: not preceded by a
// name character, and followed by one.
export const prefixPattern = (ns) => new RegExp(`(?<![A-Za-z0-9_-])--${escape(ns)}-(?=[A-Za-z0-9_])`, 'g');

// Rewrite one text. Returns { text, count }.
export function renameIn(text, from, to) {
  let count = 0;
  const out = text.replace(prefixPattern(from), () => {
    count++;
    return `--${to}-`;
  });
  return { text: out, count };
}

// What the rebuild renames and this command leaves: { attributes, classes } counted in one
// text. `styles` are the names in the styles file; a class counts only when it is one of
// those, whole (`old-body-md`, not `old-body-md-wide` or `--old-body-md`).
export function leftIn(text, from, styles = []) {
  const count = (re) => [...text.matchAll(re)].length;
  const start = `(?<![A-Za-z0-9_-])`;
  return {
    attributes: count(new RegExp(`${start}data-${escape(from)}-(?=[A-Za-z0-9_])`, 'g')),
    classes: styles.length ? count(new RegExp(`${start}${escape(from)}-(?:${styles.map(escape).join('|')})(?![A-Za-z0-9_-])`, 'g')) : 0,
  };
}

function* files(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* files(p);
    else if (e.isFile() && TEXT_EXT.has(path.extname(e.name).toLowerCase())) yield p;
  }
}

const inside = (root, p) => {
  const rel = path.relative(root, p);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
};

// opts: { root, from, to, folders: [abs], skip: [abs files or folders], styles: [names],
// dryRun }. Returns { changed: [{ file, count }], total, scanned,
// byHand: [{ file, attributes, classes }] }.
export function renameNamespace({ root, from, to, folders, skip = [], styles = [], dryRun = false }) {
  if (from === to) throw new PipelineError(`--from and --to are both ${from}. Nothing to rename.`, 2);
  if (!folders.length) throw new PipelineError('Name the folders to rewrite, e.g. `rename-namespace --from old --to new src`.', 2);
  const rel = (p) => path.relative(root, p).split(path.sep).join('/') || '.';
  for (const f of folders) {
    if (!inside(root, f)) throw new PipelineError(`${f} is outside the project. Point it at a folder inside ${root}.`, 2);
    if (!fs.existsSync(f)) throw new PipelineError(`${rel(f)} does not exist.`, 2);
  }
  const skipped = new Set(skip.map((s) => path.resolve(s)));
  const seen = new Set();
  const changed = [];
  const byHand = [];
  let scanned = 0;
  for (const folder of folders) {
    const list = fs.statSync(folder).isDirectory() ? files(folder) : [folder];
    for (const file of list) {
      if (seen.has(file) || [...skipped].some((s) => file === s || file.startsWith(s + path.sep))) continue;
      seen.add(file);
      const text = fs.readFileSync(file, 'utf8');
      if (text.includes('\u0000') || text.includes(HEADER_MARK)) continue;
      scanned++;
      const left = leftIn(text, from, styles);
      if (left.attributes || left.classes) byHand.push({ file: rel(file), ...left });
      const r = renameIn(text, from, to);
      if (!r.count) continue;
      if (!dryRun) fs.writeFileSync(file, r.text);
      changed.push({ file: rel(file), count: r.count });
    }
  }
  return { changed, total: changed.reduce((n, c) => n + c.count, 0), scanned, byHand };
}

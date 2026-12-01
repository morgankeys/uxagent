// The package as setup sees it: where it is, what it ships, and which file in the package
// each copied file in a project comes from. The package's copy of a file is its
// "reference copy"; a project's copy under `.uxagent/` is the one that runs and is read.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STATE_DIR } from '../config/defaults.mjs';

export const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const PKG_NAME = 'uxagent';
export const VERSION = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8')).version;

export const posix = (p) => p.split(path.sep).join('/');
// "a", "a and b", "a, b, and c".
export const sentence = (items) => (items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`);

export const readManifest = () => JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'agents/manifest.json'), 'utf8'));

// The id git gives a file with this content (`git hash-object`). The lock records it for
// the reference copy a file was written from, so a later run can tell an untouched file
// from a changed one, and can find that reference copy again as a blob in the project's
// own git history.
export function blobHash(content) {
  const bytes = Buffer.isBuffer(content) ? content : Buffer.from(content);
  return crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
}

// Every file under `dir`, relative to it, with forward slashes, sorted.
export function listFiles(dir, base = dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((entry) => {
      const full = path.join(dir, entry.name);
      return entry.isDirectory() ? listFiles(full, base) : [posix(path.relative(base, full))];
    });
}

// Package folder -> project folder. The structure under each is mirrored exactly, so a
// relative link between two packaged files resolves in both places.
export const DOC_FOLDERS = ['context', 'reference', 'prompts'];
export const MIRROR = [
  ['agents/skills', `${STATE_DIR}/skills`],
  ...DOC_FOLDERS.map((dir) => [`agents/${dir}`, `${STATE_DIR}/${dir}`]),
  ['scripts', `${STATE_DIR}/scripts`],
];

// Learned context shares `.uxagent/context/` with the packaged context. It is the
// project's: nothing is ever copied there, reset, or removed.
export const LEARNED = `${STATE_DIR}/context/learned`;
export const isLearned = (rel) => rel === LEARNED || rel.startsWith(`${LEARNED}/`);

// The package-relative path of the reference copy of a project file, or null when the
// file is not a copy of anything (a stub, a rule, a project file).
export function referenceFor(rel) {
  if (isLearned(rel)) return null;
  for (const [from, to] of MIRROR) {
    if (rel.startsWith(`${to}/`)) return `${from}${rel.slice(to.length)}`;
  }
  return null;
}

// A skill has a script when `scripts/<skill name>/index.mjs` exists. The script is copied
// with its skill and runs as `npx uxagent <the skill's command>`.
export const scriptEntry = (skillName) => path.join(PKG_ROOT, 'scripts', skillName, 'index.mjs');
export const hasScript = (skillName) => fs.existsSync(scriptEntry(skillName));

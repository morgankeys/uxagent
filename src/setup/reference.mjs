// The package as setup sees it: where it is, what it ships, how a file's content is
// identified, and where its files go in a project.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CUSTOM_DIR, STATE_DIR } from '../config/defaults.mjs';

export const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const PKG_NAME = 'uxagent';
export const VERSION = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8')).version;

export const posix = (p) => p.split(path.sep).join('/');
// "a", "a and b", "a, b, and c".
export const sentence = (items) => (items.length < 3 ? items.join(' and ') : `${items.slice(0, -1).join(', ')}, and ${items.at(-1)}`);

export const readManifest = () => JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'agents/manifest.json'), 'utf8'));

// The id git gives a file with this content (`git hash-object`). The lock records it for
// each file setup wrote, so a later run can tell an untouched file from a changed one.
export function blobHash(content) {
  const bytes = Buffer.isBuffer(content) ? content : Buffer.from(content);
  return crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
}

// Line endings alone do not make a file different: git may check a text file out with
// CRLF (a Windows checkout, usually).
const isBinary = (bytes) => bytes.subarray(0, 8000).includes(0);
const hasCrlf = (bytes) => bytes.includes('\r\n');
const swap = (bytes, from, to) => Buffer.from(bytes.toString('latin1').replace(from, to), 'latin1');
const toLf = (bytes) => (hasCrlf(bytes) ? swap(bytes, /\r\n/g, '\n') : bytes);

// The id of a file's content whatever its line endings: what a CRLF checkout of a text
// file and an LF one have in common.
export const contentId = (bytes) => blobHash(isBinary(bytes) ? bytes : toLf(bytes));

// Is this content the one with the given id, give or take line endings?
export function matches(bytes, ref) {
  if (blobHash(bytes) === ref) return true;
  return hasCrlf(bytes) && !isBinary(bytes) && blobHash(toLf(bytes)) === ref;
}

// `bytes` with the line endings of `like`, the file it replaces.
export function withEndingsOf(like, bytes) {
  if (isBinary(bytes) || isBinary(like)) return bytes;
  const text = like.toString('latin1');
  const crlf = (text.match(/\r\n/g) ?? []).length;
  return crlf && crlf * 2 > (text.match(/\n/g) ?? []).length ? swap(toLf(bytes), /\n/g, '\r\n') : bytes;
}

// Where a path really is, once every link on the way is followed. A path that is not
// there yet is taken as far as it exists: a link to nothing is where the link points, and a
// file to be created is in the real place of its folder.
export function realPath(file) {
  try {
    return fs.realpathSync(file);
  } catch {
    let target = null;
    try {
      target = path.resolve(path.dirname(file), fs.readlinkSync(file));
    } catch {
      // Not a link: a file or a folder that is not there.
    }
    if (target !== null) return realPath(target);
    const dir = path.dirname(file);
    return dir === file ? file : path.join(realPath(dir), path.basename(file));
  }
}

// Do two paths name one file? A link and what it points at do.
export const sameFile = (a, b) => realPath(a) === realPath(b);

// The paths among `rels` (relative to the project root) that setup must not write: each is,
// or goes through, a link that leads outside the project. A link in the project can lead out
// of it: a file, or a folder on the way to one. Setup writes only inside the project, so it
// looks at every place first, and stops before the first write if one is somewhere else.
export function outsideProject(root, rels) {
  const realRoot = fs.realpathSync(root);
  const lands = (file) => {
    for (let at = file; ; at = path.dirname(at)) {
      let link = false;
      try {
        link = fs.lstatSync(at).isSymbolicLink();
        const real = fs.realpathSync(at);
        return real === realRoot || real.startsWith(realRoot + path.sep);
      } catch {
        if (link) return false; // A link to nothing: writing would create its target.
      }
    }
  };
  return rels.filter((rel) => !lands(path.resolve(root, rel)));
}

// What setup says when it stops on such a path. `stopped` is what did not happen.
export const outsideMessage = (outside, stopped = 'setup stopped before changing anything') => (
  `${stopped}, because ${outside.length === 1 ? 'this path is, or goes through, a link' : 'these paths are, or go through, links'} `
  + `that lead outside the project:\n${outside.map((rel) => `  ${rel}`).join('\n')}\n`
  + 'Setup writes only inside the project. Replace the link with a real file or folder, then run `npx uxagent setup` again.'
);

// Text as setup compares it. Line endings alone do not make a marked section, a stub, or
// the lock different: a checkout with `core.autocrlf` holds the same text with CRLF.
export const lf = (text) => text.replaceAll('\r\n', '\n');
// `text` with the line endings of `like`, the text of the file it replaces.
export const textWithEndingsOf = (like, text) => withEndingsOf(Buffer.from(like), Buffer.from(text)).toString();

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

// uxagent's own zone in a project: the skills and docs agents read, written by setup and
// rewritten on every update. Nobody edits it.
export const LIBRARY = `${STATE_DIR}/.library`;

// The packaged doc folders under agents/, written whole into the library. The structure
// under each is mirrored exactly, and so are the skills beside them, so a relative link
// between two packaged files resolves in both places.
export const DOC_FOLDERS = ['context', 'reference', 'prompts'];

// The project's zone, `.uxagent/customizations/`: its own versions of scripts and skills,
// and the docs it adds. Setup never writes, resets, or removes a file there.
export const isCustom = (rel) => rel === CUSTOM_DIR || rel.startsWith(`${CUSTOM_DIR}/`);
// The project's own version of a script or a skill is the folder of that name in its
// zone. That the folder is there is the whole record: nothing else says so.
export const customScript = (name) => `${CUSTOM_DIR}/scripts/${name}`;
export const customSkill = (name) => `${CUSTOM_DIR}/skills/${name}`;
export const isCustomized = (root, rel) => fs.existsSync(path.join(root, rel)) && fs.statSync(path.join(root, rel)).isDirectory();

// A skill has a script when `scripts/<skill name>/index.mjs` exists. It runs from the
// package, as `npx uxagent <the skill's command>`.
export const scriptEntry = (skillName) => path.join(PKG_ROOT, 'scripts', skillName, 'index.mjs');
export const hasScript = (skillName) => fs.existsSync(scriptEntry(skillName));

// What an update needs for a copied file the project changed: the reference copy the file
// started from (its "base"), a three-way merge of uxagent's changes into it, and an account
// of what changed in uxagent's version for a file setup will not write.
//
// A file is merged from three versions:
//   base    the reference copy the project's file was written from (the lock records its id)
//   ours    the project's file as it is now
//   theirs  the reference copy the installed package ships now
//
// The base has to be exact, so it is only ever taken from a place that holds it under its
// own id, and it is checked against that id. A base is never reconstructed or guessed.
import fs from 'node:fs';
import path from 'node:path';
import { STATE_DIR } from '../config/defaults.mjs';
import { blob, diffLines, isRepo, isShallow, mergeFile } from './git.mjs';
import { VERSION, blobHash } from './reference.mjs';

// ---------------------------------------------------------------------------------------
// Text and line endings.

// Git's own test for "not a text file": a NUL byte near the start.
export const isBinary = (bytes) => bytes.subarray(0, 8000).includes(0);

const hasCrlf = (bytes) => bytes.includes('\r\n');
const swap = (bytes, from, to) => Buffer.from(bytes.toString('latin1').replace(from, to), 'latin1');
export const toLf = (bytes) => (hasCrlf(bytes) ? swap(bytes, /\r\n/g, '\n') : bytes);
const toCrlf = (bytes) => swap(toLf(bytes), /\n/g, '\r\n');

// Does this file end its lines with CRLF (a Windows checkout, usually)?
function usesCrlf(bytes) {
  const text = bytes.toString('latin1');
  const crlf = text.split('\r\n').length - 1;
  return crlf > 0 && crlf * 2 > text.split('\n').length - 1;
}

// `bytes` with the line endings `like` has, so that writing it does not flip every line.
export const withEndingsOf = (like, bytes) => (isBinary(bytes) || isBinary(like) ? bytes : usesCrlf(like) ? toCrlf(bytes) : bytes);

// Is this content the reference copy with the given id? Line endings alone do not make a
// file different: git may check a text file out with CRLF.
export function matches(bytes, ref) {
  if (blobHash(bytes) === ref) return true;
  return hasCrlf(bytes) && !isBinary(bytes) && blobHash(toLf(bytes)) === ref;
}

// ---------------------------------------------------------------------------------------
// How much of the reference copy is left in the project's file.

// The lines that say something: a line of only brackets or white space is in every file.
const tellingLines = (bytes) => toLf(bytes).toString('utf8').split('\n')
  .map((line) => line.trimEnd())
  .filter((line) => /[\p{L}\p{N}]/u.test(line));

// The share (0 to 1) of the base's lines that are still in the file, wherever they are.
// A line that occurs twice in the base has to occur twice in the file to count twice.
export function remaining(base, ours) {
  const lines = tellingLines(base);
  if (!lines.length) return 1;
  const have = new Map();
  for (const line of tellingLines(ours)) have.set(line, (have.get(line) ?? 0) + 1);
  let kept = 0;
  for (const line of lines) {
    const left = have.get(line) ?? 0;
    if (!left) continue;
    kept++;
    have.set(line, left - 1);
  }
  return kept / lines.length;
}

// ---------------------------------------------------------------------------------------
// The merge.

// The names on the conflict markers setup writes: `<<<<<<< your version` opens a place
// both sides changed, and `>>>>>>> uxagent <version>` closes it.
export const LABELS = { ours: 'your version', base: 'the version it started from', theirs: `uxagent ${VERSION}` };

// Does a file still hold a conflict marker that setup wrote? Either end of one counts:
// a place that was half tidied up is not settled.
export const hasMarkers = (bytes) => !isBinary(bytes) && /^(<{7} your version\r?$|>{7} uxagent )/m.test(bytes.toString('utf8'));

// Merges uxagent's changes (base -> theirs) into the project's file (ours), in memory.
// Returns { bytes, conflicts }, or null when git cannot merge the file. The result keeps
// the project file's line endings.
export function threeWay(ours, base, theirs) {
  const like = (bytes) => withEndingsOf(ours, bytes);
  return mergeFile({ ours, base: like(base), theirs: like(theirs) }, LABELS);
}

// What changed in uxagent's version, from the base to what the package ships now:
// { lines, added, removed }, where `lines` is a unified diff without its file header.
// Null when git is not there to make it.
export function upstreamChange(base, theirs) {
  const lines = diffLines(toLf(base), toLf(theirs));
  if (!lines) return null;
  const count = (sign) => lines.filter((line) => line.startsWith(sign)).length;
  return { lines, added: count('+'), removed: count('-') };
}

// ---------------------------------------------------------------------------------------
// Finding and keeping bases.
//
// `.uxagent/base/<id>` holds the reference copy with that id, for every copied file that
// is no longer identical to the reference copy it started from. An untouched file needs
// none: it is its own base. The folder is committed with the project, so a base is there
// in a shallow clone and for a teammate, and after a merge, when the new base was never a
// file in the project at all.

export const BASE_DIR = `${STATE_DIR}/base`;
export const isBase = (rel) => rel.startsWith(`${BASE_DIR}/`);
const basePath = (root, ref) => path.join(root, BASE_DIR, ref);
const isId = (name) => /^[0-9a-f]{40}$/.test(name);

// A file's content if it is the reference copy `ref`, with the reference's line endings.
function verified(bytes, ref) {
  if (!bytes) return null;
  if (blobHash(bytes) === ref) return bytes;
  return matches(bytes, ref) ? toLf(bytes) : null;
}

const stored = (root, ref) => (isId(ref) && fs.existsSync(basePath(root, ref)) ? verified(fs.readFileSync(basePath(root, ref)), ref) : null);

// Looks bases up for one plan. `find(ref, candidates)` returns the reference copy with
// that id, or null. It looks, in order, at: the candidates (the package's current copy,
// and the project's file, either of which may be it), `.uxagent/base/`, and the blobs in
// the project's git repository, which has it if the file was ever committed untouched.
export function baseFinder(root) {
  const seen = new Map();
  let repo;
  const inRepo = () => (repo ??= isRepo(root));
  const find = (ref, candidates = []) => {
    for (const bytes of candidates) {
      const hit = verified(bytes, ref);
      if (hit) return hit;
    }
    if (!seen.has(ref)) seen.set(ref, stored(root, ref) ?? (inRepo() ? verified(blob(root, ref), ref) : null));
    return seen.get(ref);
  };
  return { find, inRepo, shallow: () => inRepo() && isShallow(root) };
}

// The changes that leave `.uxagent/base/` holding exactly the bases in `needed`
// (Map: id -> content): { writes, deletes }.
export function basePlan(root, needed) {
  const dir = path.join(root, BASE_DIR);
  const have = fs.existsSync(dir) ? fs.readdirSync(dir).filter(isId) : [];
  const writes = [...needed]
    .filter(([ref]) => !stored(root, ref))
    .map(([ref, bytes]) => ({ path: `${BASE_DIR}/${ref}`, kind: 'base', action: 'create', bytes }));
  const deletes = have.filter((ref) => !needed.has(ref)).map((ref) => `${BASE_DIR}/${ref}`);
  return { writes, deletes };
}

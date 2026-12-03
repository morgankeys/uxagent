// The change log: what changed in each skill and each script, release by release.
//
// The package ships `changes/<version>.json`, one file per release. A project that has
// made a skill or a script its own (`npx uxagent customize`) no longer gets uxagent's
// changes to it, so an update tells the project which of its customizations uxagent
// changed, and `npx uxagent customize <path> --changes` shows the changes from these
// files, to be brought across by hand. Nothing is merged, and no older version of
// anything is kept in a project.
//
// One file:
//   version   the release it describes
//   previous  the release before it, or null for the first one
//   state     every skill and script in this release, by key (`skills/<name>`,
//             `scripts/<name>`), with a hash of its folder. The check compares it with
//             the folders as they are, so an entry that was written before the last edit
//             is caught without asking git.
//   changed   the keys that differ from the previous release:
//               { added: true }      new in this release
//               { removed: true }    no longer shipped
//               { files: [{ path, change: 'added' | 'changed' | 'removed', diff }] }
//             `diff` is a unified diff of the file, without its header lines.
//
// Reading is all a project needs. Writing is for whoever releases uxagent
// (`npm run changes`), and needs git: the previous release is read from its tag.
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PKG_ROOT, contentId, listFiles } from './reference.mjs';

export const CHANGES_DIR = 'changes';
const FOLDERS = { skills: 'agents/skills', scripts: 'scripts' };

// The folder of a key in the package: `skills/design-tokens` -> `agents/skills/design-tokens`.
export function folderOf(key) {
  const [kind, name] = key.split('/');
  return `${FOLDERS[kind]}/${name}`;
}

// 1.2.10 after 1.2.9; a pre-release (1.3.0-beta.1) before its release.
export function compareVersions(a, b) {
  const parse = (v) => {
    const [core, pre] = v.split('-', 2);
    return { core: core.split('.').map(Number), pre: pre?.split('.') ?? null };
  };
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if ((x.core[i] ?? 0) !== (y.core[i] ?? 0)) return (x.core[i] ?? 0) - (y.core[i] ?? 0);
  if (!x.pre || !y.pre) return x.pre ? -1 : y.pre ? 1 : 0;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    if (x.pre[i] === y.pre[i]) continue;
    if (x.pre[i] === undefined || y.pre[i] === undefined) return x.pre[i] === undefined ? -1 : 1;
    const [m, n] = [Number(x.pre[i]), Number(y.pre[i])];
    return Number.isNaN(m) || Number.isNaN(n) ? (x.pre[i] < y.pre[i] ? -1 : 1) : m - n;
  }
  return 0;
}

// Every release the package has an entry for, oldest first.
export function releases(pkgRoot = PKG_ROOT) {
  const dir = path.join(pkgRoot, CHANGES_DIR);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')))
    .sort((a, b) => compareVersions(a.version, b.version));
}

// What changed in one skill or script in the releases after `since`, oldest first:
// [{ version, added?, removed?, files? }]. `since` null means every release.
export function changesSince(key, since, pkgRoot = PKG_ROOT) {
  return releases(pkgRoot)
    .filter((release) => (since === null || compareVersions(release.version, since) > 0) && release.changed[key])
    .map((release) => ({ version: release.version, ...release.changed[key] }));
}

// ---------------------------------------------------------------------------------------
// Writing and checking.

const version = (pkgRoot) => JSON.parse(fs.readFileSync(path.join(pkgRoot, 'package.json'), 'utf8')).version;

// A hash of a folder: every file in it, by path and content. Line endings do not count,
// so a checkout with CRLF has the hashes the entry was written with.
function folderHash(dir) {
  const hash = crypto.createHash('sha1');
  for (const rel of listFiles(dir)) hash.update(`${rel}\0${contentId(fs.readFileSync(path.join(dir, rel)))}\n`);
  return hash.digest('hex');
}

// Every skill and script in the package as it is now: key -> hash.
export function currentState(pkgRoot = PKG_ROOT) {
  const state = {};
  for (const [kind, folder] of Object.entries(FOLDERS)) {
    const dir = path.join(pkgRoot, folder);
    if (!fs.existsSync(dir)) continue;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (entry.isDirectory()) state[`${kind}/${entry.name}`] = folderHash(path.join(dir, entry.name));
    }
  }
  return state;
}

const git = (pkgRoot, args) => spawnSync('git', args, { cwd: pkgRoot, encoding: 'buffer', maxBuffer: 256 * 1024 * 1024 });

// The files of one folder as a release's tag has them: path -> content.
function taggedFiles(pkgRoot, tag, folder) {
  const listed = git(pkgRoot, ['ls-tree', '-r', '-z', '--name-only', tag, '--', folder]);
  if (listed.status !== 0) throw new Error(`git could not list ${folder} at ${tag}: ${String(listed.stderr).trim()}`);
  const files = new Map();
  for (const file of String(listed.stdout).split('\0').filter(Boolean)) {
    files.set(path.posix.relative(folder, file), git(pkgRoot, ['show', `${tag}:${file}`]).stdout);
  }
  return files;
}

// A unified diff of two versions of a file, without the header lines that name them.
function diffOf(before, after) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-changes-'));
  try {
    fs.writeFileSync(path.join(dir, 'before'), before ?? '');
    fs.writeFileSync(path.join(dir, 'after'), after ?? '');
    const out = String(git(dir, ['diff', '--no-index', '--no-color', '--no-ext-diff', 'before', 'after']).stdout);
    const from = out.indexOf('\n@@');
    return from === -1 ? '' : out.slice(from + 1);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// The entry for the version in package.json, worked out from the package as it is and,
// when there is an earlier release, from that release's git tag (`v<version>`).
export function buildEntry(pkgRoot = PKG_ROOT) {
  const current = version(pkgRoot);
  const earlier = releases(pkgRoot).filter((release) => compareVersions(release.version, current) < 0);
  const previous = earlier.at(-1) ?? null;
  const state = currentState(pkgRoot);
  const changed = {};
  if (previous) {
    const tag = `v${previous.version}`;
    if (git(pkgRoot, ['rev-parse', '--verify', '--quiet', `${tag}^{commit}`]).status !== 0) {
      throw new Error(`The change log for ${current} is written by comparing with ${previous.version}, and there is no git tag \`${tag}\` here. Fetch the tags (\`git fetch --tags\`), or tag that release, and run this again.`);
    }
    for (const key of [...new Set([...Object.keys(previous.state), ...Object.keys(state)])].sort()) {
      if (!(key in previous.state)) changed[key] = { added: true };
      else if (!(key in state)) changed[key] = { removed: true };
      else if (previous.state[key] !== state[key]) {
        const folder = folderOf(key);
        const before = taggedFiles(pkgRoot, tag, folder);
        const after = new Map(listFiles(path.join(pkgRoot, folder)).map((rel) => [rel, fs.readFileSync(path.join(pkgRoot, folder, rel))]));
        const files = [];
        for (const rel of [...new Set([...before.keys(), ...after.keys()])].sort()) {
          const [was, is] = [before.get(rel), after.get(rel)];
          if (was && is && was.equals(is)) continue;
          files.push({ path: rel, change: !was ? 'added' : !is ? 'removed' : 'changed', diff: diffOf(was, is) });
        }
        // The hashes differ, so the tag is not the release the earlier entry describes.
        if (!files.length) throw new Error(`${folder} differs from what ${CHANGES_DIR}/${previous.version}.json records, but not from the tag \`${tag}\`. That entry was not written from the tagged release: write it again from the tag before this one.`);
        changed[key] = { files };
      }
    }
  }
  return { version: current, previous: previous?.version ?? null, state, changed };
}

export const entryPath = (pkgRoot, v) => path.join(pkgRoot, CHANGES_DIR, `${v}.json`);
const serialize = (entry) => `${JSON.stringify(entry, null, 2)}\n`;

// Writes the entry for the current version. Returns { file, entry }.
export function writeEntry(pkgRoot = PKG_ROOT) {
  const entry = buildEntry(pkgRoot);
  const file = entryPath(pkgRoot, entry.version);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, serialize(entry));
  return { file, entry };
}

// What is wrong with the entry for the current version: nothing ([]), or the reasons.
// It needs no git: a skill or a script that was edited after the entry was written no
// longer has the hash the entry records.
export function checkEntry(pkgRoot = PKG_ROOT) {
  const current = version(pkgRoot);
  const rel = `${CHANGES_DIR}/${current}.json`;
  const how = 'Run `npm run changes` and commit the file.';
  if (!fs.existsSync(entryPath(pkgRoot, current))) return [`${rel} is missing: there is no change-log entry for version ${current}. ${how}`];
  const entry = JSON.parse(fs.readFileSync(entryPath(pkgRoot, current), 'utf8'));
  const problems = [];
  const earlier = releases(pkgRoot).filter((release) => compareVersions(release.version, current) < 0).at(-1)?.version ?? null;
  if (entry.version !== current) problems.push(`${rel} says it is for version ${entry.version}.`);
  if (entry.previous !== earlier) problems.push(`${rel} compares with ${entry.previous ?? 'nothing'}, and the release before ${current} is ${earlier ?? 'none'}.`);
  const state = currentState(pkgRoot);
  const stale = [...new Set([...Object.keys(state), ...Object.keys(entry.state ?? {})])].filter((key) => state[key] !== entry.state?.[key]).sort();
  if (stale.length) problems.push(`${rel} is out of date: ${stale.map(folderOf).join(', ')} changed after it was written.`);
  return problems.length ? [...problems, how] : [];
}

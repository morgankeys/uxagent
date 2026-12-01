// Setup's engine: compares what setup wants in a project (desired.mjs) with what is there
// and with the lock, and works out every change. `plan()` writes nothing; `apply()` writes
// exactly what a plan lists. `setup --check` is a plan that is reported and not applied.
//
// The rules a project relies on:
// - Nothing is written outside the project root.
// - A file uxagent did not write is never overwritten or deleted.
// - A seeded file is written once and never again.
// - A copied or generated file is replaced only while it is untouched (its content still
//   matches what the lock recorded). A changed one is left alone and reported, unless a
//   reset names it.
import fs from 'node:fs';
import path from 'node:path';
import { LOCK_REL } from '../config/defaults.mjs';
import { desired, markersFor } from './desired.mjs';
import { classify, readLock, serializeLock } from './lock.mjs';
import { VERSION, blobHash, isLearned } from './reference.mjs';
import { CHECKLIST, PROJECT_CHECKLIST, statusPlan } from './status.mjs';

const readBytes = (file) => (fs.existsSync(file) ? fs.readFileSync(file) : null);
const readText = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);

// ---------------------------------------------------------------------------------------
// Marked sections in files the project owns.

function setBlock(current, [start, end], content, createWith = '') {
  const block = `${start}\n${content}\n${end}`;
  if (current === null) return `${createWith}${block}\n`;
  const from = current.indexOf(start);
  const to = current.indexOf(end);
  if (from >= 0 && to > from) return current.slice(0, from) + block + current.slice(to + end.length);
  const gap = current.endsWith('\n\n') || current === '' ? '' : current.endsWith('\n') ? '\n' : '\n\n';
  return `${current}${gap}${block}\n`;
}

function removeBlock(current, [start, end]) {
  const from = current.indexOf(start);
  const to = current.indexOf(end);
  if (from < 0 || to < from) return current;
  return (current.slice(0, from).replace(/\n+$/, '\n') + current.slice(to + end.length).replace(/^\n+/, '\n')).replace(/^\n+$/, '');
}

// ---------------------------------------------------------------------------------------
// The plan.

// Every file setup wants whole, with where the lock records it and its content.
function wholeFiles(want) {
  const files = new Map();
  for (const [rel, source] of want.copies) files.set(rel, { section: 'copied', kind: 'copy', bytes: () => fs.readFileSync(source) });
  for (const [rel, { content, kind }] of want.generated) files.set(rel, { section: 'generated', kind, bytes: () => Buffer.from(content) });
  return files;
}

// Works out every change `npx uxagent setup` would make. Nothing is written.
// `reset: 'all'` also replaces files the project changed (`setup --reset`).
export function plan(config, { reset = null, today } = {}) {
  const { root } = config;
  const lock = readLock(root);
  const want = desired(config, lock);
  const abs = (rel) => path.join(root, rel);

  const writes = []; // { path, kind, action, bytes | source }
  const deletes = []; // paths
  const changed = []; // files the project changed; left alone: { path, kind, state, behind }
  const kept = [...want.kept]; // files left alone for another reason: { path, reason }
  const notes = [];
  const next = { uxagent: VERSION, copied: {}, generated: {}, blocks: [], seeded: [...lock.seeded] };

  const files = wholeFiles(want);
  for (const [rel, { section, kind, bytes: load }] of files) {
    const bytes = load();
    const ref = blobHash(bytes);
    const current = readBytes(abs(rel));
    const entry = lock[section][rel];
    const now = current && blobHash(current);
    if (current === null) {
      writes.push({ path: rel, kind, action: 'create', bytes });
      next[section][rel] = { ref };
    } else if (now === ref) {
      next[section][rel] = entry?.state ? { ref, state: entry.state } : { ref };
    } else if (!entry) {
      kept.push({ path: rel, reason: 'it was already here and uxagent did not write it' });
    } else {
      const state = classify(entry, now);
      if (state === 'stock') {
        writes.push({ path: rel, kind, action: 'update', bytes });
        next[section][rel] = { ref };
      } else if (reset === 'all') {
        writes.push({ path: rel, kind, action: 'restore', bytes, was: state });
        next[section][rel] = { ref };
      } else {
        // TODO(WP5): merging plugs in here. For an `edited` file whose reference copy has
        // changed (`behind`), merge three ways: base = the blob `entry.ref` (the reference
        // copy this file was written from), ours = `current`, theirs = `bytes`. On a clean
        // merge, write the result and record `{ ref }` with the new reference id. An
        // `adapted` file is never written: report what changed between the two references.
        changed.push({ path: rel, kind, state, behind: entry.ref !== ref });
        next[section][rel] = entry;
      }
    }
  }

  // Files the lock records that are no longer wanted (a skill opted out, a module or an
  // agent tool turned off, a file the package no longer ships).
  for (const section of ['copied', 'generated']) {
    for (const [rel, entry] of Object.entries(lock[section])) {
      if (files.has(rel) || isLearned(rel)) continue;
      const current = readBytes(abs(rel));
      if (current === null) continue;
      if (classify(entry, blobHash(current)) === 'stock') deletes.push(rel);
      else kept.push({ path: rel, reason: 'uxagent no longer installs it (its skill or module is off, or the package dropped it), but it was changed here, so it was not deleted' });
    }
  }

  for (const block of want.blocks) {
    const current = readText(abs(block.path));
    const content = setBlock(current, block.markers, block.content, block.createWith);
    if (content !== current) writes.push({ path: block.path, kind: 'block', action: current === null ? 'create' : 'update section in', bytes: content });
    next.blocks.push(block.path);
  }
  for (const rel of lock.blocks) {
    if (want.blocks.some((b) => b.path === rel)) continue;
    const current = readText(abs(rel));
    if (current === null) continue;
    const content = removeBlock(current, markersFor(rel));
    if (content !== current) writes.push({ path: rel, kind: 'block', action: 'remove section from', bytes: content });
  }

  // A seed is written only if it is absent and was never seeded before, so a file the
  // project deleted stays deleted and a seed added by a later version still arrives.
  for (const [rel, source] of want.seeds) {
    if (lock.seeded.includes(rel)) continue;
    next.seeded.push(rel);
    if (!fs.existsSync(abs(rel))) writes.push({ path: rel, kind: 'seed', action: 'seed', source });
  }

  // The status file gets a row per checklist item. It reads the checklist the project
  // will have once this plan is applied.
  const incoming = writes.find((w) => w.path === PROJECT_CHECKLIST);
  const checklist = incoming ? incoming.bytes.toString('utf8') : readText(abs(PROJECT_CHECKLIST)) ?? fs.readFileSync(CHECKLIST, 'utf8');
  const status = statusPlan(config, checklist, today);
  if (status.action) writes.push({ path: config.paths.setupStatus, kind: 'status', action: status.action, bytes: status.content, added: status.added });
  if (status.problem) notes.push(status.problem);

  const lockText = serializeLock(next);
  return {
    root,
    config,
    writes,
    deletes,
    changed,
    kept,
    notes,
    lockText,
    lockChanged: readText(abs(LOCK_REL)) !== lockText,
    previousVersion: lock.uxagent,
    skills: want.skills,
    scripts: want.scripts,
  };
}

// The files a reset or `--adapted` names: each target is a file or a folder, relative to
// the project root.
const matching = (paths, target) => paths.filter((rel) => rel === target || rel.startsWith(`${target}/`));
const scopedResult = (root, lock, extra) => {
  const lockText = serializeLock({ ...lock, uxagent: lock.uxagent ?? VERSION });
  return { root, deletes: [], changed: [], kept: [], notes: [], lockText, lockChanged: readText(path.join(root, LOCK_REL)) !== lockText, ...extra };
};

// `setup --reset <file>`: put the named files back as uxagent ships them. Only those files
// and their lock entries change.
export function planReset(config, targets) {
  const { root } = config;
  const lock = readLock(root);
  const want = desired(config, lock);
  const files = wholeFiles(want);
  const writes = [];
  const unchanged = [];
  const problems = [];
  const skipped = [];
  // A file uxagent did not write is never replaced. Named itself, that is an error; found
  // inside a folder that was named, it is passed over and reported.
  const refuse = (rel, target) => {
    if (rel !== target) skipped.push(rel);
    else problems.push(`\`${rel}\` was not written by uxagent, so it was left alone. To have uxagent's version, delete the file and run \`npx uxagent setup\`.`);
  };
  for (const target of targets) {
    const matched = matching([...files.keys()], target);
    // A project's own skill of the same name sits where a stub would go.
    const own = matching(want.kept.map((k) => k.path), target);
    for (const rel of own) refuse(rel, target);
    if (!matched.length && !own.length) {
      problems.push(isLearned(target)
        ? `\`${target}\` is learned context. It is the project's own, and setup never resets it.`
        : `\`${target}\` is not a file that setup copies or writes in this project. \`--reset\` takes a copied file, a stub, or a folder of them, relative to the project root, for example \`.uxagent/skills/uxagent-setup/SKILL.md\`.`);
      continue;
    }
    for (const rel of matched) {
      const { section, kind, bytes: load } = files.get(rel);
      const bytes = load();
      const ref = blobHash(bytes);
      const current = readBytes(path.join(root, rel));
      if (current && blobHash(current) === ref) {
        unchanged.push(rel);
        lock[section][rel] = { ref };
      } else if (current && !lock[section][rel]) {
        refuse(rel, target);
      } else {
        writes.push({ path: rel, kind, action: current ? 'restore' : 'create', bytes });
        lock[section][rel] = { ref };
      }
    }
  }
  return scopedResult(root, lock, { writes, unchanged, skipped, problems });
}

// `setup --adapted <file>`: record that the project has rewritten a copied file for its
// own stack. Setup never replaces an adapted file. The recorded reference id stays as it
// is, so a later run still knows which reference copy the file started from.
export function planAdapted(config, targets) {
  const { root } = config;
  const lock = readLock(root);
  const want = desired(config, lock);
  const marked = [];
  const problems = [];
  for (const target of targets) {
    const matched = matching([...want.copies.keys()], target);
    if (!matched.length) {
      problems.push(`\`${target}\` is not a file copied from the uxagent package. \`--adapted\` takes a copied file, or a folder of them, relative to the project root, for example \`.uxagent/scripts/design-tokens/units.mjs\`.`);
      continue;
    }
    for (const rel of matched) {
      if (!fs.existsSync(path.join(root, rel))) {
        problems.push(`\`${rel}\` is not in the project, so there is nothing to mark. Run \`npx uxagent setup\` to copy it in first.`);
        continue;
      }
      const ref = lock.copied[rel]?.ref ?? blobHash(fs.readFileSync(want.copies.get(rel)));
      lock.copied[rel] = { ref, state: 'adapted' };
      marked.push(rel);
    }
  }
  return scopedResult(root, lock, { writes: [], marked, problems });
}

function pruneEmpty(root, rel) {
  for (let dir = path.dirname(rel); dir !== '.' && dir !== '/'; dir = path.dirname(dir)) {
    const full = path.join(root, dir);
    if (!fs.existsSync(full) || fs.readdirSync(full).length) return;
    fs.rmdirSync(full);
  }
}

// Writes what a plan lists, and nothing else.
export function apply(result) {
  const root = path.resolve(result.root);
  const inside = (rel) => {
    const file = path.resolve(root, rel);
    if (!file.startsWith(root + path.sep)) throw new Error(`uxagent setup: refusing to touch ${rel}, which is outside the project.`);
    return file;
  };
  for (const w of result.writes) {
    const file = inside(w.path);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (w.source) fs.copyFileSync(w.source, file);
    else fs.writeFileSync(file, w.bytes);
  }
  for (const rel of result.deletes) {
    fs.rmSync(inside(rel));
    pruneEmpty(root, rel);
  }
  if (result.lockChanged) {
    fs.mkdirSync(path.dirname(path.join(root, LOCK_REL)), { recursive: true });
    fs.writeFileSync(path.join(root, LOCK_REL), result.lockText);
  }
}

// How many things a plan would change. Files left alone do not count.
export const pending = (result) => result.writes.length + result.deletes.length + (result.lockChanged ? 1 : 0);

// ---------------------------------------------------------------------------------------
// A short, plain account of a plan, for people and agents.

const LIST_MAX = 6;
// The folders a list of files is in, `depth` levels down. A file nearer the root than
// that (`ARCHITECTURE.md`) is named itself.
const folders = (list, depth) => [...new Set(list.map((w) => {
  const parts = w.path.split('/');
  return parts.length > depth ? `${parts.slice(0, depth).join('/')}/` : w.path;
}))].join(', ');

const GROUPS = [
  { test: (w) => w.kind === 'config', done: 'Created', would: 'Would create' },
  { test: (w) => w.kind === 'copy' && w.action === 'create', done: 'Copied', would: 'Would copy', many: (l) => `files into ${folders(l, 2)}` },
  { test: (w) => w.kind === 'copy' && w.action === 'update', done: 'Updated', would: 'Would update', many: (l) => `files in ${folders(l, 2)}` },
  { test: (w) => w.action === 'restore', done: 'Restored', would: 'Would restore', many: (l) => `files in ${folders(l, 2)}` },
  { test: (w) => w.kind === 'stub' && w.action === 'create', done: 'Created', would: 'Would create', many: (l) => `skill stubs in ${folders(l, 2)}` },
  { test: (w) => w.kind === 'stub', done: 'Updated', would: 'Would update', many: (l) => `skill stubs in ${folders(l, 2)}` },
  { test: (w) => w.kind === 'seed', done: 'Added', would: 'Would add', many: (l) => `starter files in ${folders(l, 1)}` },
];

// Everything else is listed file by file: rules, entry files, sections, the status file.
const VERBS = {
  create: ['Created', 'Would create'],
  update: ['Updated', 'Would update'],
  'update section in': ['Updated the uxagent section in', 'Would update the uxagent section in'],
  'remove section from': ['Removed the uxagent section from', 'Would remove the uxagent section from'],
};

export function describe(result, { applied }) {
  const lines = [];
  const rest = [...result.writes];
  const take = (test) => {
    const list = rest.filter(test);
    for (const w of list) rest.splice(rest.indexOf(w), 1);
    return list;
  };
  const sayAll = (list, { done, would, many }) => {
    const verb = applied ? done : would;
    if (many && list.length > LIST_MAX) lines.push(`  ${verb} ${list.length} ${many(list)}`);
    else for (const w of list) lines.push(`  ${verb} ${w.path}`);
  };
  const seeds = GROUPS.at(-1);
  for (const group of GROUPS.slice(0, -1)) sayAll(take(group.test), group);
  const later = take(seeds.test);
  for (const w of rest) {
    if (w.kind === 'status' && w.action !== 'create') {
      lines.push(`  ${applied ? 'Added' : 'Would add'} ${w.added.length} row${w.added.length === 1 ? '' : 's'} to ${w.path}: ${w.added.join(', ')}`);
    } else {
      lines.push(`  ${VERBS[w.action][applied ? 0 : 1]} ${w.path}`);
    }
  }
  sayAll(later, seeds);
  if (result.deletes.length > LIST_MAX) lines.push(`  ${applied ? 'Removed' : 'Would remove'} ${result.deletes.length} files in ${folders(result.deletes.map((p) => ({ path: p })), 2)}`);
  else for (const rel of result.deletes) lines.push(`  ${applied ? 'Removed' : 'Would remove'} ${rel}`);
  return lines;
}

// What a plan left alone, and what the user can do about it.
export function describeLeftAlone(result) {
  const lines = [];
  if (result.changed.length) {
    lines.push('Left alone, because they were changed in this project:');
    for (const c of result.changed) {
      const how = c.state === 'adapted' ? 'marked as adapted' : 'edited';
      lines.push(`  ${c.path}  (${how}${c.behind ? '; uxagent\'s version has changed since' : ''})`);
    }
    lines.push('  To take uxagent\'s version of a file: `npx uxagent setup --reset <file>`. To keep yours, do nothing.');
  }
  if (result.kept.length) {
    lines.push('Left alone:');
    for (const k of result.kept) lines.push(`  ${k.path}: ${k.reason}.`);
  }
  return lines;
}

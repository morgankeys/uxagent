// Setup's engine: compares what setup wants in a project (desired.mjs) with what is there
// and with the lock, and works out every change. `plan()` writes nothing; `apply()` writes
// exactly what a plan lists. `setup --check` is a plan that is reported and not applied.
//
// The rules a project relies on:
// - Nothing is written outside the project root.
// - A file uxagent did not write is never overwritten or deleted.
// - A seeded file is written once and never again.
// - A generated file is replaced only while it is untouched (its content still matches
//   what the lock recorded). A changed one is left alone and reported.
// - A copied file is replaced while it is untouched. One the project edited gets uxagent's
//   changes merged into it (merge.mjs), and only when git can give the file back as it
//   was. One the project rewrote is never written: the plan says what changed in uxagent's
//   version instead. Every file that is merged or left alone is named in the plan.
// - A reset replaces a changed file, and only the files it names or lists first.
import fs from 'node:fs';
import path from 'node:path';
import { LOCK_REL } from '../config/defaults.mjs';
import { ConfigError } from '../config/load.mjs';
import { desired, markersFor } from './desired.mjs';
import { committedAsIs, uncommittedPaths } from './git.mjs';
import { classify, readLock, serializeLock } from './lock.mjs';
import { BASE_DIR, baseFinder, basePlan, hasMarkers, isBase, isBinary, matches, remaining, threeWay, upstreamChange, withEndingsOf } from './merge.mjs';
import { VERSION, blobHash, isLearned, posix } from './reference.mjs';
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
  for (const [rel, source] of want.copies) files.set(rel, { section: 'copied', kind: 'copy', source, bytes: () => fs.readFileSync(source) });
  for (const [rel, { content, kind }] of want.generated) files.set(rel, { section: 'generated', kind, bytes: () => Buffer.from(content) });
  return files;
}

// Works out every change `npx uxagent setup` would make. Nothing is written.
// `reset: 'all'` also replaces files the project changed (`setup --reset`).
// `modified` is the answer to "what about the copied files that were changed here?", for
// the ones nothing has been decided about yet (see `reconcile`):
//   'merge'      merge uxagent's changes into each, where a merge is possible; keep the rest
//   'keep'       leave each as it is
//   'overwrite'  replace each with uxagent's version
//   null         not answered: each is left as it is and marked `undecided`
export function plan(config, { reset = null, today, modified = null } = {}) {
  const { root } = config;
  const lock = readLock(root);
  const want = desired(config, lock);
  const abs = (rel) => path.join(root, rel);

  const writes = []; // { path, kind, action, bytes | source }
  const deletes = []; // paths
  const changed = []; // files the project changed, and that this plan does not write (see held)
  const kept = [...want.kept]; // files left alone for another reason: { path, reason }
  const notes = [];
  const next = { uxagent: VERSION, copied: {}, generated: {}, blocks: [], seeded: [...lock.seeded] };
  const bases = baseFinder(root);
  const needed = new Map(); // the bases `.uxagent/base/` has to hold after this plan: id -> content

  // A copied file the project changed, which this plan does not write.
  //   state    'edited' or 'adapted' (see classify in lock.mjs)
  //   why      how setup knows it is adapted, or why an edited file was not merged:
  //            'no-git' (nothing could undo a merge) or 'markers' (an earlier merge is
  //            not resolved yet)
  //   behind   uxagent's version has changed since the reference copy it started from
  //   upstream what changed in uxagent's version, when it can be shown
  const held = (rel, source, entry, current, theirs, base, verdict, facts) => {
    const behind = !matches(theirs, entry.ref);
    const item = { path: rel, kind: 'copy', state: verdict.state, behind };
    if (verdict.why) item.why = verdict.why;
    if (verdict.why === 'rewritten') item.remaining = facts.remaining;
    if (verdict.why === 'conflicts') item.conflicts = facts.conflicts;
    if (verdict.why === 'no-base' && bases.shallow()) item.shallow = true;
    if (facts.text && hasMarkers(current)) item.markers = true;
    const own = !matches(current, entry.ref); // Untouched, a file is its own base.
    if (base && own) needed.set(entry.ref, base);
    if (behind) {
      item.theirs = posix(path.relative(root, source));
      item.from = base && own ? `${BASE_DIR}/${entry.ref}` : base ? rel : null;
      if (base && facts.text) item.upstream = upstreamChange(base, theirs);
    }
    changed.push(item);
    next.copied[rel] = entry;
    return item;
  };

  // A copied file the project changed. What happens to it is the project's decision, made
  // once per version of uxagent's file: merge uxagent's changes in, keep it as it is, or
  // overwrite it. The lock records the decision as `settled`, the id of the uxagent
  // version it was made against, so the question comes back only when that version
  // changes. A file declared adapted is always settled: it is never written. A file with
  // conflict markers is an unfinished merge, not a new decision.
  const reconcile = (rel, source, entry, current, theirs, ref) => {
    const behind = entry.ref !== ref;
    const base = bases.find(entry.ref, [theirs, current]);
    const text = ![current, theirs, base].some((bytes) => bytes && isBinary(bytes));
    const facts = { base: Boolean(base), text };
    if (base && text) facts.remaining = remaining(base, current);
    let verdict = classify(entry, blobHash(current), facts);
    const markers = text && hasMarkers(current);

    // Whether uxagent's changes can be merged in, and if not, why. A merge needs an
    // edited file, a change to merge, and git, so that the merge can be undone.
    let merged = null;
    if (verdict.state === 'edited' && behind) {
      if (markers) verdict = { ...verdict, why: 'markers' };
      else if (!bases.inRepo()) verdict = { ...verdict, why: 'no-git' };
      else {
        merged = threeWay(current, base, theirs);
        facts.conflicts = merged ? merged.conflicts : null;
        verdict = classify(entry, blobHash(current), facts);
        if (verdict.state !== 'edited') merged = null;
      }
    }

    const settled = entry.state === 'adapted' || entry.settled === ref;
    const open = !settled && !markers;
    if (open && modified === 'overwrite') {
      writes.push({ path: rel, kind: 'copy', action: 'restore', bytes: theirs, was: verdict.state, asked: true });
      next.copied[rel] = { ref };
      return;
    }
    if (open && modified === 'merge' && merged) {
      // When the file already holds everything uxagent changed, there is nothing to write:
      // it only counts as based on the new version from now on.
      if (!merged.bytes.equals(current)) writes.push({ path: rel, kind: 'copy', action: 'merge', bytes: merged.bytes, conflicts: merged.conflicts });
      next.copied[rel] = { ref, settled: ref };
      if (!matches(merged.bytes, ref)) needed.set(ref, theirs);
      return;
    }
    const item = held(rel, source, entry, current, theirs, base, verdict, facts);
    if (merged) {
      item.mergeable = true;
      item.wouldConflict = merged.conflicts;
    }
    // A merge that was asked for and could not be done for a reason that can change (no
    // git here, or the version the file started from not found) leaves the file open, so
    // the next run tries again.
    const retry = modified === 'merge' && !merged && ['no-git', 'no-base'].includes(verdict.why);
    if (open && modified && !retry) {
      // Kept: by choice, or because a merge was asked for and there is nothing to merge
      // (uxagent's version did not change) or the file is too far from it to merge.
      next.copied[rel] = { ...entry, settled: ref };
      item.kept = true;
    } else if (open) {
      item.undecided = true;
    }
  };

  const files = wholeFiles(want);
  for (const [rel, { section, kind, source, bytes: load }] of files) {
    const bytes = load();
    const ref = blobHash(bytes);
    const current = readBytes(abs(rel));
    const entry = lock[section][rel];
    if (current === null) {
      // A file the lock records and that is gone was deleted here: it is put back.
      writes.push({ path: rel, kind, action: 'create', bytes, ...(entry ? { missing: true } : {}) });
      next[section][rel] = { ref };
    } else if (matches(current, ref)) {
      next[section][rel] = entry?.state ? { ref, state: entry.state } : { ref };
    } else if (!entry) {
      kept.push({ path: rel, reason: 'it was already here and uxagent did not write it' });
    } else {
      const { state } = classify(entry, matches(current, entry.ref) ? entry.ref : blobHash(current));
      if (state === 'stock') {
        writes.push({ path: rel, kind, action: 'update', bytes: withEndingsOf(current, bytes) });
        next[section][rel] = { ref };
      } else if (reset === 'all') {
        writes.push({ path: rel, kind, action: 'restore', bytes, was: state });
        next[section][rel] = { ref };
      } else if (section === 'copied') {
        reconcile(rel, source, entry, current, bytes, ref);
      } else {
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
      if (classify(entry, matches(current, entry.ref) ? entry.ref : blobHash(current)).state === 'stock') deletes.push(rel);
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

  const store = basePlan(root, needed);
  writes.push(...store.writes);
  deletes.push(...store.deletes);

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

// The files a reset, `--adapted`, or `--merged` names: each target is a file or a folder,
// relative to the project root.
const matching = (paths, target) => paths.filter((rel) => rel === target || rel.startsWith(`${target}/`));
const scopedResult = (root, lock, extra) => {
  const lockText = serializeLock({ ...lock, uxagent: lock.uxagent ?? VERSION });
  return { root, deletes: [], changed: [], kept: [], notes: [], lockText, lockChanged: readText(path.join(root, LOCK_REL)) !== lockText, ...extra };
};

// `.uxagent/base/` after a scoped change: a base no changed file needs any more goes, and
// the bases in `fresh` (id -> content) are added. `writes` are the files about to change.
function storeAfter(root, lock, writes, fresh = new Map()) {
  const after = new Map(writes.map((w) => [w.path, Buffer.from(w.bytes)]));
  const needed = new Map();
  for (const [rel, { ref }] of Object.entries(lock.copied)) {
    const content = after.get(rel) ?? readBytes(path.join(root, rel));
    if (content && !matches(content, ref)) needed.set(ref, fresh.get(ref) ?? null);
  }
  const store = basePlan(root, needed);
  return { writes: store.writes.filter((w) => w.bytes), deletes: store.deletes };
}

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
      if (current && matches(current, ref)) {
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
  const store = storeAfter(root, lock, writes);
  return scopedResult(root, lock, { writes: [...writes, ...store.writes], deletes: store.deletes, unchanged, skipped, problems });
}

// `setup --adapted <file>`: record that the project has rewritten a copied file for its
// own stack. Setup never replaces an adapted file. The recorded reference id stays as it
// is, so a later run still knows which reference copy the file started from, and that
// copy is saved while it can still be had.
export function planAdapted(config, targets) {
  const { root } = config;
  const lock = readLock(root);
  const want = desired(config, lock);
  const marked = [];
  const problems = [];
  const bases = baseFinder(root);
  const fresh = new Map();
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
      const theirs = fs.readFileSync(want.copies.get(rel));
      const ref = lock.copied[rel]?.ref ?? blobHash(theirs);
      lock.copied[rel] = { ref, state: 'adapted' };
      marked.push(rel);
      const base = bases.find(ref, [theirs]);
      if (base) fresh.set(ref, base);
    }
  }
  const store = storeAfter(root, lock, [], fresh);
  return scopedResult(root, lock, { writes: store.writes, deletes: store.deletes, marked, problems });
}

// `setup --merged <file>`: record that the project brought uxagent's current version of a
// copied file into its own by hand. The file is not read for proof and not written. From
// then on it counts as based on the reference copy the package ships now, so setup stops
// showing that change, and merges or shows only what changes after it.
export function planMerged(config, targets) {
  const { root } = config;
  const lock = readLock(root);
  const want = desired(config, lock);
  const recorded = [];
  const unchanged = [];
  const problems = [];
  const fresh = new Map();
  for (const target of targets) {
    const matched = matching([...want.copies.keys()], target);
    if (!matched.length) {
      problems.push(`\`${target}\` is not a file copied from the uxagent package. \`--merged\` takes a copied file, or a folder of them, relative to the project root, for example \`.uxagent/scripts/design-tokens/units.mjs\`.`);
      continue;
    }
    for (const rel of matched) {
      const current = readBytes(path.join(root, rel));
      const entry = lock.copied[rel];
      const theirs = fs.readFileSync(want.copies.get(rel));
      const ref = blobHash(theirs);
      if (!current) {
        problems.push(`\`${rel}\` is not in the project. Run \`npx uxagent setup\` to copy it in.`);
      } else if (!entry) {
        problems.push(`\`${rel}\` was not written by uxagent, so setup does not keep track of it.`);
      } else if (hasMarkers(current)) {
        problems.push(`\`${rel}\` still has conflict markers in it. Settle each marked place and delete the marker lines first.`);
      } else if (entry.ref === ref || matches(current, entry.ref)) {
        // Already based on the current version, or untouched: the next run updates it.
        unchanged.push(rel);
      } else {
        lock.copied[rel] = entry.state ? { ref, state: entry.state } : { ref, settled: ref };
        if (!matches(current, ref)) fresh.set(ref, theirs);
        recorded.push(rel);
      }
    }
  }
  const store = storeAfter(root, lock, [], fresh);
  return scopedResult(root, lock, { writes: store.writes, deletes: store.deletes, recorded, unchanged, problems });
}

// The files a plan would change in place that hold changes git has not committed, and
// that stop an update: [{ path, action, git: 'modified' | 'new' }]. See `run()` in
// index.mjs for the rule. Outside a git repository a plan merges nothing, and nothing
// stops it; if git cannot answer where a merge is planned, the merge is what stops.
export function uncommitted(result) {
  const targets = new Map();
  for (const w of result.writes) {
    if (w.action === 'create' || ['base', 'seed', 'config'].includes(w.kind)) continue;
    // Overwriting a file the project changed, like merging into it, discards what only
    // the last commit can bring back.
    targets.set(w.path, w.asked ? 'overwrite' : w.action);
  }
  for (const rel of result.deletes) if (!isBase(rel)) targets.set(rel, 'delete');
  if (!targets.size) return [];
  const found = uncommittedPaths(result.root, [...targets.keys()]);
  const inPlace = (action) => action === 'merge' || action === 'overwrite';
  if (!found) return [...targets].filter(([, action]) => action === 'merge').map(([rel, action]) => ({ path: rel, action, git: 'unknown' }));
  // A merge puts uxagent's changes into a person's own: git must hold the file exactly as
  // it is, or the merge could not be undone. Any other write replaces only what setup
  // wrote before, so it waits for a commit only when the run is an upgrade, where the
  // point is a diff that shows the upgrade and nothing else.
  const upgrade = Boolean(result.previousVersion) && result.previousVersion !== VERSION;
  const merges = [...targets].filter(([rel, action]) => inPlace(action) && !found.has(rel)).map(([rel]) => rel);
  const exact = committedAsIs(result.root, merges);
  return [...targets]
    .map(([rel, action]) => ({ path: rel, action, git: found.get(rel) ?? (inPlace(action) && !exact.has(rel) ? 'modified' : undefined) }))
    .filter(({ action, git }) => (inPlace(action) ? Boolean(git) : upgrade && git === 'modified'));
}

// The copied files that hold conflict markers once a plan is applied.
export const conflicted = (result) => [
  ...result.writes.filter((w) => w.action === 'merge' && w.conflicts).map((w) => w.path),
  ...result.changed.filter((c) => c.markers).map((c) => c.path),
];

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
  // A link in the project can lead out of it: a file, or a folder on the way to one. Setup
  // writes only inside the project, so it looks at every place first and stops before the
  // first write if one of them is somewhere else.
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
  const outside = [...result.writes.map((w) => w.path), ...result.deletes].filter((rel) => !lands(inside(rel)));
  if (outside.length) {
    throw new ConfigError(
      `setup stopped before changing anything, because ${outside.length === 1 ? 'this path is, or goes through, a link' : 'these paths are, or go through, links'} ` +
      `that lead outside the project:\n${outside.map((rel) => `  ${rel}`).join('\n')}\n` +
      'Setup writes only inside the project. Replace the link with a real file or folder, then run `npx uxagent setup` again.',
    );
  }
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
const DIFF_MAX = 40; // Lines of one file's change that a report shows before it points at the rest.
const folders = (list, depth) => [...new Set(list.map((w) => `${w.path.split('/').slice(0, depth).join('/')}/`))].join(', ');
const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const GROUPS = [
  { test: (w) => w.kind === 'config', done: 'Created', would: 'Would create' },
  { test: (w) => w.kind === 'copy' && w.action === 'create' && w.missing, done: 'Put back', would: 'Would put back', tail: ', which was missing', many: (l) => `files that were missing from ${folders(l, 2)}` },
  { test: (w) => w.kind === 'copy' && w.action === 'create', done: 'Copied', would: 'Would copy', many: (l) => `files into ${folders(l, 2)}` },
  { test: (w) => w.kind === 'copy' && w.action === 'update', done: 'Updated', would: 'Would update', many: (l) => `files in ${folders(l, 2)}` },
  { test: (w) => w.action === 'restore', done: 'Restored', would: 'Would restore', many: (l) => `files in ${folders(l, 2)}` },
  { test: (w) => w.kind === 'stub' && w.action === 'create', done: 'Created', would: 'Would create', many: (l) => `skill stubs in ${folders(l, 2)}` },
  { test: (w) => w.kind === 'stub', done: 'Updated', would: 'Would update', many: (l) => `skill stubs in ${folders(l, 2)}` },
  { test: (w) => w.kind === 'seed', done: 'Added', would: 'Would add', many: (l) => `starter files in ${[...new Set(l.map((w) => (w.path.includes('/') ? `${w.path.split('/')[0]}/` : w.path)))].join(', ')}` },
];

// Everything else is listed file by file: rules, entry files, sections, the status file.
const VERBS = {
  create: ['Created', 'Would create'],
  update: ['Updated', 'Would update'],
  'update section in': ['Updated the uxagent section in', 'Would update the uxagent section in'],
  'remove section from': ['Removed the uxagent section from', 'Would remove the uxagent section from'],
};

// What a plan writes and removes, apart from merges (see describeMerges).
export function describe(result, { applied }) {
  const lines = [];
  const rest = result.writes.filter((w) => w.action !== 'merge' && w.kind !== 'base');
  const take = (test) => {
    const list = rest.filter(test);
    for (const w of list) rest.splice(rest.indexOf(w), 1);
    return list;
  };
  const sayAll = (list, { done, would, many, tail = '' }) => {
    const verb = applied ? done : would;
    if (many && list.length > LIST_MAX) lines.push(`  ${verb} ${list.length} ${many(list)}`);
    else for (const w of list) lines.push(`  ${verb} ${w.path}${tail}`);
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
  const gone = result.deletes.filter((rel) => !isBase(rel));
  if (gone.length > LIST_MAX) lines.push(`  ${applied ? 'Removed' : 'Would remove'} ${gone.length} files in ${folders(gone.map((p) => ({ path: p })), 2)}`);
  else for (const rel of gone) lines.push(`  ${applied ? 'Removed' : 'Would remove'} ${rel}`);
  // The bases: bookkeeping, said in one line each way.
  const saved = result.writes.filter((w) => w.kind === 'base').length;
  const dropped = result.deletes.length - gone.length;
  if (saved) lines.push(`  ${applied ? 'Saved' : 'Would save'} the uxagent version that ${count(saved, 'changed file')} started from, in ${BASE_DIR}/ (setup merges later updates against it)`);
  if (dropped) lines.push(`  ${applied ? 'Removed' : 'Would remove'} ${count(dropped, 'saved version')} from ${BASE_DIR}/ that ${dropped === 1 ? 'is' : 'are'} no longer needed`);
  return lines;
}

const MARKER_HELP = [
  '  In each place, your lines come after `<<<<<<< your version` and uxagent\'s after `=======`, down to `>>>>>>> uxagent <version>`.',
  '  Edit each place into what the file should say, delete those three marker lines, and save.',
  '  Until then, a script with markers in it does not run, and a skill with markers in it misleads whoever reads it.',
];

// The files a plan merges uxagent's changes into, and the ones that hold conflict markers.
export function describeMerges(result, { applied }) {
  const lines = [];
  const merges = result.writes.filter((w) => w.action === 'merge');
  const clean = merges.filter((w) => !w.conflicts);
  const clashed = merges.filter((w) => w.conflicts);
  const earlier = result.changed.filter((c) => c.markers);
  if (clean.length) {
    const what = `uxagent's changes into ${clean.length === 1 ? 'a file' : `${clean.length} files`} that ${clean.length === 1 ? 'was' : 'were'} edited in this project`;
    lines.push(applied ? `Merged ${what}. The edits are still there:` : `Would merge ${what}, keeping the edits:`);
    for (const w of clean) lines.push(`  ${w.path}`);
    if (applied) lines.push('  Look at each one before you commit it: `git diff <file>` shows what the update changed around your edits.');
  }
  if (clashed.length) {
    lines.push(applied
      ? 'Merged, with conflicts for you to settle. You and uxagent changed the same lines:'
      : 'Would merge, with conflicts for you to settle. You and uxagent changed the same lines:');
    for (const w of clashed) lines.push(`  ${w.path}  (${count(w.conflicts, 'place')})`);
    if (applied) lines.push(...MARKER_HELP);
    else lines.push('  The run marks each place in the file. Nothing is lost: both versions of those lines are kept between the markers.');
  }
  if (earlier.length) {
    lines.push('Still to settle from an earlier update. These files have conflict markers in them:');
    for (const c of earlier) lines.push(`  ${c.path}`);
    lines.push(...MARKER_HELP);
  }
  return lines;
}

// How a changed file is described, and why an edited one was not merged.
const how = (c) => (c.why === 'declared' || (c.state === 'adapted' && !c.why) ? 'marked as adapted'
  : c.why === 'rewritten' ? `rewritten here: ${Math.round(c.remaining * 100)}% of uxagent's version is left`
    : 'edited');
const NOT_MERGED = {
  conflicts: (c) => `your changes and uxagent's overlap in ${c.conflicts} places. That is too many to mark in the file, so it is treated as rewritten here.`,
  'no-base': (c) => `the uxagent version this file started from could not be found (it is not in ${BASE_DIR}/ or in this repository's git history${c.shallow ? ', which is a shallow clone: `git fetch --unshallow` may bring it back' : ''}), so there is nothing to merge against.`,
  'not-text': () => 'it is not a text file.',
  unmergeable: () => 'git could not merge it.',
  'no-git': () => 'this folder is not a git repository, so a merge could not be undone. Run `git init`, commit your files, and run `npx uxagent setup` again.',
  markers: () => 'it still has conflict markers from an earlier update. Settle those first.',
};

// What a plan left alone, what changed in uxagent's version of those files, and what the
// user can do about it.
// `hints: false` gives the list alone, for the question `setup` asks about it.
export function describeLeftAlone(result, { applied = true, hints = true } = {}) {
  const lines = [];
  // Every copied or generated file that differs from uxagent's: the ones this plan leaves
  // as they are, and the ones it merges into (which keep the project's edits).
  const merged = result.writes.filter((w) => w.action === 'merge');
  const modified = result.changed.length + merged.length;
  if (modified) {
    lines.push(`Modified vs source: ${count(modified, 'file')}`);
    for (const c of result.changed) {
      const update = !c.behind ? '' : c.undecided && c.mergeable
        ? `; uxagent's version has changed since, and a merge ${c.wouldConflict ? `would leave ${count(c.wouldConflict, 'place')} for you to settle` : 'would be clean'}`
        : '; uxagent\'s version has changed since';
      lines.push(`  ${c.path}  (${how(c)}${update}${c.undecided ? '; undecided' : ''})`);
      if (c.behind && NOT_MERGED[c.why]) lines.push(`      Not merged: ${NOT_MERGED[c.why](c)}`);
    }
    for (const w of merged) lines.push(`  ${w.path}  (edited; uxagent's changes ${applied ? 'merged' : 'would be merged'} in)`);
    if (!hints) return lines;
    const undecided = result.changed.filter((c) => c.undecided).length;
    if (undecided && !applied) {
      lines.push(`  ${undecided === 1 ? 'One is' : `${undecided} are`} undecided. \`npx uxagent setup\` asks what to do with ${undecided === 1 ? 'it' : 'them'}: merge uxagent's changes in, keep yours, or overwrite. Without a terminal: \`--modified <merge|keep|overwrite>\`.`);
    }
    if (result.changed.length) lines.push('  To take uxagent\'s version of a file: `npx uxagent setup --reset <file>`. To keep yours, do nothing.');
  }
  const behind = result.changed.filter((c) => c.behind && c.kind === 'copy');
  if (behind.length) {
    lines.push(`What changed in uxagent's version of ${behind.length === 1 ? 'that file' : 'those files'}, since the version ${behind.length === 1 ? 'it' : 'each'} started from:`);
    for (const c of behind) {
      const whole = (from) => `\`git diff --no-index ${from} ${c.theirs}\``;
      const saved = c.from && (applied || fs.existsSync(path.join(result.root, c.from)));
      if (c.upstream) {
        lines.push(`  ${c.path}  (${count(c.upstream.added, 'line')} added, ${c.upstream.removed} removed)`);
        for (const line of c.upstream.lines.slice(0, DIFF_MAX)) lines.push(`    ${line}`);
        const more = c.upstream.lines.length - DIFF_MAX;
        if (more > 0) lines.push(`    ... ${count(more, 'more line')}.${saved ? ` All of it: ${whole(c.from)}` : ''}`);
        else if (saved) lines.push(`    To see it again: ${whole(c.from)}`);
      } else {
        const reason = !c.from ? 'the version this file started from could not be found' : c.why === 'not-text' ? 'it is not a text file' : 'git is not installed';
        lines.push(`  ${c.path}`);
        lines.push(`    Cannot be shown: ${reason}. To compare your file with uxagent's version: ${whole(c.path)}`);
      }
    }
    lines.push('  Bring what you want from these changes into each file by hand. Then record it, so setup stops showing them:');
    lines.push('    npx uxagent setup --merged <file>');
  }
  if (result.kept.length) {
    lines.push('Left alone:');
    for (const k of result.kept) lines.push(`  ${k.path}: ${k.reason}.`);
  }
  return lines;
}

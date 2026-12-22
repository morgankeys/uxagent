// Setup's engine: compares what setup wants in a project (desired.mjs) with what is there
// and with the lock, and works out every change. `plan()` writes nothing; `apply()` writes
// exactly what a plan lists. `setup --check` is a plan that is reported and not applied.
//
// The rules a project relies on:
// - Nothing is written outside the project root.
// - A file uxagent did not write is never overwritten or deleted.
// - Nothing in `.uxagent/customizations/` is ever written, reset, or removed.
// - A seeded file is written once and never again.
// - `.uxagent/.library/` is uxagent's: a file there is replaced whenever uxagent's version
//   changes. One that was edited in the project is not overwritten: the plan lists it
//   under `edited`, and setup stops on it until the project keeps the edit (by customizing
//   the skill) or drops it (a reset).
// - A generated file outside the library (a stub, a rule, an entry file) is replaced only
//   while it is untouched. A changed one is left alone and reported.
// - A reset replaces a changed file, and only the files it names or lists first.
import fs from 'node:fs';
import path from 'node:path';
import { LOCK_REL } from '../config/defaults.mjs';
import { ConfigError } from '../config/load.mjs';
import { desired, markersFor } from './desired.mjs';
import { readLock, serializeLock } from './lock.mjs';
import { LIBRARY, VERSION, blobHash, customSkill, isCustom, lf, matches, outsideMessage, outsideProject, realPath, sameFile, textWithEndingsOf, withEndingsOf } from './reference.mjs';
import { checklistText, statusPlan } from './status.mjs';

const readBytes = (file) => (fs.existsSync(file) ? fs.readFileSync(file) : null);
const readText = (file) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null);

// ---------------------------------------------------------------------------------------
// Marked sections in files the project owns.

// What is wrong with the markers in a file, or null when they come in pairs (or there are
// none). Setup rewrites what is between a start line and the end line after it. A marker
// that lost its partner would make it take the project's text for its own section, or
// write a second section, so setup stops on one (`unpaired` in the plan).
function markerProblem(text, [start, end]) {
  let open = false;
  for (let at = 0; ;) {
    const s = text.indexOf(start, at);
    const e = text.indexOf(end, at);
    if (s < 0 && e < 0) return open ? `a \`${start}\` line with no \`${end}\` line after it` : null;
    const isStart = s >= 0 && (e < 0 || s < e);
    if (isStart && open) return `two \`${start}\` lines with no \`${end}\` line between them`;
    if (!isStart && !open) return `a \`${end}\` line with no \`${start}\` line before it`;
    open = isStart;
    at = isStart ? s + start.length : e + end.length;
  }
}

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

// The lock as this plan leaves it, and whether that is a change. Like a marked section, it
// is compared without its line endings and written with the ones the file has.
function lockWrite(root, text) {
  const current = readText(path.join(root, LOCK_REL));
  if (current === null) return { lockText: text, lockChanged: true };
  return { lockText: textWithEndingsOf(current, text), lockChanged: lf(current) !== text };
}

// Every file setup wants whole, with where the lock records it and its content.
function wholeFiles(want) {
  const files = new Map();
  for (const [rel, { source, content, kind = 'copy' }] of want.library) {
    files.set(rel, { section: 'library', kind, bytes: () => (source ? fs.readFileSync(source) : Buffer.from(content)) });
  }
  for (const [rel, { content, kind }] of want.generated) files.set(rel, { section: 'generated', kind, bytes: () => Buffer.from(content) });
  return files;
}

// What a library file is part of: { skill } for a file of a skill, {} for a doc.
export function libraryPart(rel) {
  const [folder, name] = rel.slice(LIBRARY.length + 1).split('/');
  return folder === 'skills' ? { skill: name } : {};
}

// Works out every change `npx uxagent setup` would make. Nothing is written.
// `reset` says which files the project changed are replaced all the same: 'all' (`setup
// --reset`), or a function of the project path.
// `starter` is the starter design system this run applies (starters.mjs), or null, and
// `stack` the stack chosen for it.
export function plan(config, { reset = null, today, starter = null, stack = null } = {}) {
  const { root } = config;
  const lock = readLock(root);
  const want = desired(config, lock, { starter, stack });
  const abs = (rel) => path.join(root, rel);
  const forced = reset === 'all' ? () => true : reset ?? (() => false);

  const writes = []; // { path, kind, action, bytes | source }
  const deletes = []; // paths
  const edited = []; // library files that were edited here: setup stops on these
  const changed = []; // generated files the project changed, which this plan does not write
  const unpaired = []; // files whose uxagent markers are not a pair: setup stops on these too
  const kept = [...want.kept]; // files left alone for another reason: { path, reason }
  const notes = [];
  const next = { uxagent: VERSION, library: {}, generated: {}, blocks: [], seeded: [...lock.seeded] };

  const files = wholeFiles(want);
  for (const [rel, { section, kind, bytes: load }] of files) {
    const bytes = load();
    const ref = blobHash(bytes);
    const current = readBytes(abs(rel));
    const entry = lock[section][rel];
    if (current === null) {
      // A file the lock records and that is gone was deleted here: it is put back.
      writes.push({ path: rel, kind, action: 'create', bytes, ...(entry ? { missing: true } : {}) });
      next[section][rel] = { ref };
    } else if (matches(current, ref)) {
      next[section][rel] = { ref };
    } else if (!entry) {
      kept.push({ path: rel, reason: 'it was already here and uxagent did not write it' });
    } else if (matches(current, entry.ref)) {
      writes.push({ path: rel, kind, action: 'update', bytes: withEndingsOf(current, bytes) });
      next[section][rel] = { ref };
    } else if (forced(rel)) {
      writes.push({ path: rel, kind, action: 'restore', bytes });
      next[section][rel] = { ref };
    } else {
      if (section === 'library') edited.push({ path: rel, ...libraryPart(rel) });
      else changed.push({ path: rel, kind, behind: entry.ref !== ref });
      next[section][rel] = entry;
    }
  }

  // Files the lock records that are no longer wanted (a skill opted out, a module or an
  // agent tool turned off, a file the package no longer ships).
  // Two paths can be one file (a skills folder that is a link to another one). A file that
  // is still wanted under its other name is not removed under this one.
  let wantedReal = null;
  const stillWanted = (rel) => {
    wantedReal ??= new Set([...files.keys()].map((wanted) => realPath(abs(wanted))));
    return wantedReal.has(realPath(abs(rel)));
  };
  for (const section of ['library', 'generated', 'retired']) {
    for (const [rel, entry] of Object.entries(lock[section])) {
      if (files.has(rel) || isCustom(rel)) continue;
      const current = readBytes(abs(rel));
      if (current === null) continue;
      if (stillWanted(rel)) continue;
      if (matches(current, entry.ref)) deletes.push(rel);
      else kept.push({ path: rel, reason: 'uxagent no longer installs it (its skill or module is off, or the package dropped it), but it was changed here, so it was not deleted' });
    }
  }

  // A section is compared without its line endings, and written with the file's own, so a
  // checkout with CRLF is neither out of date for ever nor left with two kinds of ending.
  for (const block of want.blocks) {
    const current = readText(abs(block.path));
    const problem = current === null ? null : markerProblem(current, block.markers);
    if (problem) {
      unpaired.push({ path: block.path, problem });
      if (lock.blocks.includes(block.path)) next.blocks.push(block.path);
      continue;
    }
    const content = setBlock(current === null ? null : lf(current), block.markers, block.content, block.createWith);
    if (current === null) writes.push({ path: block.path, kind: 'block', action: 'create', bytes: content });
    else if (content !== lf(current)) writes.push({ path: block.path, kind: 'block', action: 'update section in', bytes: textWithEndingsOf(current, content) });
    next.blocks.push(block.path);
  }
  for (const rel of lock.blocks) {
    // A path that is a link to a file whose section is wanted has that section, not one
    // of its own to take out.
    if (want.blocks.some((b) => b.path === rel || sameFile(abs(b.path), abs(rel)))) continue;
    const current = readText(abs(rel));
    if (current === null) continue;
    const problem = markerProblem(current, markersFor(rel));
    if (problem) {
      unpaired.push({ path: rel, problem });
      next.blocks.push(rel);
      continue;
    }
    const content = removeBlock(lf(current), markersFor(rel));
    if (content !== lf(current)) writes.push({ path: rel, kind: 'block', action: 'remove section from', bytes: textWithEndingsOf(current, content) });
  }

  // A seed is written only if it is absent and was never seeded before, so a file the
  // project deleted stays deleted and a seed added by a later version still arrives.
  // A starter's file is written on the run that applies the starter, unless something is
  // already there: then it is left alone, and reported.
  for (const [rel, source] of want.seeds) {
    if (want.fromStarter.has(rel)) {
      if (!next.seeded.includes(rel)) next.seeded.push(rel);
      if (fs.existsSync(abs(rel))) kept.push({ path: rel, reason: `the ${starter.title} starter has its own version, but a file was already here, and setup never writes over it` });
      else writes.push({ path: rel, kind: 'seed', action: 'seed', ...(typeof source === 'string' ? { source } : { bytes: source.bytes }) });
      continue;
    }
    if (lock.seeded.includes(rel)) continue;
    next.seeded.push(rel);
    if (!fs.existsSync(abs(rel))) writes.push({ path: rel, kind: 'seed', action: 'seed', source });
  }

  // The status file gets a row per checklist item.
  const status = statusPlan(config, checklistText(root), today);
  if (status.action) {
    const now = readText(abs(config.paths.setupStatus));
    writes.push({ path: config.paths.setupStatus, kind: 'status', action: status.action, bytes: now === null ? status.content : textWithEndingsOf(now, status.content), added: status.added });
  }
  if (status.problem) notes.push(status.problem);

  return {
    root,
    config,
    writes,
    deletes,
    edited,
    changed,
    unpaired,
    kept,
    notes,
    ...lockWrite(root, serializeLock(next)),
    previousVersion: lock.uxagent,
    skills: want.skills,
    scripts: want.scripts,
    customized: want.customized,
  };
}

// `setup --reset <file>`: put the named files back as uxagent writes them. Each target is
// a file or a folder, relative to the project root. Only those files and their lock
// entries change.
export function planReset(config, targets) {
  const { root } = config;
  const lock = readLock(root);
  const want = desired(config, lock);
  const files = wholeFiles(want);
  const matching = (paths, target) => paths.filter((rel) => rel === target || rel.startsWith(`${target}/`));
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
      const [, , kind, name] = isCustom(target) ? target.split('/') : [];
      problems.push(!isCustom(target)
        ? `\`${target}\` is not a file that setup writes in this project. \`--reset\` takes a file in ${LIBRARY}/, a stub, or a folder of them, relative to the project root, for example \`${LIBRARY}/skills/uxagent-setup/SKILL.md\`.`
        : ['scripts', 'skills'].includes(kind) && name
          ? `\`${target}\` is this project's own version, and setup never resets it. To go back to uxagent's: \`npx uxagent customize ${kind}/${name} --remove\`.`
          : `\`${target}\` is the project's own, and setup never resets it.`);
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
  return { root, writes, deletes: [], edited: [], changed: [], unpaired: [], kept: [], notes: [], unchanged, skipped, problems, ...lockWrite(root, serializeLock({ ...lock, uxagent: lock.uxagent ?? VERSION })) };
}

// Removes the folders a deleted file leaves empty. A folder that is a link is the
// project's, and stays, and so does everything above it.
function pruneEmpty(root, rel) {
  for (let dir = path.dirname(rel); dir !== '.' && dir !== '/'; dir = path.dirname(dir)) {
    const full = path.join(root, dir);
    try {
      if (fs.lstatSync(full).isSymbolicLink() || fs.readdirSync(full).length) return;
      fs.rmdirSync(full);
    } catch {
      return;
    }
  }
}

// Writes what a plan lists, and nothing else. `also` is what the run will write besides
// the plan (a starter's Figma file, the files of `--starter-config add`): those paths are
// looked at with the plan's own, before anything is written.
export function apply(result, { also = [] } = {}) {
  const root = path.resolve(result.root);
  const inside = (rel) => {
    const file = path.resolve(root, rel);
    if (!file.startsWith(root + path.sep)) throw new Error(`uxagent setup: refusing to touch ${rel}, which is outside the project.`);
    return file;
  };
  // Every place this run writes, the lock among them, is looked at before the first write.
  const places = [...result.writes.map((w) => w.path), ...result.deletes, ...(result.lockChanged ? [LOCK_REL] : []), ...also];
  for (const rel of places) inside(rel);
  const outside = [...new Set(outsideProject(root, places))];
  if (outside.length) throw new ConfigError(outsideMessage(outside));

  // Two paths can be one file: a skills folder that is a link to another one. It is
  // written once, and a file that was just written is not removed under its other name.
  const written = new Set();
  for (const w of result.writes) {
    const file = inside(w.path);
    const real = realPath(file);
    if (written.has(real)) continue;
    written.add(real);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    if (w.source) fs.copyFileSync(w.source, file);
    else fs.writeFileSync(file, w.bytes);
  }
  for (const rel of result.deletes) {
    const file = inside(rel);
    if (written.has(realPath(file))) continue;
    // Gone already, when it was removed under another name.
    fs.rmSync(file, { force: true });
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
// The folder a list of files is summed up by: `.uxagent/.library/skills/`, `.claude/skills/`.
const folderOf = (rel) => `${rel.split('/').slice(0, rel.startsWith(`${LIBRARY}/`) ? 3 : 2).join('/')}/`;
const folders = (list) => [...new Set(list.map((w) => folderOf(w.path)))].join(', ');
const inLibrary = (w) => w.kind === 'copy' || w.kind === 'pointer';

const GROUPS = [
  { test: (w) => w.kind === 'config' && w.action === 'create', done: 'Created', would: 'Would create' },
  { test: (w) => inLibrary(w) && w.action === 'create' && w.missing, done: 'Put back', would: 'Would put back', tail: ', which was missing', many: (l) => `files that were missing from ${folders(l)}` },
  { test: (w) => inLibrary(w) && w.action === 'create', done: 'Copied', would: 'Would copy', many: (l) => `files into ${folders(l)}` },
  { test: (w) => inLibrary(w) && w.action === 'update', done: 'Updated', would: 'Would update', many: (l) => `files in ${folders(l)}` },
  { test: (w) => w.action === 'restore', done: 'Restored', would: 'Would restore', many: (l) => `files in ${folders(l)}` },
  { test: (w) => w.kind === 'stub' && w.action === 'create', done: 'Created', would: 'Would create', many: (l) => `skill stubs in ${folders(l)}` },
  { test: (w) => w.kind === 'stub', done: 'Updated', would: 'Would update', many: (l) => `skill stubs in ${folders(l)}` },
  { test: (w) => w.kind === 'seed', done: 'Added', would: 'Would add', many: (l) => `starter files in ${[...new Set(l.map((w) => (w.path.includes('/') ? `${w.path.split('/')[0]}/` : w.path)))].join(', ')}` },
];

// Everything else is listed file by file: rules, entry files, sections, the status file.
const VERBS = {
  create: ['Created', 'Would create'],
  update: ['Updated', 'Would update'],
  'update section in': ['Updated the uxagent section in', 'Would update the uxagent section in'],
  'remove section from': ['Removed the uxagent section from', 'Would remove the uxagent section from'],
};

// What a plan writes and removes.
export function describe(result, { applied }) {
  const lines = [];
  const rest = [...result.writes];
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
  const gone = result.deletes;
  if (gone.length > LIST_MAX) lines.push(`  ${applied ? 'Removed' : 'Would remove'} ${gone.length} files in ${folders(gone.map((p) => ({ path: p })))}`);
  else for (const rel of gone) lines.push(`  ${applied ? 'Removed' : 'Would remove'} ${rel}`);
  return lines;
}

// The library files that were edited here, and the two ways out for each. Setup changes
// nothing while there is one.
export function describeEdited(result) {
  const { edited } = result;
  if (!edited.length) return [];
  const lines = [
    `${edited.length === 1 ? 'A file' : `${edited.length} files`} in ${LIBRARY}/ ${edited.length === 1 ? 'was' : 'were'} edited in this project. That folder is uxagent's: setup rewrites it on every update, so an edit there does not last.`,
  ];
  const skills = [...new Set(edited.filter((e) => e.skill).map((e) => e.skill))];
  for (const skill of skills) {
    for (const e of edited.filter((f) => f.skill === skill)) lines.push(`  ${e.path}`);
    lines.push(`    To keep the edit: \`npx uxagent customize skills/${skill}\`. It makes the skill this project's own, edit included, in ${customSkillHint(skill)}.`);
    lines.push(`    To drop it: \`npx uxagent setup --reset ${LIBRARY}/skills/${skill}\`.`);
  }
  const docs = edited.filter((e) => !e.skill);
  for (const e of docs) lines.push(`  ${e.path}`);
  if (docs.length) {
    lines.push(`    uxagent's docs are added to, not edited. Put what this project adds in a file of its own under ${result.config.paths.customizations}/ (${result.config.paths.learned}/ for a convention it has learned), with a row for it in AGENTS.md.`);
    lines.push(`    Then drop the edit: \`npx uxagent setup --reset ${docs.length === 1 ? docs[0].path : '<file>'}\`.`);
  }
  return lines;
}
const customSkillHint = (skill) => `${customSkill(skill)}/`;

// The files whose uxagent markers are not a pair, and what to do about each. Setup changes
// nothing while there is one.
export function describeUnpaired(result) {
  const lines = [];
  for (const { path: rel, problem } of result.unpaired ?? []) {
    lines.push(`${rel} has ${problem}. Setup rewrites what is between the two markers, so with one of them astray it cannot tell its own section from this project's text.`);
    lines.push('    Remove the stray marker line, or put the missing one back so the pair is around setup\'s section again. Nothing else in the file needs to change.');
  }
  return lines;
}

// What a plan left alone, and what the user can do about it.
export function describeLeftAlone(result) {
  const lines = [];
  if (result.changed.length) {
    lines.push(`Changed in this project, and left as ${result.changed.length === 1 ? 'it is' : 'they are'}:`);
    for (const c of result.changed) lines.push(`  ${c.path}${c.behind ? '  (uxagent\'s version has changed since)' : ''}`);
    lines.push('  To take uxagent\'s version of a file: `npx uxagent setup --reset <file>`. To keep yours, do nothing.');
  }
  if (result.kept.length) {
    lines.push('Left alone:');
    for (const k of result.kept) lines.push(`  ${k.path}: ${k.reason}.`);
  }
  return lines;
}

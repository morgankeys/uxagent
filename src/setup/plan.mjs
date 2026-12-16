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
import { LIBRARY, VERSION, blobHash, customSkill, isCustom, matches, withEndingsOf } from './reference.mjs';
import { checklistText, statusPlan } from './status.mjs';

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
  for (const section of ['library', 'generated', 'retired']) {
    for (const [rel, entry] of Object.entries(lock[section])) {
      if (files.has(rel) || isCustom(rel)) continue;
      const current = readBytes(abs(rel));
      if (current === null) continue;
      if (matches(current, entry.ref)) deletes.push(rel);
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
  if (status.action) writes.push({ path: config.paths.setupStatus, kind: 'status', action: status.action, bytes: status.content, added: status.added });
  if (status.problem) notes.push(status.problem);

  const lockText = serializeLock(next);
  return {
    root,
    config,
    writes,
    deletes,
    edited,
    changed,
    kept,
    notes,
    lockText,
    lockChanged: readText(abs(LOCK_REL)) !== lockText,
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
  const lockText = serializeLock({ ...lock, uxagent: lock.uxagent ?? VERSION });
  return { root, writes, deletes: [], edited: [], changed: [], kept: [], notes: [], unchanged, skipped, problems, lockText, lockChanged: readText(path.join(root, LOCK_REL)) !== lockText };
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

// The lock file, `.uxagent/lock.json`: what setup wrote in this project.
//
//   uxagent     the version that last ran setup
//   copied      every file copied from the package, by project path:
//                 ref    the git blob id of the reference copy it was written from
//                 state  "adapted" when the project declared it (`setup --adapted <file>`);
//                        left out otherwise, and worked out on each run (see classify)
//   generated   every file setup rendered (skill stubs, Cursor rules, agent entry files):
//                 ref    the git blob id of the text setup wrote
//   blocks      files the project owns that hold a marked uxagent section
//   seeded      starter files, written once; the project's from then on
import fs from 'node:fs';
import path from 'node:path';
import { LOCK_REL } from '../config/defaults.mjs';

export const LOCK_FORMAT = 1;

export function readLock(root) {
  const file = path.join(root, LOCK_REL);
  const exists = fs.existsSync(file);
  const lock = exists ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  return {
    exists,
    uxagent: lock.uxagent ?? null,
    copied: lock.copied ?? {},
    generated: lock.generated ?? {},
    blocks: lock.blocks ?? [],
    seeded: lock.seeded ?? [],
  };
}

// One line per file, sorted, so a change to the lock reads as a short diff.
export function serializeLock(lock) {
  const files = (obj) => {
    const rows = Object.entries(obj).sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([rel, { ref, state }]) => `    ${JSON.stringify(rel)}: { "ref": ${JSON.stringify(ref)}${state ? `, "state": ${JSON.stringify(state)}` : ''} }`);
    return rows.length ? `{\n${rows.join(',\n')}\n  }` : '{}';
  };
  const list = (items) => {
    const rows = [...new Set(items)].sort().map((item) => `    ${JSON.stringify(item)}`);
    return rows.length ? `[\n${rows.join(',\n')}\n  ]` : '[]';
  };
  return [
    '{',
    `  "$comment": ${JSON.stringify('Written by `npx uxagent setup`. Records what it put in this repo, so a later run can update it safely. Commit this file; do not edit it.')},`,
    `  "lock": ${LOCK_FORMAT},`,
    `  "uxagent": ${JSON.stringify(lock.uxagent)},`,
    `  "copied": ${files(lock.copied)},`,
    `  "generated": ${files(lock.generated)},`,
    `  "blocks": ${list(lock.blocks)},`,
    `  "seeded": ${list(lock.seeded)}`,
    '}',
    '',
  ].join('\n');
}

// The state of a file the lock records, given the blob id of what is on disk now.
//   stock    untouched since setup wrote it: an update replaces it
//   edited   changed in the project: an update leaves it alone
//   adapted  declared by the project: never replaced
// TODO(WP5): tell `edited` from `adapted` by how much of the reference copy is left, and
// treat a file whose merge base cannot be found as adapted for that run. This is the one
// place a file's state is decided.
export function classify(entry, currentHash) {
  if (entry.state === 'adapted') return 'adapted';
  return currentHash === entry.ref ? 'stock' : 'edited';
}

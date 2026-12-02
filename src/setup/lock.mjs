// The lock file, `.uxagent/lock.json`: what setup wrote in this project.
//
//   uxagent     the version that last ran setup
//   copied      every file copied from the package, by project path:
//                 ref    the git blob id of the reference copy it was written from
//                 state  "adapted" when the project declared it (`setup --adapted <file>`);
//                        left out otherwise, and worked out on each run (see classify)
//                 settled  for a file the project changed: the id of the uxagent version
//                        the project last decided about it against (merged it in, or
//                        chose to keep its own). Setup asks again only when uxagent's
//                        version is another one.
//               A file the project changed keeps the `ref` it started from until uxagent's
//               changes are merged into it, by setup or by hand (`setup --merged <file>`).
//   generated   every file setup rendered (skill stubs, Cursor rules, agent entry files):
//                 ref    the git blob id of the text setup wrote
//   blocks      files the project owns that hold a marked uxagent section
//   seeded      starter files, written once; the project's from then on
import fs from 'node:fs';
import path from 'node:path';
import { LOCK_REL } from '../config/defaults.mjs';
import { ConfigError } from '../config/load.mjs';

export const LOCK_FORMAT = 1;

// Two branches that each ran setup leave git's conflict markers in the lock when they are
// merged. That is the usual way the file stops being JSON, so it gets its own message.
function parseLock(text) {
  try {
    return JSON.parse(text);
  } catch (err) {
    if (/^(<{7}|={7}|>{7})( |$)/m.test(text)) {
      throw new ConfigError(
        `${LOCK_REL} has git conflict markers in it, so setup cannot tell what it wrote here. ` +
        `Take either side's version of the whole file (\`git checkout --ours ${LOCK_REL}\` or \`--theirs\`), ` +
        'then run `npx uxagent setup` so the file matches the project again.',
      );
    }
    throw new ConfigError(`Could not read ${LOCK_REL}: ${err.message}`);
  }
}

export function readLock(root) {
  const file = path.join(root, LOCK_REL);
  const lock = fs.existsSync(file) ? parseLock(fs.readFileSync(file, 'utf8')) : {};
  return {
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
      .map(([rel, { ref, state, settled }]) => `    ${JSON.stringify(rel)}: { "ref": ${JSON.stringify(ref)}${state ? `, "state": ${JSON.stringify(state)}` : ''}${settled ? `, "settled": ${JSON.stringify(settled)}` : ''} }`);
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

// When a changed file counts as rewritten rather than edited. These two numbers are the
// whole policy; nothing else in setup draws the line.
//
// - Under half of the reference copy's lines are left in the file. Below that the file is
//   more the project's than uxagent's, and a merge would mostly be conflicts.
// - The merge would conflict in more than three places. Up to three, a person can resolve
//   the markers in one sitting. Beyond that, markers through the file leave a script that
//   cannot run and a skill that cannot be read, and bringing the changes across on purpose
//   is less work than untangling them.
export const MIN_REMAINING = 0.5;
export const MAX_CONFLICTS = 3;

// The state of a file the lock records. This is the one place it is decided.
//   stock    untouched since setup wrote it: an update replaces it
//   edited   changed in the project, and still mostly the reference copy: an update
//            merges uxagent's changes into it
//   adapted  the project's own version: an update never writes it, and shows what changed
//            in uxagent's version instead. `why` says how setup knows:
//              declared     the lock says so (`setup --adapted <file>`)
//              no-base      the reference copy it started from cannot be found, so there
//                           is nothing to merge against (for this run)
//              not-text     it is not a text file, so it cannot be merged
//              rewritten    under MIN_REMAINING of the reference copy is left in it
//              conflicts    the merge would conflict in more than MAX_CONFLICTS places
//              unmergeable  git could not merge it
//
// `hash` is the blob id of what is on disk, or `entry.ref` when it differs from the
// reference copy in line endings only. `facts` is what the caller has found out about a
// changed file; each is left out until it is known:
//   base       whether the reference copy it started from was found
//   text       whether every version of it is text
//   remaining  the share of that reference copy still in the file (0 to 1)
//   conflicts  how many places a merge would conflict in, or null when git could not merge
export function classify(entry, hash, facts = {}) {
  if (entry.state === 'adapted') return { state: 'adapted', why: 'declared' };
  if (hash === entry.ref) return { state: 'stock' };
  const adapted = (why) => ({ state: 'adapted', why });
  if (facts.base === false) return adapted('no-base');
  if (facts.text === false) return adapted('not-text');
  if (facts.remaining !== undefined && facts.remaining < MIN_REMAINING) return adapted('rewritten');
  if (facts.conflicts === null) return adapted('unmergeable');
  if (facts.conflicts > MAX_CONFLICTS) return adapted('conflicts');
  return { state: 'edited' };
}

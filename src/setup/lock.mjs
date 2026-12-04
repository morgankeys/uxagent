// The lock file, `.uxagent/lock.json`: what setup wrote in this project.
//
//   uxagent     the version that last ran setup
//   library     every file setup wrote into `.uxagent/.library/`, by project path:
//                 ref    the git blob id of the content setup wrote
//   generated   every file setup rendered outside it (skill stubs, Cursor rules, agent
//               entry files), the same way
//   blocks      files the project owns that hold a marked uxagent section
//   seeded      starter files, written once; the project's from then on
//
// A file whose content still has the recorded id is untouched, and setup may replace or
// remove it. Nothing about the project's customizations is recorded: a script or skill is
// customized when its folder is in `.uxagent/customizations/`.
import fs from 'node:fs';
import path from 'node:path';
import { LOCK_REL } from '../config/defaults.mjs';
import { ConfigError } from '../config/load.mjs';

export const LOCK_FORMAT = 2;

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
    library: lock.library ?? {},
    generated: lock.generated ?? {},
    blocks: lock.blocks ?? [],
    seeded: lock.seeded ?? [],
    // What a lock of the first format recorded as copied into `.uxagent/` itself (skills,
    // scripts, and docs, before they had a folder of their own). Setup no longer wants any
    // of it there, so the untouched ones are removed like any file it stops installing.
    retired: lock.copied ?? {},
  };
}

// One line per file, sorted, so a change to the lock reads as a short diff.
export function serializeLock(lock) {
  const files = (obj) => {
    const rows = Object.entries(obj).sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([rel, { ref }]) => `    ${JSON.stringify(rel)}: { "ref": ${JSON.stringify(ref)} }`);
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
    `  "library": ${files(lock.library)},`,
    `  "generated": ${files(lock.generated)},`,
    `  "blocks": ${list(lock.blocks)},`,
    `  "seeded": ${list(lock.seeded)}`,
    '}',
    '',
  ].join('\n');
}

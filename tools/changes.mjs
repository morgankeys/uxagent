// `npm run changes`: writes the change-log entry for the version in package.json
// (changes/<version>.json), for whoever releases uxagent. `--check` writes nothing and
// says whether that entry is there and up to date; `npm test` runs the same check.
// See src/setup/changes.mjs for what an entry holds.
import path from 'node:path';
import { checkEntry, writeEntry } from '../src/setup/changes.mjs';
import { PKG_ROOT } from '../src/setup/reference.mjs';

if (process.argv.includes('--check')) {
  const problems = checkEntry();
  for (const problem of problems) console.error(problem);
  if (!problems.length) console.log('change log: ok');
  process.exit(problems.length ? 1 : 0);
}
try {
  const { file, entry } = writeEntry();
  const keys = Object.keys(entry.changed);
  console.log(`Wrote ${path.relative(PKG_ROOT, file)}: ${entry.previous
    ? `${keys.length === 0 ? 'no skill or script changed' : `${keys.length} changed (${keys.join(', ')})`} since ${entry.previous}.`
    : 'the first release, so there is nothing to compare with.'}`);
} catch (err) {
  console.error(`changes: ${err.message}`);
  process.exit(1);
}

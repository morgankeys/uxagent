// The update notice: one line on stderr, from any command but `setup`, when the installed
// uxagent package ships other copies than the ones this project was set up from.
//
// It has to cost nothing on an ordinary run, so it compares versions first: the lock
// records the uxagent version that last ran setup. Only when that differs from the
// installed one does it hash the package's reference copies against the lock. Once setup
// has run, the versions match again and the notice is gone, whatever setup left for a
// person to do. It never throws: a notice must not break the command it comes with.
import fs from 'node:fs';
import { findRoot, loadConfig } from '../config/load.mjs';
import { readLock } from '../setup/lock.mjs';
import { VERSION, blobHash } from '../setup/reference.mjs';

// The line to print for someone standing in `cwd`, or null when there is nothing to say.
export async function updateNotice(cwd) {
  try {
    const root = findRoot(cwd);
    if (!root) return null;
    const lock = readLock(root);
    if (!lock.uxagent || lock.uxagent === VERSION) return null;
    const { desired } = await import('../setup/desired.mjs');
    const want = desired(loadConfig({ root }), lock).copies;
    let differ = 0;
    for (const [rel, source] of want) {
      if (lock.copied[rel]?.ref !== blobHash(fs.readFileSync(source))) differ++;
    }
    for (const rel of Object.keys(lock.copied)) if (!want.has(rel)) differ++;
    if (!differ) return null;
    return `uxagent: this project's copies are from uxagent ${lock.uxagent}, and uxagent ${VERSION} is installed with ${differ === 1 ? '1 file' : `${differ} files`} changed. To update, run /uxagent-setup with your agent, or \`npx uxagent setup\`.`;
  } catch {
    return null;
  }
}

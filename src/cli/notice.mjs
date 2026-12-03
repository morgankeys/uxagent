// The update notice: one line on stderr, from any command but `setup`, when the installed
// uxagent is another version than the one that last ran setup here.
//
// Installing a new uxagent changes the scripts at once, because they run from the package.
// The skills and docs in the project are the ones setup wrote, and stay as they are until
// setup runs again. In between, the two do not match, and this says so. The lock records
// the version that last ran setup; once setup has run, the versions match and the notice
// is gone. It never throws: a notice must not break the command it comes with.
import { findRoot } from '../config/load.mjs';
import { readLock } from '../setup/lock.mjs';
import { VERSION } from '../setup/reference.mjs';

// The line to print for someone standing in `cwd`, or null when there is nothing to say.
export async function updateNotice(cwd) {
  try {
    const root = findRoot(cwd);
    if (!root) return null;
    const { uxagent } = readLock(root);
    if (!uxagent || uxagent === VERSION) return null;
    return `uxagent: uxagent ${VERSION} is installed, but this project's skills and docs are from ${uxagent}. Scripts are already the new version. Run \`npx uxagent setup\` to finish the update.`;
  } catch {
    return null;
  }
}

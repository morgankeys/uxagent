// The one thing setup asks git. Setup works without git: this answers "no" when git is
// missing or the folder is not a repository. Nothing here changes a repository.
import { spawnSync } from 'node:child_process';

// Is `root` inside a git working tree?
export function isRepo(root) {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' };
  const result = spawnSync('git', ['rev-parse', '--is-inside-work-tree'], { cwd: root, env, windowsHide: true });
  return !result.error && result.status === 0 && String(result.stdout).trim() === 'true';
}

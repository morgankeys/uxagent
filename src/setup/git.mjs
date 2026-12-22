// The two things setup asks git. Setup works without git: these answer "no" when git is
// missing or the folder is not a repository. Nothing here changes a repository.
import { spawnSync } from 'node:child_process';

const ask = (root, args) => {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' };
  return spawnSync('git', args, { cwd: root, env, windowsHide: true });
};

// Is `root` inside a git working tree?
export function isRepo(root) {
  const result = ask(root, ['rev-parse', '--is-inside-work-tree']);
  return !result.error && result.status === 0 && String(result.stdout).trim() === 'true';
}

// Is `rel` in a repository whose ignore rules leave it out? `git check-ignore` exits with 0
// for a path that is ignored and 1 for one that is not; anything else (no git, no
// repository) is not an answer.
export function notIgnored(root, rel) {
  const result = ask(root, ['check-ignore', '-q', rel]);
  return !result.error && result.status === 1;
}

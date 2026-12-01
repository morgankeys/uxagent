// The few things setup asks git. `git` is the only program setup runs besides the
// project's package manager, and setup works without it: every function here answers
// "no" or `null` when git is missing or the folder is not a repository. Nothing here
// changes a repository.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// `repo: false` is for work on loose files in a temp folder: a repository named by the
// environment (inside a git hook, say) must not come into it.
const REPO_ENV = ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_PREFIX', 'GIT_COMMON_DIR', 'GIT_OBJECT_DIRECTORY', 'GIT_NAMESPACE'];

function git(args, { cwd, literal = false, repo = true } = {}) {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_OPTIONAL_LOCKS: '0' };
  if (literal) env.GIT_LITERAL_PATHSPECS = '1';
  if (!repo) for (const name of REPO_ENV) delete env[name];
  const result = spawnSync('git', args, { cwd, env, maxBuffer: 256 * 1024 * 1024, windowsHide: true });
  return { status: result.error ? null : result.status, out: result.stdout ?? Buffer.alloc(0) };
}

const says = (cwd, args) => {
  const { status, out } = git(args, { cwd });
  return status === 0 ? out.toString('utf8').trim() : null;
};

// Is `root` inside a git working tree?
export const isRepo = (root) => says(root, ['rev-parse', '--is-inside-work-tree']) === 'true';

// A shallow clone does not have the older versions of its files.
export const isShallow = (root) => says(root, ['rev-parse', '--is-shallow-repository']) === 'true';

// The content of the blob with this id, when the repository has it. Any file that was
// ever committed (or staged) with that content is enough.
export function blob(root, id) {
  if (!/^[0-9a-f]{40}$/.test(id)) return null;
  const { status, out } = git(['cat-file', 'blob', id], { cwd: root });
  return status === 0 ? out : null;
}

// What git has not committed among `paths` (relative to `root`, forward slashes):
//   Map(path -> 'modified' | 'new')
// `modified` is a tracked file that differs from the last commit, in the working tree or
// the index. `new` is a file no commit holds: untracked, ignored, or added and not yet
// committed. A path that is committed and unchanged is not in the map. Returns null when
// `root` is not in a repository.
export function uncommittedPaths(root, paths) {
  const prefix = says(root, ['rev-parse', '--show-prefix']);
  if (prefix === null) return null;
  const found = new Map();
  for (let i = 0; i < paths.length; i += 100) {
    const { status, out } = git(['status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignored', '--', ...paths.slice(i, i + 100)], { cwd: root, literal: true });
    if (status !== 0) return null;
    const fields = out.toString('utf8').split('\0');
    for (let f = 0; f < fields.length; f++) {
      const field = fields[f];
      if (field.length < 4) continue;
      const [x, y] = field;
      if (x === 'R' || x === 'C') f++; // A rename or copy is followed by the path it came from.
      const rel = field.slice(3);
      const isNew = (x === '?' && y === '?') || (x === '!' && y === '!') || x === 'A';
      found.set(rel.startsWith(prefix) ? rel.slice(prefix.length) : rel, isNew ? 'new' : 'modified');
    }
  }
  return found;
}

// Which of `paths` the last commit holds exactly as they are on disk now. This asks for
// the content itself, not for git's opinion of the working tree, so a file git was told
// to stop watching (`update-index --assume-unchanged`) cannot pass for committed.
export function committedAsIs(root, paths) {
  const same = new Set();
  if (!paths.length) return same;
  const tree = git(['ls-tree', '-z', 'HEAD', '--', ...paths], { cwd: root, literal: true });
  const disk = git(['hash-object', '--', ...paths], { cwd: root });
  if (tree.status !== 0 || disk.status !== 0) return same;
  const committed = new Map(tree.out.toString('utf8').split('\0').filter(Boolean).map((row) => {
    const [meta, rel] = row.split('\t');
    return [rel, meta.split(' ')[2]];
  }));
  const ids = disk.out.toString('utf8').trim().split('\n');
  paths.forEach((rel, i) => { if (committed.get(rel) === ids[i]) same.add(rel); });
  return same;
}

function withTemp(files, run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-'));
  try {
    for (const [name, bytes] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), bytes);
    return run(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// A three-way merge of three versions of one file, in memory (`git merge-file`).
// Returns { bytes, conflicts }: the merged file, with ordinary conflict markers around
// each place both sides changed, and how many such places there are. Returns null when
// git cannot merge the file at all.
export function mergeFile({ ours, base, theirs }, labels) {
  return withTemp({ ours, base, theirs }, (dir) => {
    const { status, out } = git(
      ['-c', 'merge.conflictStyle=merge', 'merge-file', '-p', '-L', labels.ours, '-L', labels.base, '-L', labels.theirs, 'ours', 'base', 'theirs'],
      { cwd: dir, repo: false },
    );
    // The exit code is the number of conflicts (at most 127); anything else is an error.
    if (status === null || status < 0 || status > 127) return null;
    return { bytes: out, conflicts: status };
  });
}

// The lines of a unified diff from `from` to `to`, without the file header. Empty when
// the two are the same; null when git cannot say.
export function diffLines(from, to) {
  return withTemp({ from, to }, (dir) => {
    const { status, out } = git(
      ['-c', 'core.quotePath=false', 'diff', '--no-index', '--no-color', '--no-ext-diff', '--no-textconv', '--', 'from', 'to'],
      { cwd: dir, repo: false },
    );
    if (status !== 0 && status !== 1) return null;
    const lines = out.toString('utf8').split('\n');
    const start = lines.findIndex((line) => line.startsWith('@@'));
    return start < 0 ? [] : lines.slice(start).filter((line, i, all) => line !== '' || i < all.length - 1);
  });
}

// The packages a project's scripts need. uxagent does not depend on them: the project
// owns them as dev dependencies. Each skill with a script lists what the script imports
// under `requires` in agents/manifest.json (name -> the version it is tested with).
// Setup checks them and asks before adding any; the launcher checks again before it runs
// a script, so a missing package is a plain message and never a stack trace.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PKG_NAME, VERSION } from './reference.mjs';

// The folder of an installed package, found the way Node finds it for a file in
// `fromDir`: `node_modules/<name>` there or in any folder above. Null when not installed.
export function findPackage(fromDir, name) {
  for (let dir = path.resolve(fromDir); ; dir = path.dirname(dir)) {
    if (path.basename(dir) !== 'node_modules') {
      const candidate = path.join(dir, 'node_modules', name);
      if (fs.existsSync(path.join(candidate, 'package.json'))) return candidate;
    }
    if (path.dirname(dir) === dir) return null;
  }
}

export const installedVersion = (dir) => {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).version ?? null;
  } catch {
    return null;
  }
};

// What the given skills' scripts need, each package once: [{ name, version, for: [skill names] }].
export function requirements(skills) {
  const out = new Map();
  for (const skill of skills) {
    for (const [name, version] of Object.entries(skill.requires ?? {})) {
      const entry = out.get(name) ?? { name, version, for: [] };
      entry.for.push(skill.name);
      out.set(name, entry);
    }
  }
  return [...out.values()];
}

// The installed uxagent a project's commands would run, or null when there is none, or when
// what is found is another version than this one. Node looks in the folders above too, so a
// new workspace can find a uxagent that has nothing to do with it (an older one, or npm's
// 0.0.0 placeholder, which has no commands). That one does not count as installed: the
// project needs the version that wrote its skills and docs.
export function installedSelf(fromDir) {
  const dir = findPackage(fromDir, PKG_NAME);
  return dir && installedVersion(dir) === VERSION ? dir : null;
}

// uxagent itself, as a package a project needs.
export const selfPackage = (skills = []) => ({ name: PKG_NAME, version: VERSION, for: skills.map((s) => s.name), ...selfSpec() });

// The packages those scripts need that a file in `fromDir` could not import. With `self`,
// uxagent itself is one of them (see `installedSelf()`): the project runs every command from
// its installed uxagent, and a customized script imports the loader as `uxagent/config`. `self: false`
// leaves it out (a script inside the package imports its own package).
export function missingPackages(fromDir, skills, { self = true } = {}) {
  const needed = requirements(skills);
  if (self && skills.length) needed.unshift(selfPackage(skills));
  return needed.filter((p) => !(p.name === PKG_NAME ? installedSelf(fromDir) : findPackage(fromDir, p.name)));
}

// Where to install uxagent itself from, when it is not the npm registry: UXAGENT_PACKAGE
// names a tarball, a folder, or a git URL. It is for trying a version that is not
// published. A local path is made absolute, since the install runs in the project root.
function selfSpec() {
  const from = process.env.UXAGENT_PACKAGE;
  if (!from) return {};
  return { spec: fs.existsSync(from) ? path.resolve(from) : from };
}

// Installed packages whose major version is not the one the script is tested with.
export function versionNotes(fromDir, skills) {
  const notes = [];
  for (const p of requirements(skills)) {
    const dir = findPackage(fromDir, p.name);
    const have = dir && installedVersion(dir);
    if (have && have.split('.')[0] !== p.version.split('.')[0]) {
      notes.push(`${p.name} ${have} is installed; ${p.for.join(' and ')} is tested with ${p.version}.`);
    }
  }
  return notes;
}

// Yarn Plug'n'Play: the file it keeps in place of `node_modules`, at the project or above it
// (up to the root of the git repository, as for a lockfile), or null. uxagent's scripts are
// found and run from `node_modules`, so with Plug'n'Play nothing setup adds is ever found,
// and it would add the same packages on every run. Setup stops and says so instead.
const PNP_FILES = ['.pnp.cjs', '.pnp.js', '.pnp.loader.mjs'];
export function plugAndPlay(root) {
  for (const dir of upToRepository(root)) {
    const found = PNP_FILES.find((file) => fs.existsSync(path.join(dir, file)));
    if (found) return found;
  }
  return null;
}
export const plugAndPlayLines = (file) => [
  `This project uses Yarn Plug'n'Play (it has ${file}), which keeps no node_modules folder. uxagent's scripts are found and run from node_modules, so uxagent and the packages its scripts need cannot be found here, and adding them would not change that.`,
  '  Set `nodeLinker: node-modules` in .yarnrc.yml, run `yarn install`, then run `npx uxagent setup` again.',
];

// The project's folder and the ones above it, up to the root of the git repository it is
// in. Not in a repository: only the project's own folder.
function upToRepository(root) {
  const dirs = [path.resolve(root)];
  while (!fs.existsSync(path.join(dirs.at(-1), '.git')) && path.dirname(dirs.at(-1)) !== dirs.at(-1)) dirs.push(path.dirname(dirs.at(-1)));
  if (!fs.existsSync(path.join(dirs.at(-1), '.git'))) dirs.length = 1;
  return dirs;
}

// The package manager a project uses, told by its lockfile. In a workspace (a monorepo)
// the lockfile is at the workspace root, above the project, so the nearest folder that
// has one decides, up to the root of the git repository the project is in. A lockfile
// above that is some other project's. With none, npm.
const MANAGERS = [
  // -D: a dev dependency. -E: the exact version the script is tested with, not a range.
  { name: 'pnpm', files: ['pnpm-lock.yaml', 'pnpm-workspace.yaml'], add: ['pnpm', 'add', '-D', '-E'] },
  { name: 'yarn', files: ['yarn.lock'], add: ['yarn', 'add', '-D', '-E'] },
  { name: 'bun', files: ['bun.lock', 'bun.lockb'], add: ['bun', 'add', '-d', '-E'] },
  { name: 'npm', files: ['package-lock.json', 'npm-shrinkwrap.json'], add: ['npm', 'install', '-D', '-E'] },
];
export function packageManager(root) {
  for (const dir of upToRepository(root)) {
    const found = MANAGERS.find((manager) => manager.files.some((file) => fs.existsSync(path.join(dir, file))));
    if (found) return { name: found.name, add: [...found.add, ...workspaceRootFlag(found.name, root)] };
  }
  return { name: 'npm', add: MANAGERS.at(-1).add };
}

// At the root of a workspace, pnpm and Yarn 1 refuse to add a package unless they are told
// the root is meant: `-w` for pnpm, `-W` for Yarn 1. npm, Bun, and later Yarn versions add
// to the root without being told (and Yarn 2 and later do not know `-W`).
function workspaceRootFlag(manager, root) {
  const has = (file) => fs.existsSync(path.join(root, file));
  if (manager === 'pnpm') return has('pnpm-workspace.yaml') ? ['-w'] : [];
  if (manager !== 'yarn' || !has('yarn.lock') || !has('package.json')) return [];
  try {
    const classic = /^# yarn lockfile v1\s*$/m.test(fs.readFileSync(path.join(root, 'yarn.lock'), 'utf8').slice(0, 500));
    return classic && JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).workspaces ? ['-W'] : [];
  } catch {
    return [];
  }
}

// The command that adds those packages as dev dependencies, as a list of words.
export const addCommand = (root, packages) => [...packageManager(root).add, ...packages.map((p) => p.spec ?? `${p.name}@${p.version}`)];

// Runs a package manager (`npm`, `pnpm`, `yarn`, `bun`). On Windows these are command
// scripts (`npm.cmd`), which Node only starts through the shell, and the shell takes one
// line: the words, each quoted when it has a space or a character the shell would act on.
// Anywhere else the command is started as it is, with no shell. `run` and `platform` are
// for tests.
const shellWord = (word) => (word === '' || /[\s"&|<>^()%!,;=]/.test(word) ? `"${word.replaceAll('"', '\\"')}"` : word);
export function runCommand(command, args, options = {}, { run = spawnSync, platform = process.platform } = {}) {
  if (platform !== 'win32') return run(command, args, options);
  return run([command, ...args].map(shellWord).join(' '), [], { ...options, shell: true });
}

// The last lines a command printed when it failed (its error output, or its output when
// that is empty), so a person sees why without running it again. Empty when the output
// went straight to the terminal, where it was read already.
export function lastLines(result, max = 8) {
  const text = [result?.stderr, result?.stdout].map((part) => String(part ?? '').trim()).find(Boolean) ?? '';
  return text.split(/\r?\n/).map((line) => line.trimEnd()).filter(Boolean).slice(-max);
}

// Runs it. A project with no package.json gets a minimal one first, so the packages are
// recorded somewhere. Returns { ok, command, createdManifest, said }, where `said` is the
// last lines the package manager printed when it failed.
export function addPackages(root, packages, { run = spawnSync, stdio = 'inherit', platform = process.platform } = {}) {
  const manifest = path.join(root, 'package.json');
  let createdManifest = false;
  if (!fs.existsSync(manifest)) {
    const name = path.basename(root).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[._-]+/, '') || 'project';
    fs.writeFileSync(manifest, `${JSON.stringify({ name, private: true }, null, 2)}\n`);
    createdManifest = true;
  }
  const command = addCommand(root, packages);
  const result = runCommand(command[0], command.slice(1), { cwd: root, stdio, encoding: 'utf8' }, { run, platform });
  const ok = result.status === 0;
  return { ok, command: command.join(' '), createdManifest, said: ok ? [] : lastLines(result) };
}

// What a command prints when its packages are missing: which, and how to add them.
export function missingMessage(root, command, missing) {
  const head = [
    `uxagent ${command}: this command needs packages that are not installed in this project:`,
    ...missing.map((p) => `  ${p.name}@${p.version}`),
  ];
  // With Yarn Plug'n'Play, adding them would not make them found.
  const pnp = plugAndPlay(root);
  if (pnp) return [...head, ...plugAndPlayLines(pnp).map((line) => line.trimStart())].join('\n');
  return [
    ...head,
    'Add them as dev dependencies:',
    `  ${addCommand(root, missing).join(' ')}`,
    'or run `npx uxagent setup --packages add`, which does the same.',
  ].join('\n');
}

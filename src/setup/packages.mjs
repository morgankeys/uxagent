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

const installedVersion = (dir) => {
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

// The packages those scripts need that a file in `fromDir` could not import. A copied
// script also imports the loader as `uxagent/config`, so uxagent itself must be installed
// in the project; `self: false` leaves that out (the package's own copy needs no install).
export function missingPackages(fromDir, skills, { self = true } = {}) {
  const needed = requirements(skills);
  if (self && skills.length) needed.unshift({ name: PKG_NAME, version: VERSION, for: skills.map((s) => s.name), ...selfSpec() });
  return needed.filter((p) => !findPackage(fromDir, p.name));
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

export function packageManager(root) {
  const has = (rel) => fs.existsSync(path.join(root, rel));
  // -D: a dev dependency. -E: the exact version the script is tested with, not a range.
  if (has('pnpm-lock.yaml')) return { name: 'pnpm', add: ['pnpm', 'add', '-D', '-E'] };
  if (has('yarn.lock')) return { name: 'yarn', add: ['yarn', 'add', '-D', '-E'] };
  if (has('bun.lock') || has('bun.lockb')) return { name: 'bun', add: ['bun', 'add', '-d', '-E'] };
  return { name: 'npm', add: ['npm', 'install', '-D', '-E'] };
}

// The command that adds those packages as dev dependencies, as a list of words.
export const addCommand = (root, packages) => [...packageManager(root).add, ...packages.map((p) => p.spec ?? `${p.name}@${p.version}`)];

// Runs it. A project with no package.json gets a minimal one first, so the packages are
// recorded somewhere. Returns { ok, command, createdManifest }.
export function addPackages(root, packages, { run = spawnSync, stdio = 'inherit' } = {}) {
  const manifest = path.join(root, 'package.json');
  let createdManifest = false;
  if (!fs.existsSync(manifest)) {
    const name = path.basename(root).toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^[._-]+/, '') || 'project';
    fs.writeFileSync(manifest, `${JSON.stringify({ name, private: true }, null, 2)}\n`);
    createdManifest = true;
  }
  const command = addCommand(root, packages);
  const result = run(command[0], command.slice(1), { cwd: root, stdio });
  return { ok: result.status === 0, command: command.join(' '), createdManifest };
}

// What a command prints when its packages are missing: which, and how to add them.
export function missingMessage(root, command, missing) {
  return [
    `uxagent ${command}: this command needs packages that are not installed in this project:`,
    ...missing.map((p) => `  ${p.name}@${p.version}`),
    'Add them as dev dependencies:',
    `  ${addCommand(root, missing).join(' ')}`,
    'or run `npx uxagent setup --packages add`, which does the same.',
  ].join('\n');
}

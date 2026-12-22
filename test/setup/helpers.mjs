// Throwaway projects in temp folders, and `npx uxagent setup` run in them in-process.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { cli } from '../../src/setup/index.mjs';

export const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const BIN = path.join(PKG, 'bin/uxagent.mjs');
export const manifest = JSON.parse(fs.readFileSync(path.join(PKG, 'agents/manifest.json'), 'utf8'));

export function tempRepo(files = {}) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-setup-')));
  for (const [rel, content] of Object.entries(files)) write(root, rel, content);
  return root;
}

export function write(root, rel, content) {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

export const read = (root, rel) => fs.readFileSync(path.join(root, rel), 'utf8');
export const exists = (root, rel) => fs.existsSync(path.join(root, rel));
export const readJson = (root, rel) => JSON.parse(read(root, rel));
export const remove = (root, rel) => fs.rmSync(path.join(root, rel), { recursive: true });

export function setConfig(root, mutate) {
  const config = readJson(root, '.uxagent/config.json');
  mutate(config);
  write(root, '.uxagent/config.json', `${JSON.stringify(config, null, 2)}\n`);
}

export function setLock(root, mutate) {
  const lock = readJson(root, '.uxagent/lock.json');
  mutate(lock);
  write(root, '.uxagent/lock.json', JSON.stringify(lock));
}

// Every file in the repo with its content, for comparing two states. `skip` names folders
// at the top to leave unread: `.git` after a commit, because git's own maintenance then
// runs in the background, and its files can go while they are being read.
export function snapshot(root, { skip = [] } = {}) {
  const out = {};
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (dir === root && skip.includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) out[path.relative(root, full)] = '-> link';
      else if (entry.isDirectory()) walk(full);
      else out[path.relative(root, full)] = fs.readFileSync(full, 'utf8');
    }
  };
  walk(root);
  return out;
}

// Runs `npx uxagent setup <args>` in `root`, with no terminal unless `typed` gives the
// lines a person types. uxagent itself is linked into the project first, as after `npm
// install -D uxagent` (`uxagent: false` leaves it out, as on a bare `npx uxagent setup`).
// `packages` answers the packages question up front (a temp project has none of the
// others installed), and `git` the question about starting a repository, on a first run;
// pass null to leave either open. `starter` answers the starter question the same way, on
// a first run, and `starters` is the folder of starters setup reads instead of the
// package's. Returns { code, out, err, spawned }.
// `fetch` stands in for the network: by default every download fails, as if offline.
export const OFFLINE = async () => { throw Object.assign(new Error('offline'), { cause: { code: 'ENOTFOUND' } }); };
export async function setup(root, args = [], { packages = 'skip', git = 'skip', starter = 'none', starters, uxagent = true, typed = null, spawn, fetch = OFFLINE } = {}) {
  if (uxagent) linkPackages(root, ['uxagent']);
  const firstRun = !fs.existsSync(path.join(root, '.uxagent/config.json')) && !args.some((arg) => ['--check', '--status', '--help', '--reset', '--git'].includes(arg));
  const out = [];
  const err = [];
  const spawned = [];
  const input = new PassThrough();
  const output = new PassThrough();
  output.on('data', (chunk) => out.push(String(chunk).replace(/\n$/, '')));
  if (typed) input.end(typed.map((line) => `${line}\n`).join(''));
  const answerStarter = starter && firstRun && !args.includes('--starter');
  const code = await cli([...(packages ? ['--packages', packages] : []), ...(git && firstRun ? ['--git', git] : []), ...(answerStarter ? ['--starter', starter] : []), ...args], {
    cwd: root,
    ...(starters ? { starters } : {}),
    fetch,
    log: (line = '') => out.push(line),
    error: (line = '') => err.push(line),
    input,
    output,
    interactive: typed !== null,
    spawn: (command, commandArgs, options) => {
      spawned.push([command, ...commandArgs].join(' '));
      return spawn ? spawn(command, commandArgs, options) : { status: 1 };
    },
  });
  return { code, out: out.join('\n'), err: err.join('\n'), spawned };
}

// A Production install in a temp folder, ready for an update test.
export async function installed(files = {}, args = ['--mode', 'production']) {
  const root = tempRepo(files);
  const result = await setup(root, args);
  if (result.code !== 0) throw new Error(`setup failed (${result.code}):\n${result.out}\n${result.err}`);
  return root;
}

// Stands in for `npm install`: links uxagent and the packages its scripts need into the
// project's node_modules, from this checkout.
export function linkPackages(root, names = ['uxagent', ...manifest.skills.flatMap((s) => Object.keys(s.requires ?? {}))]) {
  fs.mkdirSync(path.join(root, 'node_modules'), { recursive: true });
  for (const name of names) {
    const target = name === 'uxagent' ? PKG : path.join(PKG, 'node_modules', name);
    if (!fs.existsSync(path.join(root, 'node_modules', name))) fs.symlinkSync(target, path.join(root, 'node_modules', name), 'dir');
  }
}

// Stands in for `npm install uxagent` more closely: a real copy of the package in the
// project's node_modules, with none of this checkout's own node_modules beside it, so a
// script in it finds only the packages the project has. Returns the path of its `bin`.
export function installCopy(root) {
  const to = path.join(root, 'node_modules/uxagent');
  fs.rmSync(to, { recursive: true, force: true }); // a link `setup()` made
  const pkg = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8'));
  // `files` also leaves things out (`!starters/*/figma`): copy what it names, without those.
  const included = pkg.files.filter((file) => file !== 'README.md' && !file.startsWith('!'));
  const left = pkg.files.filter((file) => file.startsWith('!')).map((file) => new RegExp(`^${file.slice(1).replaceAll('*', '[^/]+')}(/|$)`));
  const shipped = (src) => !left.some((re) => re.test(path.relative(PKG, src).replaceAll(path.sep, '/')));
  for (const rel of ['package.json', ...included]) {
    fs.cpSync(path.join(PKG, rel), path.join(to, rel), { recursive: true, filter: shipped });
  }
  return path.join(to, 'bin/uxagent.mjs');
}

// Makes the project's uxagent a later release: a real copy of the package (installCopy)
// with its version raised and a change-log entry for that version. `changed` is the
// entry's `changed`; `edit(pkgDir)` changes files of the copy, as the release would have.
// Returns a runner for its `bin`: run(...args) -> { code, out, err }.
export function laterRelease(root, version, changed = {}, edit = () => {}) {
  const bin = installCopy(root);
  const pkg = path.dirname(path.dirname(bin));
  const manifest = JSON.parse(fs.readFileSync(path.join(pkg, 'package.json'), 'utf8'));
  const earlier = JSON.parse(fs.readFileSync(path.join(pkg, `changes/${manifest.version}.json`), 'utf8'));
  fs.writeFileSync(path.join(pkg, 'package.json'), JSON.stringify({ ...manifest, version }));
  fs.writeFileSync(path.join(pkg, `changes/${version}.json`), JSON.stringify({ version, previous: manifest.version, state: earlier.state, changed }));
  edit(pkg);
  return (...args) => {
    const result = spawnSync(process.execPath, [bin, ...args], { cwd: root, encoding: 'utf8' });
    return { code: result.status, out: result.stdout, err: result.stderr };
  };
}

// The environment for running git as a person with a name and email set, or (`identity:
// false`) as one who has never told git who they are. Neither reads this machine's own
// git settings, and neither starts git's maintenance after a commit: it runs in the
// background, and its files come and go in `.git` while a test looks at the folder.
export function gitEnv({ identity = true } = {}) {
  const empty = path.join(os.tmpdir(), 'uxagent-test-empty-gitconfig');
  if (!fs.existsSync(empty)) fs.writeFileSync(empty, '');
  const settings = [['maintenance.auto', 'false'], ...(identity ? [] : [['user.useConfigOnly', 'true']])];
  const config = Object.fromEntries(settings.flatMap(([key, value], i) => [[`GIT_CONFIG_KEY_${i}`, key], [`GIT_CONFIG_VALUE_${i}`, value]]));
  const who = identity
    ? { GIT_AUTHOR_NAME: 'Test', GIT_AUTHOR_EMAIL: 'test@example.com', GIT_COMMITTER_NAME: 'Test', GIT_COMMITTER_EMAIL: 'test@example.com' }
    : {};
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  return { ...env, GIT_CONFIG_GLOBAL: empty, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_COUNT: String(settings.length), ...config, ...who };
}

// A `spawn` for setup that runs git for real and nothing else (no package is installed).
export const realGit = (options = {}) => (command, args, spawnOptions) => (command === 'git'
  ? spawnSync('git', args, { ...spawnOptions, env: gitEnv(options) })
  : { status: 1 });

// git in a temp project, for looking at what a run left: { ok, out }.
export function git(root, ...args) {
  const result = spawnSync('git', args, { cwd: root, encoding: 'utf8', env: gitEnv() });
  return { ok: result.status === 0, out: result.stdout.trim() };
}

// Updating a project: what an update replaces, what it stops on, and what it never does.
// An update rewrites `.uxagent/.library/` and asks nothing. It merges nothing, leaves no
// conflict markers, keeps no saved versions, and does not care what is committed. These
// tests build real git repositories in temp folders, to show what an update leaves for
// git to show.
//
// The package cannot ship a second version of itself to a test, so "uxagent changed this
// file" is staged the other way round: the project's file and its lock entry are rewound
// to an older text (`older`), which makes the package's real file the newer version.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { loadConfig } from '../../src/config/load.mjs';
import * as lockModule from '../../src/setup/lock.mjs';
import { plan } from '../../src/setup/plan.mjs';
import { VERSION, blobHash, matches, withEndingsOf } from '../../src/setup/reference.mjs';
import { BIN, PKG, exists, installed, linkPackages, read, readJson, remove, setLock, setup, snapshot as everything, write } from './helpers.mjs';

// Git as these tests and the code under test both see it: no settings from this machine.
process.env.GIT_CONFIG_GLOBAL = os.devNull;
process.env.GIT_CONFIG_NOSYSTEM = '1';

const DOC = '.uxagent/.library/context/design-system.md';
const SKILL = '.uxagent/.library/skills/design-tokens/SKILL.md';
const STUB = '.claude/skills/design-tokens/SKILL.md';
const OWN_SKILL = '.uxagent/customizations/skills/design-tokens/SKILL.md';
const LOCK = '.uxagent/lock.json';
const reference = (rel) => fs.readFileSync(path.join(PKG, rel), 'utf8');
const THEIRS = { [DOC]: reference('agents/context/design-system.md'), [SKILL]: reference('agents/skills/design-tokens/SKILL.md') };
const MARKERS = /^(<{7}|={7}|>{7})( |$)/m;

const git = (root, ...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
function commit(root, message = 'work') {
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '--allow-empty', '-m', message);
}
const uncommittedFiles = (root) => git(root, 'status', '--porcelain').split('\n').filter(Boolean);
// Every file of the project with its content. Git's own folder is not the project.
const snapshot = (root) => Object.fromEntries(Object.entries(everything(root)).filter(([rel]) => !rel.startsWith('.git/')));

// A Production install in its own git repository, committed.
async function project(files = {}) {
  const root = await installed(files);
  git(root, 'init', '-q', '-b', 'main');
  commit(root, 'Install uxagent');
  return root;
}

// Line `share` of the way through a text (0 to 1), and a text with some lines replaced.
const line = (text, share) => Math.floor(text.split('\n').length * share);
function withLines(text, changes) {
  const lines = text.split('\n');
  for (const [index, value] of Object.entries(changes)) lines[index] = value;
  return lines.join('\n');
}
const every = (indexes, say) => Object.fromEntries(indexes.map((i) => [i, say(i)]));

// Rewinds a library file to an older uxagent version, in which the lines at `indexes` said
// something else, and commits that. From then on the package's file is the newer version,
// and it differs from the old one at exactly those lines. Returns the old text.
function older(root, rel, indexes, { save = true } = {}) {
  const old = withLines(THEIRS[rel], every(indexes, (i) => `What uxagent's older version said at ${i}.`));
  write(root, rel, old);
  setLock(root, (lock) => { lock.library[rel] = { ref: blobHash(old) }; });
  if (save) commit(root, 'As installed from the older uxagent');
  return old;
}

// The person's change: some lines of the project's file replaced, and committed.
function edit(root, rel, indexes, { save = true } = {}) {
  const mine = withLines(read(root, rel), every(indexes, (i) => `My own change at ${i}.`));
  write(root, rel, mine);
  if (save) commit(root, 'My edit');
  return mine;
}

const far = (text) => [0.1, 0.3, 0.5, 0.7, 0.9].map((share) => line(text, share));

// ---------------------------------------------------------------------------------------
// An untouched library, and an edited one.

test('untouched: a library file is replaced with the new version, and git shows the update as one diff', async () => {
  const root = await project();
  older(root, SKILL, [line(THEIRS[SKILL], 0.5)]);
  older(root, DOC, [line(THEIRS[DOC], 0.5)]);
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.match(out, /^ {2}Updated \.uxagent\/\.library\/skills\/design-tokens\/SKILL\.md$/m);
  assert.match(out, /^ {2}Updated \.uxagent\/\.library\/context\/design-system\.md$/m);
  assert.doesNotMatch(out, /Merged|Question:/);
  assert.equal(read(root, SKILL), THEIRS[SKILL]);
  assert.equal(read(root, DOC), THEIRS[DOC]);
  assert.deepEqual(readJson(root, LOCK).library[SKILL], { ref: blobHash(THEIRS[SKILL]) });
  assert.ok(!exists(root, '.uxagent/base'), 'no older version is saved anywhere');
  // What the update did is one ordinary diff, and git undoes it.
  assert.deepEqual(uncommittedFiles(root), [' M .uxagent/.library/context/design-system.md', ' M .uxagent/.library/skills/design-tokens/SKILL.md', ' M .uxagent/lock.json']);
});

test('an update asks nothing: with no terminal it runs to the end and exits 0', async () => {
  const root = await project();
  older(root, SKILL, far(THEIRS[SKILL]));
  setLock(root, (lock) => { lock.uxagent = '0.0.1'; });
  commit(root);
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.match(out, new RegExp(`^uxagent setup: updated from uxagent 0\\.0\\.1 to ${VERSION.replace(/\./g, '\\.')}\\.$`, 'm'));
  assert.doesNotMatch(out, /Question:|Answer with:/);
  assert.equal(read(root, SKILL), THEIRS[SKILL]);
  assert.equal((await setup(root, ['--check'])).code, 0);
});

test('edited: an update merges nothing into the file. Setup stops, and the file is exactly as the person left it', async () => {
  const root = await project();
  const [a, , c] = far(THEIRS[SKILL]);
  older(root, SKILL, [a]);
  const mine = edit(root, SKILL, [c]);

  // --check says what would happen and writes nothing.
  const before = snapshot(root);
  const check = await setup(root, ['--check']);
  assert.equal(check.code, 1);
  assert.match(check.out, /--check: `npx uxagent setup` would stop, having changed nothing\./);
  assert.match(check.out, /A file in \.uxagent\/\.library\/ was edited in this project\./);
  assert.deepEqual(snapshot(root), before);

  const { code, out } = await setup(root);
  assert.equal(code, 1);
  assert.match(out, /^uxagent setup: stopped before changing anything\.$/m);
  assert.match(out, /To keep the edit: `npx uxagent customize skills\/design-tokens`\./);
  assert.match(out, /To drop it: `npx uxagent setup --reset \.uxagent\/\.library\/skills\/design-tokens`\./);
  assert.doesNotMatch(out, /Merged|merge/i);
  assert.equal(read(root, SKILL), mine, 'uxagent\'s change is not merged in, and the edit is not lost');
  assert.deepEqual(snapshot(root), before);
  assert.deepEqual(uncommittedFiles(root), [], 'git has nothing to show: nothing was written');

  // Dropping the edit lets the update through.
  assert.equal((await setup(root, ['--reset', '.uxagent/.library/skills/design-tokens'])).code, 0);
  assert.equal((await setup(root)).code, 0);
  assert.equal(read(root, SKILL), THEIRS[SKILL]);
  assert.equal((await setup(root, ['--check'])).code, 0);
});

test('the person and uxagent changed the same lines: no conflict markers, in the file or anywhere else', async () => {
  const root = await project();
  const spots = far(THEIRS[SKILL]);
  older(root, SKILL, spots);
  const mine = edit(root, SKILL, spots);
  const { code, out } = await setup(root);
  assert.equal(code, 1);
  assert.equal(read(root, SKILL), mine);
  assert.doesNotMatch(read(root, SKILL), MARKERS);
  assert.doesNotMatch(out, /conflict/i);
  for (const [rel, text] of Object.entries(snapshot(root))) assert.doesNotMatch(text, /^<{7} your version|^>{7} uxagent /m, rel);
  // However much or little of uxagent's version is left in the file, the answer is the same.
  write(root, SKILL, 'Rewritten from top to bottom.\n');
  commit(root);
  assert.equal((await setup(root)).code, 1);
  assert.equal(read(root, SKILL), 'Rewritten from top to bottom.\n');
  assert.deepEqual(plan(loadConfig({ root })).edited, [{ path: SKILL, skill: 'design-tokens' }]);
});

test('untouched or not is the only thing decided about a file, and line endings do not count', () => {
  const lf = Buffer.from('one\ntwo\n');
  const crlf = Buffer.from('one\r\ntwo\r\n');
  assert.ok(matches(lf, blobHash(lf)));
  assert.ok(matches(crlf, blobHash(lf)), 'a CRLF checkout of the same text is untouched');
  assert.ok(!matches(Buffer.from('one\ntwo!\n'), blobHash(lf)));
  const binary = Buffer.from([0, 13, 10, 1]);
  assert.ok(!matches(binary, blobHash(Buffer.from([0, 10, 1]))), 'a file that is not text is compared byte for byte');
  // A replacement keeps the line endings of the file it replaces, when that file is text.
  assert.equal(withEndingsOf(crlf, Buffer.from('new\ntext\n')).toString(), 'new\r\ntext\r\n');
  assert.equal(withEndingsOf(lf, Buffer.from('new\ntext\n')).toString(), 'new\ntext\n');
  assert.deepEqual(withEndingsOf(crlf, binary), binary);
  // The states, the thresholds between them, and what was settled per file are gone.
  for (const gone of ['classify', 'MIN_REMAINING', 'MAX_CONFLICTS']) assert.ok(!(gone in lockModule), gone);
  assert.deepEqual(Object.keys(lockModule.readLock(os.tmpdir())).sort(), ['blocks', 'generated', 'library', 'retired', 'seeded', 'uxagent']);
});

// ---------------------------------------------------------------------------------------
// The project's own version of a skill.

test('customized: the project\'s own version of a skill is never written, and everything points at it', async () => {
  const root = await project();
  // What `npx uxagent customize skills/design-tokens` leaves: the skill's folder in the
  // project's zone. That the folder is there is the whole record.
  write(root, OWN_SKILL, `${THEIRS[SKILL]}\nOur own step.\n`);
  const lockBefore = readJson(root, LOCK);
  const made = await setup(root);
  assert.equal(made.code, 0, made.out);
  // The library's file of that skill becomes a pointer to the project's.
  assert.equal(read(root, SKILL), 'This project has its own version of the `design-tokens` skill. Read [`.uxagent/customizations/skills/design-tokens/SKILL.md`](../../../customizations/skills/design-tokens/SKILL.md) instead of this file.\n\n'
    + 'Written by `npx uxagent setup`. To go back to uxagent\'s version: `npx uxagent customize skills/design-tokens --remove`.\n');
  assert.ok(exists(root, path.join(path.dirname(SKILL), '../../../customizations/skills/design-tokens/SKILL.md')), 'the pointer\'s link resolves');
  // So do the stubs and the routing table.
  for (const dir of ['.claude', '.cursor', '.agents']) {
    assert.match(read(root, `${dir}/skills/design-tokens/SKILL.md`), /Read and follow `\.uxagent\/customizations\/skills\/design-tokens\/SKILL\.md`\./, dir);
  }
  assert.match(read(root, 'AGENTS.md'), /`\.uxagent\/customizations\/skills\/design-tokens\/SKILL\.md`/);
  assert.doesNotMatch(read(root, 'AGENTS.md'), /`\.uxagent\/\.library\/skills\/design-tokens\/SKILL\.md`/);
  assert.match(read(root, 'AGENTS.md'), /`\.uxagent\/\.library\/skills\/design-validator\/SKILL\.md`/, 'other skills are still the library\'s');
  // Nothing about it is in the lock but the pointer setup wrote.
  const lock = readJson(root, LOCK);
  assert.deepEqual(Object.keys(lock.library), Object.keys(lockBefore.library));
  assert.ok(!JSON.stringify(lock).includes('customizations/skills'));
  commit(root, 'Customize design-tokens');

  // An update: uxagent's version of the skill changed. The project's is not written, and
  // nothing is merged into it.
  setLock(root, (l) => { l.uxagent = '0.0.1'; });
  older(root, DOC, [line(THEIRS[DOC], 0.5)]);
  const mine = read(root, OWN_SKILL);
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.equal(read(root, OWN_SKILL), mine);
  assert.equal(read(root, DOC), THEIRS[DOC], 'the rest of the library is updated');
  assert.doesNotMatch(out, /customizations\/skills\/design-tokens\/SKILL\.md$/m);

  // Without the folder, the skill is uxagent's again.
  remove(root, '.uxagent/customizations/skills/design-tokens');
  const back = await setup(root);
  assert.equal(back.code, 0, back.out);
  assert.equal(read(root, SKILL), THEIRS[SKILL]);
  assert.match(read(root, STUB), /Read and follow `\.uxagent\/\.library\/skills\/design-tokens\/SKILL\.md`\./);
  assert.equal((await setup(root, ['--check'])).code, 0);
});

test('a customized setup skill: its other documents are pointers too, and setup reads its checklist', async () => {
  const root = await project();
  const own = '.uxagent/customizations/skills/uxagent-setup';
  write(root, `${own}/SKILL.md`, reference('agents/skills/uxagent-setup/SKILL.md'));
  const extra = '| `project-own-item` | Something this project added. | agent | optional | core | | *Ask.* |';
  write(root, `${own}/checklist.md`, reference('agents/skills/uxagent-setup/checklist.md').replace(/(\| `repo-suggestions` [^\n]*\n)/, `$1${extra}\n`));
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  for (const file of ['SKILL.md', 'checklist.md']) {
    assert.match(read(root, `.uxagent/.library/skills/uxagent-setup/${file}`), new RegExp(`^This project has its own version of the \`uxagent-setup\` skill\\. Read \\[\`${own.replace(/[./]/g, '\\$&')}/${file.replace('.', '\\.')}\`\\]`));
  }
  assert.match(out, /Added 1 row to \.uxagent\/setup-status\.md: project-own-item/);
  assert.match(read(root, '.uxagent/setup-status.md'), /^\| `project-own-item` \| todo \| \| \|$/m);
});

// ---------------------------------------------------------------------------------------
// What an update does not need from git.

test('an update does not wait for a commit: uncommitted work in the files it changes is no reason to stop', async () => {
  const root = await project();
  older(root, SKILL, far(THEIRS[SKILL]), { save: false });
  setLock(root, (lock) => { lock.uxagent = '0.0.1'; });
  // Uncommitted, all of it: the rewound library file and lock, a note beside the uxagent
  // section of AGENTS.md, and a file of the person's own that was never added.
  write(root, 'AGENTS.md', `${read(root, 'AGENTS.md')}\nOur own note, not committed.\n`);
  write(root, 'src/new-file.ts', 'export {};\n');
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.doesNotMatch(out, /stopped|commit/i);
  assert.equal(read(root, SKILL), THEIRS[SKILL]);
  assert.match(read(root, 'AGENTS.md'), /Our own note, not committed\./);
  assert.equal(read(root, 'src/new-file.ts'), 'export {};\n');
});

test('a project in a subfolder of a repository is updated like any other', async () => {
  const repo = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-mono-')));
  const root = path.join(repo, 'apps/web');
  fs.mkdirSync(root, { recursive: true });
  assert.equal((await setup(root, ['--mode', 'production'])).code, 0);
  git(repo, 'init', '-q', '-b', 'main');
  commit(repo, 'Install');
  const [a, , c] = far(THEIRS[SKILL]);
  older(root, SKILL, [a], { save: false });
  commit(repo);
  assert.equal((await setup(root)).code, 0);
  assert.equal(read(root, SKILL), THEIRS[SKILL]);
  assert.deepEqual(uncommittedFiles(repo), [' M apps/web/.uxagent/.library/skills/design-tokens/SKILL.md', ' M apps/web/.uxagent/lock.json']);
  // An edit stops it there as anywhere, committed or not.
  commit(repo);
  const mine = edit(root, SKILL, [c], { save: false });
  assert.equal((await setup(root)).code, 1);
  assert.equal(read(root, SKILL), mine);
  assert.deepEqual(readdirNames(repo), ['.git', 'apps'], 'nothing is written above the project');
});
const readdirNames = (dir) => fs.readdirSync(dir).sort();

test('in a folder that is not a git repository, an update does the same', async () => {
  const root = await installed();
  const [a, , c] = far(THEIRS[SKILL]);
  write(root, DOC, 'older\n');
  setLock(root, (lock) => { lock.library[DOC].ref = blobHash('older\n'); });
  const updated = await setup(root);
  assert.equal(updated.code, 0, updated.out);
  assert.equal(read(root, DOC), THEIRS[DOC], 'an untouched file is replaced');

  const old = withLines(THEIRS[SKILL], { [a]: 'older' });
  const mine = withLines(old, { [c]: 'mine' });
  write(root, SKILL, mine);
  setLock(root, (lock) => { lock.library[SKILL].ref = blobHash(old); });
  const { code, out } = await setup(root);
  assert.equal(code, 1);
  assert.equal(read(root, SKILL), mine, 'an edited file stops the run');
  assert.match(out, /stopped before changing anything/);
  assert.ok(!exists(root, '.uxagent/base'));
});

// ---------------------------------------------------------------------------------------
// Files that come and go.

test('a library file the person deleted is put back, and the report says it was missing', async () => {
  const root = await project();
  remove(root, SKILL);
  commit(root, 'Delete a skill file');
  const check = await setup(root, ['--check']);
  assert.equal(check.code, 1);
  assert.match(check.out, /^ {2}Would put back \.uxagent\/\.library\/skills\/design-tokens\/SKILL\.md, which was missing$/m);
  const { out } = await setup(root);
  assert.match(out, /^ {2}Put back \.uxagent\/\.library\/skills\/design-tokens\/SKILL\.md, which was missing$/m);
  assert.equal(read(root, SKILL), THEIRS[SKILL]);
  assert.deepEqual(uncommittedFiles(root), ['?? .uxagent/.library/skills/design-tokens/'], 'git shows it, and can remove it again');
});

test('a file uxagent no longer ships is removed when untouched, and kept when it was changed', async () => {
  const root = await project();
  const gone = '.uxagent/.library/skills/design-tokens/dropped.md';
  const kept = '.uxagent/.library/skills/design-tokens/dropped-but-mine.md';
  write(root, gone, 'A file an older uxagent shipped.\n');
  write(root, kept, 'A file an older uxagent shipped.\nWith our notes in it.\n');
  setLock(root, (lock) => {
    lock.library[gone] = { ref: blobHash('A file an older uxagent shipped.\n') };
    lock.library[kept] = { ref: blobHash('A file an older uxagent shipped.\n') };
  });
  commit(root);
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.ok(!exists(root, gone));
  assert.match(out, /^ {2}Removed \.uxagent\/\.library\/skills\/design-tokens\/dropped\.md$/m);
  assert.equal(read(root, kept), 'A file an older uxagent shipped.\nWith our notes in it.\n');
  assert.match(out, /dropped-but-mine\.md: uxagent no longer installs it .* but it was changed here, so it was not deleted\./);
  assert.deepEqual(uncommittedFiles(root), [' D .uxagent/.library/skills/design-tokens/dropped.md', ' M .uxagent/lock.json']);
  assert.equal((await setup(root, ['--check'])).code, 0);
});

test('a file uxagent starts to ship where the project has its own of that name is not touched', async () => {
  const root = await project();
  // As if this file were new in the installed version: the lock has never heard of it.
  write(root, DOC, 'Our own design-system.md, from before uxagent had one.\n');
  setLock(root, (lock) => { delete lock.library[DOC]; });
  commit(root);
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.equal(read(root, DOC), 'Our own design-system.md, from before uxagent had one.\n');
  assert.match(out, /^Left alone:\n {2}\.uxagent\/\.library\/context\/design-system\.md: it was already here and uxagent did not write it\.$/m);
  assert.ok(!(DOC in readJson(root, LOCK).library));
});

test('a project set up before the library had its own folder: what setup copied into .uxagent/ then is cleared away', async () => {
  const root = await project();
  // As that layout left it: skills, scripts, and docs straight under .uxagent/, recorded
  // under `copied`, with a file the project changed among them and its learned context.
  const old = {
    '.uxagent/skills/design-tokens/SKILL.md': 'The skill, as copied.\n',
    '.uxagent/scripts/design-tokens/index.mjs': '// the script, as copied\n',
    '.uxagent/context/design-system.md': 'The doc, as copied.\n',
  };
  for (const [rel, text] of Object.entries(old)) write(root, rel, text);
  write(root, '.uxagent/scripts/design-tokens/units.mjs', '// changed in the project\n');
  write(root, '.uxagent/context/learned/codebase/ports.md', 'Port 5173.\n');
  setLock(root, (lock) => {
    lock.copied = Object.fromEntries(Object.entries(old).map(([rel, text]) => [rel, { ref: blobHash(text) }]));
    lock.copied['.uxagent/scripts/design-tokens/units.mjs'] = { ref: blobHash('// as copied\n') };
  });
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  for (const rel of Object.keys(old)) assert.ok(!exists(root, rel), rel);
  assert.equal(read(root, '.uxagent/scripts/design-tokens/units.mjs'), '// changed in the project\n');
  assert.match(out, /units\.mjs: uxagent no longer installs it .* but it was changed here, so it was not deleted\./);
  assert.equal(read(root, '.uxagent/context/learned/codebase/ports.md'), 'Port 5173.\n', 'what the project wrote is the project\'s to move');
  assert.ok(!('copied' in readJson(root, LOCK)));
  assert.equal((await setup(root, ['--check'])).code, 0);
});

// ---------------------------------------------------------------------------------------
// After the package is updated, and before setup has run.

const run = (cwd, ...args) => {
  const result = spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8' });
  return { code: result.status, out: result.stdout, err: result.stderr };
};
const NOTICE = new RegExp(`^uxagent: uxagent ${VERSION.replace(/\./g, '\\.')} is installed, but this project's skills and docs are from 0\\.0\\.1\\. Scripts are already the new version\\. Run \`npx uxagent setup\` to finish the update\\.\n$`);

test('any command says, in one line on stderr, when the installed uxagent is not the one that set the project up', async () => {
  const root = await installed();
  linkPackages(root);
  const quiet = run(root, 'design-export', '--list');
  assert.equal(quiet.code, 0, quiet.err);
  assert.equal(quiet.err, '', 'up to date: nothing');

  // Another version in the lock: the scripts are the installed version's already, and the
  // skills and docs are not, whether or not a file of them differs.
  setLock(root, (lock) => { lock.uxagent = '0.0.1'; });
  const noticed = run(path.join(root, 'design-system'), 'design-export', '--list');
  assert.equal(noticed.code, 0);
  assert.match(noticed.err, NOTICE);
  assert.equal(noticed.out, quiet.out, 'what the command prints is untouched');
  // `setup --check` says the same with its exit code, until setup has run.
  assert.equal((await setup(root, ['--check'])).code, 1);

  // The same version with a file that differs is a project somebody edited: no notice.
  setLock(root, (lock) => { lock.uxagent = VERSION; });
  write(root, SKILL, 'edited\n');
  assert.equal(run(root, 'design-export', '--list').err, '');
});

test('the notice is not printed for setup, and never gets in a command\'s way', async () => {
  const root = await installed();
  linkPackages(root);
  setLock(root, (lock) => { lock.uxagent = '0.0.1'; });
  for (const args of [['setup', '--check'], ['setup', '--status'], ['setup', '--help'], ['--help'], ['--version']]) {
    assert.equal(run(root, ...args).err, '', args.join(' '));
  }
  assert.match(run(root, 'design-export', '--list').err, NOTICE);

  // Running setup is what makes it go away.
  assert.equal(run(root, 'setup', '--packages', 'skip').code, 0);
  assert.equal(run(root, 'design-export', '--list').err, '');
  assert.equal(run(root, 'setup', '--check').code, 0);

  // A lock that cannot be read costs the command nothing.
  const good = run(root, 'design-export', '--list');
  write(root, LOCK, '{ this is not json');
  const broken = run(root, 'design-export', '--list');
  assert.equal(broken.code, 0);
  assert.equal(broken.err, '');
  assert.equal(broken.out, good.out);
});

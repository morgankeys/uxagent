// Updating a project whose copied files were changed: what is replaced, what is merged,
// what gets conflict markers, and what is never written. These tests build real git
// repositories in temp folders, because an update goes through git.
//
// The package cannot ship a second version of itself to a test, so "uxagent changed this
// file" is staged the other way round: the project's copy and its lock entry are rewound
// to an older text (`older`), which makes the package's real file the newer version.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { loadConfig } from '../../src/config/load.mjs';
import { MAX_CONFLICTS, MIN_REMAINING, classify } from '../../src/setup/lock.mjs';
import { hasMarkers, matches, remaining } from '../../src/setup/merge.mjs';
import { plan } from '../../src/setup/plan.mjs';
import { VERSION, blobHash } from '../../src/setup/reference.mjs';
import { BIN, PKG, exists, installed, linkPackages, read, readJson, remove, setConfig, setLock, setup, snapshot as everything, write } from './helpers.mjs';

// Git as these tests and the code under test both see it: no settings from this machine.
process.env.GIT_CONFIG_GLOBAL = os.devNull;
process.env.GIT_CONFIG_NOSYSTEM = '1';

const SCRIPT = '.uxagent/scripts/design-tokens/tokens.mjs';
const SKILL = '.uxagent/skills/design-tokens/SKILL.md';
const STUB = '.claude/skills/design-tokens/SKILL.md';
const LOCK = '.uxagent/lock.json';
const reference = (rel) => fs.readFileSync(path.join(PKG, rel), 'utf8');
const THEIRS = { [SCRIPT]: reference('scripts/design-tokens/tokens.mjs'), [SKILL]: reference('agents/skills/design-tokens/SKILL.md') };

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

// Rewinds a copied file to an older uxagent version, in which the lines at `indexes` said
// something else, and commits that. From then on the package's file is the newer version,
// and it differs from the old one at exactly those lines. Returns the old text.
function older(root, rel, indexes, { save = true } = {}) {
  const old = withLines(THEIRS[rel], every(indexes, (i) => `// what uxagent's older version said at ${i}`));
  write(root, rel, old);
  // Nothing was decided against the newer version yet, so `settled` does not carry over.
  setLock(root, (lock) => {
    const { settled, ...entry } = lock.copied[rel];
    lock.copied[rel] = { ...entry, ref: blobHash(old) };
  });
  if (save) commit(root, 'As installed from the older uxagent');
  return old;
}

// The person's change: some lines of the project's file replaced, and committed.
function edit(root, rel, indexes, { save = true } = {}) {
  const mine = withLines(read(root, rel), every(indexes, (i) => `// my own change at ${i}`));
  write(root, rel, mine);
  if (save) commit(root, 'My edit');
  return mine;
}

const far = (text) => [0.1, 0.3, 0.5, 0.7, 0.9].map((share) => line(text, share));

// ---------------------------------------------------------------------------------------
// The three states.

test('stock: an untouched file is replaced with the new version, and nothing is merged', async () => {
  const root = await project();
  older(root, SCRIPT, [line(THEIRS[SCRIPT], 0.5)]);
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.match(out, /^ {2}Updated \.uxagent\/scripts\/design-tokens\/tokens\.mjs$/m);
  assert.doesNotMatch(out, /Merged|Left alone, because/);
  assert.equal(read(root, SCRIPT), THEIRS[SCRIPT]);
  assert.deepEqual(readJson(root, LOCK).copied[SCRIPT], { ref: blobHash(THEIRS[SCRIPT]) });
  assert.ok(!exists(root, '.uxagent/base'), 'an untouched file needs no saved base');
  // What the update did is one ordinary diff, and git undoes it.
  assert.deepEqual(uncommittedFiles(root), [' M .uxagent/lock.json', ' M .uxagent/scripts/design-tokens/tokens.mjs']);
});

test('edited: uxagent\'s changes are merged in, the edit is kept, and git can undo it', async () => {
  const root = await project();
  const [a, , c] = far(THEIRS[SCRIPT]);
  older(root, SCRIPT, [a]);
  const mine = edit(root, SCRIPT, [c]);

  // --check says what would happen and writes nothing.
  const before = snapshot(root);
  const check = await setup(root, ['--check']);
  assert.equal(check.code, 1);
  assert.match(check.out, /^Modified vs source: 1 file\n {2}\.uxagent\/scripts\/design-tokens\/tokens\.mjs {2}\(edited; uxagent's version has changed since, and a merge would be clean; undecided\)$/m);
  assert.match(check.out, /^ {2}One is undecided\. `npx uxagent setup` asks what to do with it: merge uxagent's changes in, keep yours, or overwrite\. Without a terminal: `--modified <merge\|keep\|overwrite>`\.$/m);
  assert.deepEqual(snapshot(root), before);

  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.match(out, /^Merged uxagent's changes into a file that was edited in this project\. The edits are still there:\n {2}\.uxagent\/scripts\/design-tokens\/tokens\.mjs\n {2}Look at each one before you commit it: `git diff <file>`/m);
  assert.match(out, /^Nothing is committed yet\. Review the update with `git status` and `git diff`, then commit it\.$/m);
  assert.match(out, /^ {2}To back out, discard all of its changes together with git, \.uxagent\/lock\.json included\./m);
  assert.match(out, /^When you are done, run `npx uxagent setup --check`\. It lists what is still open/m);
  // Both changes are in the file: uxagent's new line, and the person's.
  const merged = withLines(THEIRS[SCRIPT], { [c]: `// my own change at ${c}` });
  assert.equal(read(root, SCRIPT), merged);
  // The file is now based on the new reference copy, which is saved for the next merge.
  const ref = blobHash(THEIRS[SCRIPT]);
  assert.deepEqual(readJson(root, LOCK).copied[SCRIPT], { ref, settled: ref });
  assert.equal(read(root, `.uxagent/base/${ref}`), THEIRS[SCRIPT]);
  assert.match(out, /Saved the uxagent version that 1 changed file started from, in \.uxagent\/base\//);
  const settled = await setup(root, ['--check']);
  assert.equal(settled.code, 0, settled.out);
  assert.match(settled.out, /tokens\.mjs {2}\(edited\)/);
  assert.doesNotMatch(settled.out, /What changed in uxagent's version/);

  // Undo: everything the update wrote is uncommitted, and git puts it back.
  git(root, 'checkout', '--', '.');
  git(root, 'clean', '-fdq');
  assert.equal(read(root, SCRIPT), mine);
  assert.deepEqual(snapshot(root), before);
});

test('edited, twice: the second update merges against the base the first one saved', async () => {
  const root = await project();
  const [a, b, c] = far(THEIRS[SCRIPT]);
  older(root, SCRIPT, [a]);
  edit(root, SCRIPT, [c]);
  await setup(root);
  commit(root, 'Update uxagent');

  // The next uxagent version changes another line. The version in between was never a
  // file in this project, so git does not have it: only .uxagent/base/ does.
  const between = withLines(THEIRS[SCRIPT], { [b]: '// what the version in between said' });
  const mine = withLines(between, { [c]: `// my own change at ${c}` });
  write(root, SCRIPT, mine);
  remove(root, `.uxagent/base/${blobHash(THEIRS[SCRIPT])}`);
  write(root, `.uxagent/base/${blobHash(between)}`, between);
  setLock(root, (lock) => { lock.copied[SCRIPT] = { ref: blobHash(between), settled: blobHash(between) }; });
  commit(root, 'As it would be after the first update');

  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.match(out, /^Merged uxagent's changes into a file/m);
  assert.equal(read(root, SCRIPT), withLines(THEIRS[SCRIPT], { [c]: `// my own change at ${c}` }));
  // The old base is dropped and the new one kept.
  assert.deepEqual(fs.readdirSync(path.join(root, '.uxagent/base')), [blobHash(THEIRS[SCRIPT])]);
  assert.match(out, /Removed 1 saved version from \.uxagent\/base\/ that is no longer needed/);
});

test('adapted: a declared file is never written, and setup shows what changed in uxagent\'s version', async () => {
  const root = await project();
  const [a, , c] = far(THEIRS[SCRIPT]);
  const old = older(root, SCRIPT, [a]);
  assert.equal((await setup(root, ['--adapted', SCRIPT])).code, 0);
  const mine = edit(root, SCRIPT, [c]);

  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.equal(read(root, SCRIPT), mine, 'never written');
  assert.match(out, /^ {2}\.uxagent\/scripts\/design-tokens\/tokens\.mjs {2}\(marked as adapted; uxagent's version has changed since\)$/m);
  // What changed upstream, as a diff from the version the file started from.
  assert.match(out, /^What changed in uxagent's version of that file, since the version it started from:\n {2}\.uxagent\/scripts\/design-tokens\/tokens\.mjs {2}\(1 line added, 1 removed\)\n {4}@@ /m);
  assert.ok(out.includes(`    -// what uxagent's older version said at ${a}`));
  assert.ok(out.includes(`    +${THEIRS[SCRIPT].split('\n')[a]}`));
  assert.match(out, /^ {2}Bring what you want from these changes into each file by hand\. Then record it, so setup stops showing them:\n {4}npx uxagent setup --merged <file>$/m);
  // The command it gives for the whole diff works: the base was saved.
  const whole = /To see it again: `git diff --no-index (\S+) (\S+)`/.exec(out);
  assert.ok(whole, out);
  assert.equal(read(root, whole[1]), old);
  assert.equal(fs.readFileSync(path.resolve(root, whole[2]), 'utf8'), THEIRS[SCRIPT]);
  assert.deepEqual(readJson(root, LOCK).copied[SCRIPT], { ref: blobHash(old), state: 'adapted' }, 'the lock still names the version it started from');

  // It is shown on every run, and is not a change, until the person says it is dealt with.
  const again = await setup(root, ['--check']);
  assert.equal(again.code, 0, again.out);
  assert.match(again.out, /What changed in uxagent's version of that file/);
});

// ---------------------------------------------------------------------------------------
// "I brought it across": --merged.

test('--merged records that a file is now based on the new version, so the change is not shown again', async () => {
  const root = await project();
  const [a, , c] = far(THEIRS[SCRIPT]);
  older(root, SCRIPT, [a]);
  await setup(root, ['--adapted', SCRIPT]);
  const mine = edit(root, SCRIPT, [c]);
  await setup(root);

  const { code, out } = await setup(root, ['--merged', SCRIPT]);
  assert.equal(code, 0, out);
  assert.match(out, new RegExp(`--merged: recorded\\. Now based on uxagent ${VERSION.replaceAll('.', '\\.')}'s version:\\n {2}\\.uxagent/scripts/design-tokens/tokens\\.mjs`));
  assert.match(out, /Setup took your word for it and did not read the file\./);
  assert.equal(read(root, SCRIPT), mine, 'the file itself is not touched');
  const ref = blobHash(THEIRS[SCRIPT]);
  assert.deepEqual(readJson(root, LOCK).copied[SCRIPT], { ref, state: 'adapted' }, 'still adapted, now from the new version');
  assert.deepEqual(fs.readdirSync(path.join(root, '.uxagent/base')), [ref], 'the new base replaces the old one');

  const check = await setup(root, ['--check']);
  assert.equal(check.code, 0, check.out);
  assert.match(check.out, /tokens\.mjs {2}\(marked as adapted\)$/m);
  assert.doesNotMatch(check.out, /has changed since|What changed in uxagent's version/);
  // Said twice, it has nothing more to record.
  const twice = await setup(root, ['--merged', SCRIPT]);
  assert.equal(twice.code, 0);
  assert.match(twice.out, /--merged: nothing to record\./);
});

test('--merged refuses what it cannot honestly record', async () => {
  const root = await project();
  const [a, , c] = far(THEIRS[SCRIPT]);
  older(root, SCRIPT, [a]);
  const before = snapshot(root);
  for (const [args, where, message] of [
    [['--merged', STUB], 'out', /is not a file copied from the uxagent package\. `--merged` takes a copied file, or a folder of them/],
    [['--merged', 'src/app.css'], 'out', /`src\/app\.css` is not a file copied from the uxagent package/],
    [['--merged'], 'err', /--merged needs the file you brought uxagent's changes into/],
    [['--merged', SCRIPT, '--check'], 'err', /Use one of --check, --status, --reset, --adapted, and --merged at a time/],
  ]) {
    const result = await setup(root, args);
    assert.equal(result.code, 2, args.join(' '));
    assert.match(result[where], message);
  }
  // An untouched file is not "merged by hand": the next run simply replaces it. Recording
  // the new version for it would turn its old text into an edit to defend.
  const untouched = await setup(root, ['--merged', SCRIPT]);
  assert.equal(untouched.code, 0);
  assert.match(untouched.out, /nothing to record\.\n {2}Already up to date with uxagent \S+ version, or not changed here: \.uxagent\/scripts\/design-tokens\/tokens\.mjs/);
  const after = snapshot(root);
  assert.deepEqual(JSON.parse(after[LOCK]), JSON.parse(before[LOCK]));
  assert.deepEqual({ ...after, [LOCK]: '' }, { ...before, [LOCK]: '' });

  // A file that still has conflict markers is not done.
  edit(root, SCRIPT, [a]);
  await setup(root);
  assert.ok(hasMarkers(Buffer.from(read(root, SCRIPT))));
  const unfinished = await setup(root, ['--merged', SCRIPT]);
  assert.equal(unfinished.code, 2);
  assert.match(unfinished.out, /still has conflict markers in it\. Settle each marked place and delete the marker lines first\./);
  assert.ok(c > a);
});

// ---------------------------------------------------------------------------------------
// Conflicts.

test('a conflict: ordinary markers around both versions, the file reported, and exit code 1 until it is settled', async () => {
  const root = await project();
  const [a, b] = far(THEIRS[SCRIPT]);
  older(root, SCRIPT, [a, b]);
  edit(root, SCRIPT, [a]); // The same line uxagent changed.

  const { code, out } = await setup(root);
  assert.equal(code, 1, 'conflict markers are unfinished work');
  assert.match(out, /^Merged, with conflicts for you to settle\. You and uxagent changed the same lines:\n {2}\.uxagent\/scripts\/design-tokens\/tokens\.mjs {2}\(1 place\)\n {2}In each place, your lines come after `<<<<<<< your version` and uxagent's after `=======`, down to `>>>>>>> uxagent <version>`\.$/m);
  assert.match(out, /a script with markers in it does not run/);
  const text = read(root, SCRIPT);
  const theirLine = THEIRS[SCRIPT].split('\n')[a];
  assert.ok(text.includes(`<<<<<<< your version\n// my own change at ${a}\n=======\n${theirLine}\n>>>>>>> uxagent ${VERSION}\n`), 'both versions are in the file');
  assert.equal(text.split('\n')[b + 4], THEIRS[SCRIPT].split('\n')[b], 'the change that did not conflict is merged');
  assert.deepEqual(readJson(root, LOCK).copied[SCRIPT], { ref: blobHash(THEIRS[SCRIPT]), settled: blobHash(THEIRS[SCRIPT]) });

  // Until the markers are gone, every run says so and exits 1, and nothing merges on top.
  for (const args of [['--check'], []]) {
    const still = await setup(root, args);
    assert.equal(still.code, 1, args.join(' '));
    assert.match(still.out, /^Still to settle from an earlier update\. These files have conflict markers in them:\n {2}\.uxagent\/scripts\/design-tokens\/tokens\.mjs$/m);
  }
  assert.equal(read(root, SCRIPT), text);

  // Half tidied up is not settled: one marker line left behind still counts.
  write(root, SCRIPT, text.replace('<<<<<<< your version\n', ''));
  assert.equal((await setup(root, ['--check'])).code, 1);

  // Settled by hand: keep mine. No command is needed to say so.
  write(root, SCRIPT, withLines(THEIRS[SCRIPT], { [a]: `// my own change at ${a}` }));
  const settled = await setup(root, ['--check']);
  assert.equal(settled.code, 0, settled.out);
  assert.doesNotMatch(settled.out, /conflict/);
});

test('a file with markers from an earlier update is not merged again on top of them', async () => {
  const root = await project();
  const [a, b] = far(THEIRS[SCRIPT]);
  older(root, SCRIPT, [a]);
  edit(root, SCRIPT, [a]);
  await setup(root);
  commit(root, 'Committed with the markers still in');
  const withMarkers = read(root, SCRIPT);
  // uxagent moves on again.
  const between = withLines(THEIRS[SCRIPT], { [b]: '// what the version in between said' });
  write(root, `.uxagent/base/${blobHash(between)}`, between);
  setLock(root, (lock) => { lock.copied[SCRIPT].ref = blobHash(between); });
  commit(root);

  const { code, out } = await setup(root);
  assert.equal(code, 1);
  assert.equal(read(root, SCRIPT), withMarkers);
  assert.match(out, /tokens\.mjs {2}\(edited; uxagent's version has changed since\)\n {6}Not merged: it still has conflict markers from an earlier update\. Settle those first\./);
});

test('the person changed a line inside a region uxagent rewrote: a conflict, never a silent loss', async () => {
  const root = await project();
  const at = line(THEIRS[SCRIPT], 0.5);
  older(root, SCRIPT, [at - 2, at - 1, at, at + 1, at + 2]); // uxagent rewrote five lines
  edit(root, SCRIPT, [at]); // and the person had changed the middle one
  const { code, out } = await setup(root);
  assert.equal(code, 1);
  assert.match(out, /tokens\.mjs {2}\(1 place\)/);
  const text = read(root, SCRIPT);
  assert.ok(text.includes(`// my own change at ${at}`), 'the person\'s line is still in the file');
  assert.ok(text.indexOf('<<<<<<< your version') < text.indexOf(`// my own change at ${at}`) && text.indexOf(`// my own change at ${at}`) < text.indexOf('======='));
});

test('the person\'s change sits right beside uxagent\'s: merged, and the file is named so it gets looked at', async () => {
  const root = await project();
  const at = line(THEIRS[SCRIPT], 0.5);
  older(root, SCRIPT, [at]);
  edit(root, SCRIPT, [at + 2]);
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.match(out, /^Merged uxagent's changes into a file that was edited in this project\. The edits are still there:\n {2}\.uxagent\/scripts\/design-tokens\/tokens\.mjs$/m);
  assert.equal(read(root, SCRIPT), withLines(THEIRS[SCRIPT], { [at + 2]: `// my own change at ${at + 2}` }));
});

test('both sides made the same change: nothing to merge, and no conflict', async () => {
  const root = await project();
  const [a, b, c] = far(THEIRS[SCRIPT]);
  // The whole file already says what the new version says.
  older(root, SCRIPT, [a]);
  write(root, SCRIPT, THEIRS[SCRIPT]);
  commit(root, 'I made the same fix myself');
  const same = await setup(root);
  assert.equal(same.code, 0);
  assert.doesNotMatch(same.out, /Merged|Left alone, because|Updated \.uxagent\/scripts/);
  assert.deepEqual(readJson(root, LOCK).copied[SCRIPT], { ref: blobHash(THEIRS[SCRIPT]) });
  assert.deepEqual(uncommittedFiles(root), [' M .uxagent/lock.json']);
  commit(root);

  // One line changed the same way on both sides, and another only here.
  const old = older(root, SCRIPT, [a, b]);
  write(root, SCRIPT, withLines(old, { [a]: THEIRS[SCRIPT].split('\n')[a], [c]: '// only mine' }));
  commit(root);
  const partly = await setup(root);
  assert.equal(partly.code, 0, partly.out);
  assert.match(partly.out, /^Merged uxagent's changes into a file/m);
  assert.equal(read(root, SCRIPT), withLines(THEIRS[SCRIPT], { [c]: '// only mine' }));
});

// ---------------------------------------------------------------------------------------
// Where edited ends and adapted begins.

test('the two thresholds, at the function that decides', () => {
  const entry = { ref: 'the reference' };
  const facts = { base: true, text: true, remaining: 1 };
  assert.deepEqual(classify(entry, 'the reference'), { state: 'stock' });
  assert.deepEqual(classify(entry, 'other'), { state: 'edited' });
  assert.deepEqual(classify({ ...entry, state: 'adapted' }, 'the reference'), { state: 'adapted', why: 'declared' });
  // Half of the reference left is still an edit; under half is a rewrite.
  assert.equal(MIN_REMAINING, 0.5);
  assert.deepEqual(classify(entry, 'other', { ...facts, remaining: 0.5 }), { state: 'edited' });
  assert.deepEqual(classify(entry, 'other', { ...facts, remaining: 0.49 }), { state: 'adapted', why: 'rewritten' });
  // Three conflicts are marked in the file; four are too many.
  assert.equal(MAX_CONFLICTS, 3);
  assert.deepEqual(classify(entry, 'other', { ...facts, conflicts: 3 }), { state: 'edited' });
  assert.deepEqual(classify(entry, 'other', { ...facts, conflicts: 4 }), { state: 'adapted', why: 'conflicts' });
  // No base, not text, and a merge git cannot do.
  assert.deepEqual(classify(entry, 'other', { base: false, text: true }), { state: 'adapted', why: 'no-base' });
  assert.deepEqual(classify(entry, 'other', { ...facts, text: false }), { state: 'adapted', why: 'not-text' });
  assert.deepEqual(classify(entry, 'other', { ...facts, conflicts: null }), { state: 'adapted', why: 'unmergeable' });

  // The measure: the share of the reference's lines that are still in the file.
  const ten = Array.from({ length: 10 }, (_, i) => `const line${i} = ${i};`);
  const keep = (n) => Buffer.from([...ten.slice(0, n), ...Array.from({ length: 10 - n }, (_, i) => `let mine${i};`)].join('\n'));
  const base = Buffer.from(ten.join('\n'));
  assert.equal(remaining(base, keep(10)), 1);
  assert.equal(remaining(base, keep(5)), 0.5);
  assert.equal(remaining(base, keep(4)), 0.4);
  assert.equal(remaining(base, Buffer.from([...ten].reverse().join('\r\n'))), 1, 'order and line endings do not count');
  assert.equal(remaining(Buffer.from('}\n\n});\n'), Buffer.from('other')), 1, 'lines of only brackets say nothing either way');
  assert.equal(remaining(Buffer.from('a = 1\na = 1\n'), Buffer.from('a = 1\n')), 0.5, 'a line that was there twice has to be there twice');
});

test('three conflicts are marked in the file; four are too many, and nothing is written', async () => {
  for (const [conflicts, written] of [[MAX_CONFLICTS, true], [MAX_CONFLICTS + 1, false]]) {
    const root = await project();
    const places = far(THEIRS[SCRIPT]).slice(0, conflicts);
    older(root, SCRIPT, places);
    const mine = edit(root, SCRIPT, places);
    const recorded = readJson(root, LOCK).copied[SCRIPT];
    const { code, out } = await setup(root);
    if (written) {
      assert.equal(code, 1);
      assert.match(out, new RegExp(`tokens\\.mjs {2}\\(${conflicts} places\\)`));
      assert.equal(read(root, SCRIPT).match(/^<<<<<<< your version$/gm).length, conflicts);
    } else {
      assert.equal(code, 0, out);
      assert.equal(read(root, SCRIPT), mine, 'not written');
      assert.deepEqual(readJson(root, LOCK).copied[SCRIPT], { ...recorded, settled: blobHash(THEIRS[SCRIPT]) }, 'still based on the old version, and kept by decision');
      assert.match(out, new RegExp(`tokens\\.mjs {2}\\(edited; uxagent's version has changed since\\)\\n {6}Not merged: your changes and uxagent's overlap in ${conflicts} places\\. That is too many to mark in the file, so it is treated as rewritten here\\.`));
      assert.match(out, /What changed in uxagent's version of that file/);
      assert.match(out, new RegExp(`tokens\\.mjs {2}\\(${conflicts} lines added, ${conflicts} removed\\)`));
      // The person brings it across, says so, and the next update merges again.
      assert.equal((await setup(root, ['--merged', SCRIPT])).code, 0);
      assert.deepEqual(readJson(root, LOCK).copied[SCRIPT], { ref: blobHash(THEIRS[SCRIPT]), settled: blobHash(THEIRS[SCRIPT]) });
      assert.equal((await setup(root, ['--check'])).code, 0);
    }
  }
});

test('a file with under half of the reference left is treated as rewritten, even when a merge would be clean', async () => {
  for (const [kept, state] of [[0.55, 'edited'], [0.45, 'adapted']]) {
    const root = await project();
    const [a] = far(THEIRS[SCRIPT]);
    const old = older(root, SCRIPT, [a]);
    // Keep the first part of the file, uxagent's old line included, and rewrite the rest.
    const lines = old.split('\n');
    const cut = Math.floor(lines.length * kept);
    const mine = [...lines.slice(0, cut), ...lines.slice(cut).map((_, i) => `const rewritten${i} = ${i};`)].join('\n');
    write(root, SCRIPT, mine);
    commit(root, 'Rewrite');
    const share = remaining(Buffer.from(old), Buffer.from(mine));
    assert.ok(state === 'edited' ? share >= MIN_REMAINING : share < MIN_REMAINING, `${share}`);

    const { code, out } = await setup(root);
    assert.equal(code, 0, out);
    if (state === 'edited') {
      assert.match(out, /^Merged uxagent's changes into a file/m);
      assert.equal(read(root, SCRIPT).split('\n')[a], THEIRS[SCRIPT].split('\n')[a]);
    } else {
      assert.equal(read(root, SCRIPT), mine, 'not written');
      assert.match(out, new RegExp(`tokens\\.mjs {2}\\(rewritten here: ${Math.round(share * 100)}% of uxagent's version is left; uxagent's version has changed since\\)`));
      assert.match(out, /What changed in uxagent's version of that file/);
      assert.equal(plan(loadConfig({ root })).changed.find((c) => c.path === SCRIPT).why, 'rewritten');
    }
  }
});

// ---------------------------------------------------------------------------------------
// Finding the base.

test('a base that cannot be found: the file is not written, and setup says why and what to do', async () => {
  const root = await project();
  const [a, , c] = far(THEIRS[SCRIPT]);
  older(root, SCRIPT, [a], { save: false }); // The old version is never committed,
  const mine = edit(root, SCRIPT, [c]); // only the file with the person's edit in it.
  const recorded = readJson(root, LOCK).copied[SCRIPT];

  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.equal(read(root, SCRIPT), mine);
  assert.deepEqual(readJson(root, LOCK).copied[SCRIPT], recorded);
  // A merge was asked for and could not be done for a reason that can change, so the
  // file stays open and the next run tries again.
  assert.match(out, /tokens\.mjs {2}\(edited; uxagent's version has changed since; undecided\)\n {6}Not merged: the uxagent version this file started from could not be found \(it is not in \.uxagent\/base\/ or in this repository's git history\), so there is nothing to merge against\./);
  assert.match(out, /tokens\.mjs\n {4}Cannot be shown: the version this file started from could not be found\. To compare your file with uxagent's version: `git diff --no-index \.uxagent\/scripts\/design-tokens\/tokens\.mjs \S+scripts\/design-tokens\/tokens\.mjs`/);
  assert.ok(!exists(root, '.uxagent/base'), 'no base is made up');
  const item = plan(loadConfig({ root })).changed.find((c2) => c2.path === SCRIPT);
  assert.deepEqual({ state: item.state, why: item.why, behind: item.behind }, { state: 'adapted', why: 'no-base', behind: true });

  // The way out: bring the changes across by hand, then say so. Later updates merge.
  write(root, SCRIPT, withLines(THEIRS[SCRIPT], { [c]: `// my own change at ${c}` }));
  assert.equal((await setup(root, ['--merged', SCRIPT])).code, 0);
  assert.equal((await setup(root, ['--check'])).code, 0);
  assert.equal(read(root, `.uxagent/base/${blobHash(THEIRS[SCRIPT])}`), THEIRS[SCRIPT]);
});

test('a shallow clone has no old versions: the base comes from .uxagent/base/, or the file is left alone', async () => {
  const origin = await project();
  const [a, , c] = far(THEIRS[SCRIPT]);
  const old = older(origin, SCRIPT, [a]);
  edit(origin, SCRIPT, [c]);
  const cloneOf = (name) => {
    const dir = path.join(fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-clone-'))), name);
    git(path.dirname(dir), 'clone', '-q', '--depth', '1', `file://${origin}`, name);
    return dir;
  };

  // Without the saved base, the old version is beyond the clone's history.
  const bare = cloneOf('one');
  const first = await setup(bare);
  assert.equal(first.code, 0, first.out);
  assert.match(first.out, /could not be found \(it is not in \.uxagent\/base\/ or in this repository's git history, which is a shallow clone: `git fetch --unshallow` may bring it back\)/);
  assert.equal(read(bare, SCRIPT), read(origin, SCRIPT));

  // A setup run in the full repository saves it (the file was edited before any run saw
  // it), and from then on a shallow clone can merge.
  setLock(origin, (lock) => { lock.copied[SCRIPT].ref = blobHash(THEIRS[SCRIPT]); });
  write(origin, SCRIPT, withLines(THEIRS[SCRIPT], { [c]: `// my own change at ${c}` }));
  commit(origin, 'Edited, on the current version');
  const check = await setup(origin, ['--check']);
  assert.equal(check.code, 1, 'saving the base is a change a run would make');
  assert.match(check.out, /Would save the uxagent version that 1 changed file started from, in \.uxagent\/base\//);
  await setup(origin);
  assert.equal((await setup(origin, ['--check'])).code, 0);
  // Now the package moves on, in a project that has the base committed.
  remove(origin, `.uxagent/base/${blobHash(THEIRS[SCRIPT])}`);
  write(origin, `.uxagent/base/${blobHash(old)}`, old);
  write(origin, SCRIPT, withLines(old, { [c]: `// my own change at ${c}` }));
  setLock(origin, (lock) => { lock.copied[SCRIPT] = { ref: blobHash(old) }; });
  commit(origin, 'With the base saved');
  const second = cloneOf('two');
  const merged = await setup(second);
  assert.equal(merged.code, 0, merged.out);
  assert.match(merged.out, /^Merged uxagent's changes into a file/m);
  assert.equal(read(second, SCRIPT), withLines(THEIRS[SCRIPT], { [c]: `// my own change at ${c}` }));
});

test('a saved base that was tampered with is not used', async () => {
  const root = await project();
  const [a, , c] = far(THEIRS[SCRIPT]);
  const old = older(root, SCRIPT, [a], { save: false });
  const mine = edit(root, SCRIPT, [c], { save: false });
  write(root, `.uxagent/base/${blobHash(old)}`, `${old}\n// somebody edited the saved copy\n`);
  commit(root);
  const { out } = await setup(root);
  assert.equal(read(root, SCRIPT), mine);
  assert.match(out, /Not merged: the uxagent version this file started from could not be found/);
});

// ---------------------------------------------------------------------------------------
// The working tree.

test('an update stops, having changed nothing, when a file it would merge into is not committed', async () => {
  const root = await project();
  const [a, , c] = far(THEIRS[SCRIPT]);
  older(root, SCRIPT, [a]);
  older(root, SKILL, [line(THEIRS[SKILL], 0.5)]); // A second, untouched file that is behind.
  edit(root, SCRIPT, [c], { save: false });
  // Work elsewhere is no reason to stop, and neither is the config.
  write(root, 'src/app.css', 'body { margin: 0; }\n');
  const before = snapshot(root);

  const stopped = await setup(root);
  assert.equal(stopped.code, 2);
  assert.match(stopped.out, /^uxagent setup: stopped before changing anything\.\n {2}This update would change a file that git has no committed copy of as it is now:\n {4}\.uxagent\/scripts\/design-tokens\/tokens\.mjs {2}\(edited here, and the edits are not committed\)\n {2}Commit it \(or stash it\), then run `npx uxagent setup` again\.\n {2}Why: the update merges uxagent's changes into files that were edited here\. With your own changes committed first, `git diff` shows exactly what the update did, and git can put every file back as it was\.$/m);
  assert.deepEqual(snapshot(root), before);

  // --check never stops. It reports the same plan, and says the run would stop.
  const check = await setup(root, ['--check']);
  assert.equal(check.code, 1);
  assert.match(check.out, /tokens\.mjs {2}\(edited; uxagent's version has changed since, and a merge would be clean; undecided\)/);
  assert.match(check.out, /^Note: `npx uxagent setup` will stop until this file is committed:\n {4}\.uxagent\/scripts\/design-tokens\/tokens\.mjs {2}\(edited here, and the edits are not committed\)$/m);
  assert.deepEqual(snapshot(root), before);

  // Staged is not committed either.
  git(root, 'add', SCRIPT);
  assert.equal((await setup(root)).code, 2);

  // Committed, the same run goes through, with the unrelated work still uncommitted.
  git(root, 'commit', '-q', '-m', 'My edit', '--', SCRIPT);
  const done = await setup(root);
  assert.equal(done.code, 0, done.out);
  assert.match(done.out, /^Merged uxagent's changes into a file/m);
  assert.equal(read(root, SKILL), THEIRS[SKILL]);
  assert.equal(read(root, 'src/app.css'), 'body { margin: 0; }\n');
});

test('a file git was told to stop watching is still compared with the last commit before a merge', async () => {
  const root = await project();
  const [a, , c] = far(THEIRS[SCRIPT]);
  older(root, SCRIPT, [a]);
  git(root, 'update-index', '--assume-unchanged', SCRIPT);
  edit(root, SCRIPT, [c], { save: false });
  assert.deepEqual(uncommittedFiles(root), [], 'git reports a clean tree');
  const before = snapshot(root);
  const { code, out } = await setup(root);
  assert.equal(code, 2);
  assert.match(out, /tokens\.mjs {2}\(edited here, and the edits are not committed\)/);
  assert.deepEqual(snapshot(root), before);
});

test('a file that was never committed is not merged into: the run stops and says so', async () => {
  // The copied scripts are kept out of git, and the base is there all the same.
  const root = await installed({ '.gitignore': '.uxagent/scripts/\n' });
  git(root, 'init', '-q', '-b', 'main');
  const [a, , c] = far(THEIRS[SCRIPT]);
  const old = older(root, SCRIPT, [a], { save: false });
  write(root, `.uxagent/base/${blobHash(old)}`, old);
  edit(root, SCRIPT, [c], { save: false });
  commit(root, 'Everything git is allowed to see');
  const before = snapshot(root);
  const { code, out } = await setup(root);
  assert.equal(code, 2);
  assert.match(out, /tokens\.mjs {2}\(edited here, and never committed\)/);
  assert.match(out, /If a file is kept out of git on purpose, setup cannot merge into it\. `npx uxagent setup --adapted <file>` tells setup to leave it alone and show what changed instead\./);
  assert.deepEqual(snapshot(root), before);

  // Marked as adapted, the update goes through and the file is not written.
  await setup(root, ['--adapted', SCRIPT]);
  const run = await setup(root);
  assert.equal(run.code, 0, run.out);
  assert.equal(read(root, SCRIPT), before[SCRIPT]);
  assert.match(run.out, /tokens\.mjs {2}\(marked as adapted; uxagent's version has changed since\)/);
});

test('an upgrade to another uxagent version wants every file it changes committed; a rerun does not', async () => {
  const root = await project();
  // An untouched file that is behind, and whose current content git has not seen: a run
  // of setup wrote it and nobody committed since.
  older(root, SKILL, [line(THEIRS[SKILL], 0.5)], { save: false });
  setLock(root, (lock) => { lock.uxagent = '0.0.1'; });
  const before = snapshot(root);
  const stopped = await setup(root);
  assert.equal(stopped.code, 2);
  assert.match(stopped.out, /This update would change a file that git has no committed copy of as it is now:\n {4}\.uxagent\/skills\/design-tokens\/SKILL\.md {2}\(has changes that are not committed\)/);
  assert.match(stopped.out, /^ {2}Why: With your own changes committed first/m);
  assert.deepEqual(snapshot(root), before);

  // The same state without a version change is setup rerunning in one session (after a
  // config edit, say): the file holds nothing of the person's, so the run goes through.
  setLock(root, (lock) => { lock.uxagent = VERSION; });
  const rerun = await setup(root);
  assert.equal(rerun.code, 0, rerun.out);
  assert.equal(read(root, SKILL), THEIRS[SKILL]);

  // Committed first, the upgrade goes through, and git shows exactly what it did.
  commit(root);
  older(root, SKILL, [line(THEIRS[SKILL], 0.5)]);
  setLock(root, (lock) => { lock.uxagent = '0.0.1'; });
  commit(root);
  const upgraded = await setup(root);
  assert.equal(upgraded.code, 0, upgraded.out);
  assert.match(upgraded.out, /updated from uxagent 0\.0\.1 to /);
  assert.deepEqual(uncommittedFiles(root), [' M .uxagent/lock.json', ' M .uxagent/skills/design-tokens/SKILL.md']);
});

test('a project in a subfolder of a repository is checked against that repository', async () => {
  const repo = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-mono-')));
  const root = path.join(repo, 'apps/web');
  fs.mkdirSync(root, { recursive: true });
  assert.equal((await setup(root, ['--mode', 'production'])).code, 0);
  git(repo, 'init', '-q', '-b', 'main');
  commit(repo, 'Install');
  const [a, , c] = far(THEIRS[SCRIPT]);
  older(root, SCRIPT, [a], { save: false });
  commit(repo);
  edit(root, SCRIPT, [c], { save: false });
  const stopped = await setup(root);
  assert.equal(stopped.code, 2);
  assert.match(stopped.out, /^ {4}\.uxagent\/scripts\/design-tokens\/tokens\.mjs {2}\(edited here, and the edits are not committed\)$/m);
  commit(repo);
  assert.equal((await setup(root)).code, 0);
  assert.equal(read(root, SCRIPT), withLines(THEIRS[SCRIPT], { [c]: `// my own change at ${c}` }));
});

test('in a folder that is not a git repository, an update replaces untouched files and merges nothing', async () => {
  const root = await installed();
  const [a, , c] = far(THEIRS[SCRIPT]);
  const old = withLines(THEIRS[SCRIPT], { [a]: '// older' });
  const mine = withLines(old, { [c]: '// mine' });
  write(root, SCRIPT, mine);
  write(root, `.uxagent/base/${blobHash(old)}`, old);
  write(root, SKILL, 'older\n');
  setLock(root, (lock) => {
    lock.copied[SCRIPT].ref = blobHash(old);
    lock.copied[SKILL].ref = blobHash('older\n');
  });

  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.equal(read(root, SKILL), THEIRS[SKILL], 'an untouched file is replaced: nothing of the person\'s is in it');
  assert.equal(read(root, SCRIPT), mine, 'an edited file is not merged: nothing could undo it');
  assert.match(out, /tokens\.mjs {2}\(edited; uxagent's version has changed since; undecided\)\n {6}Not merged: this folder is not a git repository, so a merge could not be undone\. Run `git init`, commit your files, and run `npx uxagent setup` again\./);
  // It still shows what changed, so the change can be brought across by hand.
  assert.match(out, /tokens\.mjs {2}\(1 line added, 1 removed\)/);

  // With a repository and a commit, the same file is merged.
  git(root, 'init', '-q', '-b', 'main');
  commit(root);
  const merged = await setup(root);
  assert.match(merged.out, /^Merged uxagent's changes into a file/m);
  assert.equal(read(root, SCRIPT), withLines(THEIRS[SCRIPT], { [c]: '// mine' }));
});

// ---------------------------------------------------------------------------------------
// Files that come and go, and files that are not plain text.

test('a copied file the person deleted is put back, and the report says it was missing', async () => {
  const root = await project();
  remove(root, SCRIPT);
  commit(root, 'Delete a script file');
  const check = await setup(root, ['--check']);
  assert.equal(check.code, 1);
  assert.match(check.out, /^ {2}Would put back \.uxagent\/scripts\/design-tokens\/tokens\.mjs, which was missing$/m);
  const { out } = await setup(root);
  assert.match(out, /^ {2}Put back \.uxagent\/scripts\/design-tokens\/tokens\.mjs, which was missing$/m);
  assert.equal(read(root, SCRIPT), THEIRS[SCRIPT]);
  assert.deepEqual(uncommittedFiles(root), ['?? .uxagent/scripts/design-tokens/tokens.mjs'], 'git shows it, and can remove it again');
});

test('a file uxagent no longer ships is removed when untouched, and kept when it was changed', async () => {
  const root = await project();
  const gone = '.uxagent/skills/design-tokens/dropped.md';
  const kept = '.uxagent/skills/design-tokens/dropped-but-mine.md';
  write(root, gone, 'A file an older uxagent shipped.\n');
  write(root, kept, 'A file an older uxagent shipped.\nWith our notes in it.\n');
  setLock(root, (lock) => {
    lock.copied[gone] = { ref: blobHash('A file an older uxagent shipped.\n') };
    lock.copied[kept] = { ref: blobHash('A file an older uxagent shipped.\n') };
  });
  commit(root);
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.ok(!exists(root, gone));
  assert.match(out, /^ {2}Removed \.uxagent\/skills\/design-tokens\/dropped\.md$/m);
  assert.equal(read(root, kept), 'A file an older uxagent shipped.\nWith our notes in it.\n');
  assert.match(out, /dropped-but-mine\.md: uxagent no longer installs it .* but it was changed here, so it was not deleted\./);
  assert.deepEqual(uncommittedFiles(root), [' M .uxagent/lock.json', ' D .uxagent/skills/design-tokens/dropped.md']);
  assert.equal((await setup(root, ['--check'])).code, 0);
});

test('a file uxagent starts to ship where the project has its own of that name is not touched', async () => {
  const root = await project();
  // As if this file were new in the installed version: the lock has never heard of it.
  write(root, SCRIPT, '// our own tokens.mjs, from before uxagent had one\n');
  setLock(root, (lock) => { delete lock.copied[SCRIPT]; });
  commit(root);
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.equal(read(root, SCRIPT), '// our own tokens.mjs, from before uxagent had one\n');
  assert.match(out, /^Left alone:\n {2}\.uxagent\/scripts\/design-tokens\/tokens\.mjs: it was already here and uxagent did not write it\.$/m);
  assert.ok(!(SCRIPT in readJson(root, LOCK).copied));
});

test('a file that is not text is never merged', async () => {
  const root = await project();
  older(root, SCRIPT, [line(THEIRS[SCRIPT], 0.5)]);
  const binary = Buffer.concat([Buffer.from(read(root, SCRIPT)), Buffer.from([0, 1, 2, 0])]);
  fs.writeFileSync(path.join(root, SCRIPT), Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 0]), binary]));
  commit(root, 'Somebody saved an image over it');
  const mine = fs.readFileSync(path.join(root, SCRIPT));
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.ok(fs.readFileSync(path.join(root, SCRIPT)).equals(mine));
  assert.match(out, /tokens\.mjs {2}\(edited; uxagent's version has changed since\)\n {6}Not merged: it is not a text file\./);
  assert.match(out, /Cannot be shown: it is not a text file\./);
});

test('a file that differs in line endings only counts as untouched', async () => {
  const root = await project();
  const crlf = (text) => text.replaceAll('\n', '\r\n');
  // Checked out with CRLF, and up to date: nothing to do, and it is not "edited".
  write(root, SCRIPT, crlf(THEIRS[SCRIPT]));
  commit(root, 'A checkout with Windows line endings');
  const same = await setup(root, ['--check']);
  assert.equal(same.code, 0, same.out);
  assert.doesNotMatch(same.out, /tokens\.mjs/);
  assert.ok(matches(Buffer.from(crlf(THEIRS[SCRIPT])), blobHash(THEIRS[SCRIPT])));

  // Behind: it is replaced like any untouched file, and keeps its line endings.
  const [a, , c] = far(THEIRS[SCRIPT]);
  const old = older(root, SCRIPT, [a], { save: false });
  write(root, SCRIPT, crlf(old));
  commit(root);
  const updated = await setup(root);
  assert.match(updated.out, /^ {2}Updated \.uxagent\/scripts\/design-tokens\/tokens\.mjs$/m);
  assert.equal(read(root, SCRIPT), crlf(THEIRS[SCRIPT]));
  assert.equal((await setup(root, ['--check'])).code, 0);
  commit(root);

  // Edited as well: the merge is line by line all the same, and the result stays CRLF.
  // The saved base was checked out with CRLF too, and is still recognized.
  older(root, SCRIPT, [a], { save: false });
  write(root, `.uxagent/base/${blobHash(old)}`, crlf(old));
  write(root, SCRIPT, crlf(withLines(old, { [c]: '// mine' })));
  commit(root);
  const merged = await setup(root);
  assert.equal(merged.code, 0, merged.out);
  assert.match(merged.out, /^Merged uxagent's changes into a file/m);
  assert.equal(read(root, SCRIPT), crlf(withLines(THEIRS[SCRIPT], { [c]: '// mine' })));
});

test('--adapted saves the base of a file that was already rewritten, so --check stays green', async () => {
  const root = await project();
  write(root, SCRIPT, '// rewritten for our stack\n');
  assert.equal((await setup(root, ['--check'])).code, 1, 'a base to save is a change a run would make');
  assert.equal((await setup(root, ['--adapted', SCRIPT])).code, 0);
  assert.equal(read(root, `.uxagent/base/${blobHash(THEIRS[SCRIPT])}`), THEIRS[SCRIPT]);
  const check = await setup(root, ['--check']);
  assert.equal(check.code, 0, check.out);
  assert.match(check.out, /tokens\.mjs {2}\(marked as adapted\)/);
});

test('a stub the person edited is still left alone, and --reset <file> drops a base that is no longer needed', async () => {
  const root = await project();
  write(root, STUB, `${read(root, STUB)}\nMy note.\n`);
  edit(root, SCRIPT, [line(THEIRS[SCRIPT], 0.5)]);
  const { out } = await setup(root);
  assert.match(out, /\.claude\/skills\/design-tokens\/SKILL\.md {2}\(edited\)/);
  assert.match(read(root, STUB), /My note\./);
  assert.ok(!exists(root, `.uxagent/base/${blobHash(read(root, STUB))}`), 'only copied files have bases');
  assert.deepEqual(fs.readdirSync(path.join(root, '.uxagent/base')), [blobHash(THEIRS[SCRIPT])]);

  assert.equal((await setup(root, ['--reset', SCRIPT])).code, 0);
  assert.equal(read(root, SCRIPT), THEIRS[SCRIPT]);
  assert.ok(!exists(root, '.uxagent/base'));
  setConfig(root, (c) => { c.agents = ['claude']; });
  assert.equal((await setup(root)).code, 0, 'a config change in an uncommitted tree is an ordinary rerun');
});

// ---------------------------------------------------------------------------------------
// The update notice.

const run = (cwd, ...args) => {
  const result = spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8' });
  return { code: result.status, out: result.stdout, err: result.stderr };
};
const NOTICE = /^uxagent: this project's copies are from uxagent 0\.0\.1, and uxagent \S+ is installed with 1 file changed\. To update, run \/uxagent-setup with your agent, or `npx uxagent setup`\.\n$/;

test('any command says, in one line on stderr, when the installed package has newer copies', async () => {
  const root = await installed();
  linkPackages(root);
  const quiet = run(root, 'design-export', '--list');
  assert.equal(quiet.code, 0, quiet.err);
  assert.equal(quiet.err, '', 'up to date: nothing');

  // Another version in the lock, but every copy is the same: still nothing.
  setLock(root, (lock) => { lock.uxagent = '0.0.1'; });
  assert.equal(run(root, 'design-export', '--list').err, '');

  // Another version, and a copy that differs.
  write(root, SKILL, 'older\n');
  setLock(root, (lock) => { lock.copied[SKILL].ref = blobHash('older\n'); });
  const noticed = run(path.join(root, 'design-system'), 'design-export', '--list');
  assert.equal(noticed.code, 0);
  assert.match(noticed.err, NOTICE);
  assert.equal(noticed.out, quiet.out, 'what the command prints is untouched');

  // The same version with a copy that differs is a project somebody edited: no hashing,
  // no notice.
  setLock(root, (lock) => { lock.uxagent = VERSION; });
  assert.equal(run(root, 'design-export', '--list').err, '');
});

test('the notice is not printed for setup, and never gets in a command\'s way', async () => {
  const root = await installed();
  linkPackages(root);
  write(root, SKILL, 'older\n');
  setLock(root, (lock) => { lock.uxagent = '0.0.1'; lock.copied[SKILL].ref = blobHash('older\n'); });
  for (const args of [['setup', '--check'], ['setup', '--status'], ['setup', '--help'], ['--help'], ['--version']]) {
    assert.equal(run(root, ...args).err, '', args.join(' '));
  }
  assert.match(run(root, 'design-export', '--list').err, NOTICE);

  // Running setup is what makes it go away.
  assert.equal(run(root, 'setup', '--packages', 'skip').code, 0);
  assert.equal(run(root, 'design-export', '--list').err, '');

  // A lock that cannot be read costs the command nothing.
  const good = run(root, 'design-export', '--list');
  write(root, LOCK, '{ this is not json');
  const broken = run(root, 'design-export', '--list');
  assert.equal(broken.code, 0);
  assert.equal(broken.err, '');
  assert.equal(broken.out, good.out);
});

test('a script that still has conflict markers in it says so when it is run', async () => {
  const root = await project();
  linkPackages(root);
  const entry = '.uxagent/scripts/design-export/index.mjs';
  const text = read(root, entry);
  const a = text.split('\n').findIndex((l) => l.startsWith('import ')); // A line of code, not of a comment.
  const old = withLines(text, { [a]: '// what uxagent\'s older version said' });
  write(root, entry, old);
  setLock(root, (lock) => { lock.copied[entry].ref = blobHash(old); });
  commit(root);
  write(root, entry, withLines(old, { [a]: '// my own change' }));
  commit(root);
  assert.equal((await setup(root)).code, 1);
  const { code, out, err } = run(root, 'design-export', '--list');
  assert.equal(code, 2);
  assert.equal(out, '');
  assert.match(err, /^uxagent design-export: the script in \.uxagent\/scripts\/design-export\/ could not load\.$/m);
  assert.match(err, /SyntaxError/);
  assert.match(err, /If a file there has conflict markers from an update .* settle them: `npx uxagent setup --check` lists the files\./);
  assert.doesNotMatch(err, /\n {4}at /, 'no stack trace');
});

// ---------------------------------------------------------------------------------------
// The question about modified files: merge, keep, or overwrite.

test('modified files are listed and asked about once; with no terminal the run changes nothing and exits 3', async () => {
  const root = await project();
  const [a, , c] = far(THEIRS[SCRIPT]);
  older(root, SCRIPT, [a]);
  edit(root, SCRIPT, [c]); // Edited, and uxagent has an update: can be merged.
  edit(root, SKILL, [line(THEIRS[SKILL], 0.5)]); // Edited, and uxagent's version is the same.
  const before = snapshot(root);

  const check = await setup(root, ['--check']);
  assert.equal(check.code, 1);
  assert.match(check.out, /^Modified vs source: 2 files$/m);
  assert.match(check.out, /^ {2}\.uxagent\/scripts\/design-tokens\/tokens\.mjs {2}\(edited; uxagent's version has changed since, and a merge would be clean; undecided\)$/m);
  assert.match(check.out, /^ {2}\.uxagent\/skills\/design-tokens\/SKILL\.md {2}\(edited; undecided\)$/m);
  assert.match(check.out, /^ {2}2 are undecided\. `npx uxagent setup` asks what to do with them/m);

  const asked = await setup(root, [], { modified: null });
  assert.equal(asked.code, 3);
  assert.match(asked.out, /^Modified vs source: 2 files$/m);
  assert.match(asked.out, /Question: 2 copied files were modified in this project and are undecided \(listed above\)\. What should setup do with them\?/);
  assert.match(asked.out, /^ {2}merge {6}Merge uxagent's changes into the 1 that can be merged, with git\./m);
  assert.match(asked.out, /^ {2}keep {7}Keep them as they are\./m);
  assert.match(asked.out, /^ {2}overwrite {2}Overwrite them with uxagent's version\./m);
  assert.match(asked.out, /Answer with: --modified <merge\|keep\|overwrite>/);
  assert.deepEqual(snapshot(root), before);

  const bad = await setup(root, [], { modified: 'duplicate' });
  assert.equal(bad.code, 2);
  assert.match(bad.err, /--modified/);
  assert.deepEqual(snapshot(root), before);

  // On a terminal, Enter takes the default: merge where a merge is possible.
  const entered = await setup(root, [], { modified: null, typed: [''] });
  assert.equal(entered.code, 0, entered.out);
  assert.match(entered.out, /^Merged uxagent's changes into a file/m);
  assert.equal(read(root, SCRIPT), withLines(THEIRS[SCRIPT], { [c]: `// my own change at ${c}` }));
});

test('keep: nothing is written, uxagent\'s changes are shown, and the answer is remembered', async () => {
  const root = await project();
  const [a, , c] = far(THEIRS[SCRIPT]);
  const old = older(root, SCRIPT, [a]);
  const mine = edit(root, SCRIPT, [c]);

  const { code, out } = await setup(root, [], { modified: 'keep' });
  assert.equal(code, 0, out);
  assert.equal(read(root, SCRIPT), mine);
  assert.match(out, /^Modified vs source: 1 file\n {2}\.uxagent\/scripts\/design-tokens\/tokens\.mjs {2}\(edited; uxagent's version has changed since\)$/m);
  assert.match(out, /^What changed in uxagent's version of that file, since the version it started from:$/m);
  assert.doesNotMatch(out, /Merged/);
  // Still based on the old version, so a later merge has the right base; settled against
  // the version that was declined.
  assert.deepEqual(readJson(root, LOCK).copied[SCRIPT], { ref: blobHash(old), settled: blobHash(THEIRS[SCRIPT]) });
  assert.equal(read(root, `.uxagent/base/${blobHash(old)}`), old);
  commit(root, 'Kept mine');

  // Decided: the check passes and still lists the file, and no run asks again.
  const check = await setup(root, ['--check']);
  assert.equal(check.code, 0, check.out);
  assert.match(check.out, /^Modified vs source: 1 file$/m);
  assert.doesNotMatch(check.out, /undecided/);
  const again = await setup(root, [], { modified: null });
  assert.equal(again.code, 0, again.out);
  assert.doesNotMatch(again.out, /Question:/);
  // Editing the file again is still the same decision.
  edit(root, SCRIPT, [far(THEIRS[SCRIPT])[3]]);
  assert.equal((await setup(root, ['--check'])).code, 0);

  // When uxagent's version changes again, the question comes back.
  setLock(root, (lock) => { lock.copied[SCRIPT].settled = blobHash('an earlier version of uxagent\'s file\n'); });
  commit(root, 'As if uxagent had moved on');
  const later = await setup(root, [], { modified: null });
  assert.equal(later.code, 3);
  assert.match(later.out, /Question: A copied file was modified in this project and is undecided/);
});

test('overwrite: uxagent\'s version replaces the file, and only a committed file is overwritten', async () => {
  const root = await project();
  const [a, , c] = far(THEIRS[SCRIPT]);
  older(root, SCRIPT, [a]);
  edit(root, SCRIPT, [c], { save: false });
  const before = snapshot(root);

  // The edit is not committed: overwriting it could not be undone, so the run stops.
  const stopped = await setup(root, [], { modified: 'overwrite' });
  assert.equal(stopped.code, 2);
  assert.match(stopped.out, /^uxagent setup: stopped before changing anything\./m);
  assert.match(stopped.out, /Why: this run overwrites files that were edited here\./);
  assert.deepEqual(snapshot(root), before);

  commit(root, 'My edit');
  const { code, out } = await setup(root, [], { modified: 'overwrite' });
  assert.equal(code, 0, out);
  assert.match(out, /^ {2}Restored \.uxagent\/scripts\/design-tokens\/tokens\.mjs$/m);
  assert.equal(read(root, SCRIPT), THEIRS[SCRIPT]);
  assert.deepEqual(readJson(root, LOCK).copied[SCRIPT], { ref: blobHash(THEIRS[SCRIPT]) });
  assert.doesNotMatch(out, /Modified vs source/);
  assert.equal((await setup(root, ['--check'])).code, 0);
  // Git has the edit, and puts it back.
  git(root, 'checkout', '--', '.');
  assert.match(read(root, SCRIPT), new RegExp(`// my own change at ${c}`));
});

test('merge keeps what cannot be merged, and a file marked as adapted is never asked about', async () => {
  const root = await project();
  const [a, , c] = far(THEIRS[SCRIPT]);
  older(root, SCRIPT, [a]);
  // Rewritten: under half of the reference copy is left.
  const rewritten = `${THEIRS[SCRIPT].split('\n').slice(0, 20).join('\n')}\n// all mine from here\n`;
  write(root, SCRIPT, rewritten);
  // Declared adapted, with an edit.
  edit(root, SKILL, [line(THEIRS[SKILL], 0.5)], { save: false });
  await setup(root, ['--adapted', SKILL]);
  commit(root, 'Rewritten and adapted');

  const check = await setup(root, ['--check']);
  assert.match(check.out, /tokens\.mjs {2}\(rewritten here: \d+% of uxagent's version is left; uxagent's version has changed since; undecided\)/);
  assert.match(check.out, /SKILL\.md {2}\(marked as adapted\)$/m);
  assert.match(check.out, /^ {2}One is undecided\./m);

  const asked = await setup(root, [], { modified: null });
  assert.match(asked.out, /Question: A copied file was modified in this project and is undecided/);
  // Nothing here can be merged, so the choice is between the other two.
  assert.doesNotMatch(asked.out, /^ {2}merge /m);
  assert.match(asked.out, /Answer with: --modified <keep\|overwrite>/);

  const { code, out } = await setup(root, [], { modified: 'merge' });
  assert.equal(code, 0, out);
  assert.equal(read(root, SCRIPT), rewritten);
  assert.equal(readJson(root, LOCK).copied[SCRIPT].settled, blobHash(THEIRS[SCRIPT]));
  assert.deepEqual(readJson(root, LOCK).copied[SKILL].state, 'adapted');
  commit(root, 'Decided');
  assert.equal((await setup(root, ['--check'])).code, 0);
  assert.doesNotMatch((await setup(root, [], { modified: null })).out, /Question:/);
  void c;
});

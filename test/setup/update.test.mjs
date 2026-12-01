// `npx uxagent setup` in a project that is already set up: what it replaces, what it leaves
// alone, and `--check`, `--reset`, and `--adapted`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ConfigError, loadConfig } from '../../src/config/load.mjs';
import { plan } from '../../src/setup/plan.mjs';
import { blobHash } from '../../src/setup/reference.mjs';
import { PKG, exists, installed, read, readJson, remove, setConfig, setLock, setup, snapshot, write } from './helpers.mjs';

const SKILL = '.uxagent/skills/design-tokens/SKILL.md';
const SCRIPT = '.uxagent/scripts/design-tokens/units.mjs';
const STUB = '.claude/skills/design-tokens/SKILL.md';
const reference = (rel) => fs.readFileSync(path.join(PKG, rel), 'utf8');

// Makes a copied file look as if it was written from an older reference copy: untouched
// since, but behind what the package ships now.
function behind(root, rel, old = 'An older version.\n') {
  write(root, rel, old);
  setLock(root, (lock) => { lock.copied[rel] = { ...lock.copied[rel], ref: blobHash(old) }; });
}

test('--check exits 0 when nothing would change, 1 when something would, and writes nothing', async () => {
  const root = await installed();
  const clean = await setup(root, ['--check']);
  assert.equal(clean.code, 0);
  assert.match(clean.out, /--check: up to date/);

  remove(root, STUB);
  behind(root, SKILL);
  const before = snapshot(root);
  const stale = await setup(root, ['--check']);
  assert.equal(stale.code, 1);
  assert.match(stale.out, /out of date\. `npx uxagent setup` would make these changes:/);
  assert.match(stale.out, /Would update \.uxagent\/skills\/design-tokens\/SKILL\.md/);
  assert.match(stale.out, /Would create \.claude\/skills\/design-tokens\/SKILL\.md/);
  assert.deepEqual(snapshot(root), before, '--check writes nothing');

  // The same plan, applied.
  const applied = await setup(root);
  assert.equal(applied.code, 0);
  assert.match(applied.out, /Updated \.uxagent\/skills\/design-tokens\/SKILL\.md/);
  assert.match(applied.out, /Created \.claude\/skills\/design-tokens\/SKILL\.md/);
  assert.equal((await setup(root, ['--check'])).code, 0);

  // Before uxagent is set up at all, a run would install it.
  const bare = await setup(fs.mkdtempSync(path.join(root, 'bare-')), ['--check']);
  assert.equal(bare.code, 0, 'a folder inside a project is that project');
});

test('--check in a folder with no install says a run would install, and exits 1', async () => {
  const { tempRepo } = await import('./helpers.mjs');
  const { code, out } = await setup(tempRepo(), ['--check']);
  assert.equal(code, 1);
  assert.match(out, /not set up here/);
});

test('an untouched copy is replaced when the reference copy changes, and the lock follows', async () => {
  const root = await installed();
  behind(root, SKILL);
  behind(root, SCRIPT, '// old\n');
  const { code, out } = await setup(root);
  assert.equal(code, 0);
  assert.match(out, /^uxagent setup: updated\.$/m);
  assert.equal(read(root, SKILL), reference('agents/skills/design-tokens/SKILL.md'));
  assert.equal(read(root, SCRIPT), reference('scripts/design-tokens/units.mjs'));
  assert.deepEqual(readJson(root, '.uxagent/lock.json').copied[SKILL], { ref: blobHash(read(root, SKILL)) });
});

test('a copied file that was edited is left alone and reported, with what the user can do', async () => {
  const root = await installed();
  const mine = `${read(root, SKILL)}\nOur own step.\n`;
  write(root, SKILL, mine);
  const recorded = readJson(root, '.uxagent/lock.json').copied[SKILL];

  const { code, out } = await setup(root);
  assert.equal(code, 0);
  assert.equal(read(root, SKILL), mine);
  assert.match(out, /Modified vs source: 1 file\n {2}\.uxagent\/skills\/design-tokens\/SKILL\.md {2}\(edited\)/);
  assert.match(out, /To take uxagent's version of a file: `npx uxagent setup --reset <file>`\. To keep yours, do nothing\./);
  // The lock still names the reference copy the file started from, the merge base, and
  // records that keeping the edit was decided against this version of uxagent's file.
  assert.deepEqual(readJson(root, '.uxagent/lock.json').copied[SKILL], { ...recorded, settled: recorded.ref });
  // Nothing would change, so --check passes; it still says what was left alone.
  const check = await setup(root, ['--check']);
  assert.equal(check.code, 0);
  assert.match(check.out, /SKILL\.md {2}\(edited\)/);

  // When the reference copy has moved on as well, it says so, and still does not touch it.
  setLock(root, (lock) => { lock.copied[SKILL].ref = blobHash('what it was written from'); });
  const later = await setup(root);
  assert.match(later.out, /SKILL\.md {2}\(edited; uxagent's version has changed since\)/);
  assert.equal(read(root, SKILL), mine);
  // The reference copy it started from cannot be found, so nothing can be merged into it.
  assert.match(later.out, /Not merged: the uxagent version this file started from could not be found/);
  const result = plan(loadConfig({ root }));
  assert.equal(result.changed.length, 1);
  const { path: rel, kind, state, why, behind } = result.changed[0];
  assert.deepEqual({ rel, kind, state, why, behind }, { rel: SKILL, kind: 'copy', state: 'adapted', why: 'no-base', behind: true });
  assert.deepEqual(result.writes, []);
});

test('an edited stub is left alone and reported too', async () => {
  const root = await installed();
  write(root, STUB, `${read(root, STUB)}\nMy note.\n`);
  const { out } = await setup(root);
  assert.match(read(root, STUB), /My note\./);
  assert.match(out, /\.claude\/skills\/design-tokens\/SKILL\.md {2}\(edited\)/);
});

test('--reset <file> restores one file and nothing else', async () => {
  const root = await installed();
  write(root, SKILL, 'Mine.\n');
  write(root, SCRIPT, '// mine\n');
  write(root, STUB, 'Mine.\n');

  const { code, out } = await setup(root, ['--reset', SKILL]);
  assert.equal(code, 0, out);
  assert.match(out, /Restored \.uxagent\/skills\/design-tokens\/SKILL\.md/);
  assert.equal(read(root, SKILL), reference('agents/skills/design-tokens/SKILL.md'));
  assert.equal(read(root, SCRIPT), '// mine\n', 'other changed files are not touched');
  assert.equal(read(root, STUB), 'Mine.\n');
  assert.doesNotMatch((await setup(root)).out, /\.uxagent\/skills\/design-tokens\/SKILL\.md {2}\(edited/);

  // A stub, a folder, and a file that is missing all work the same way.
  assert.equal((await setup(root, ['--reset', STUB])).code, 0);
  assert.match(read(root, STUB), /Read and follow/);
  write(root, '.uxagent/scripts/design-tokens/zip.mjs', '// mine too\n');
  remove(root, '.uxagent/scripts/design-tokens/guard.mjs');
  const folder = await setup(root, ['--reset', '.uxagent/scripts/design-tokens/']);
  assert.match(folder.out, /Restored \.uxagent\/scripts\/design-tokens\/units\.mjs/);
  assert.match(folder.out, /Restored \.uxagent\/scripts\/design-tokens\/zip\.mjs/);
  assert.match(folder.out, /Created \.uxagent\/scripts\/design-tokens\/guard\.mjs/);
  assert.match(folder.out, /Already uxagent's version: \.uxagent\/scripts\/design-tokens\/index\.mjs/);
  assert.equal((await setup(root, ['--check'])).code, 0);

  // Run from a subfolder, a path may be relative to that folder or to the root.
  write(root, SKILL, 'Mine again.\n');
  const { cli } = await import('../../src/setup/index.mjs');
  assert.equal(await cli(['--reset', 'design-tokens/SKILL.md'], { cwd: path.join(root, '.uxagent/skills'), log: () => {} }), 0);
  assert.equal(read(root, SKILL), reference('agents/skills/design-tokens/SKILL.md'));
});

test('--reset <file> refuses what uxagent did not write, and says what to do instead', async () => {
  const mine = '---\nname: design-export\n---\nOurs.\n';
  const root = await installed({ '.claude/skills/design-export/SKILL.md': mine });
  write(root, '.uxagent/context/learned/codebase/ports.md', 'Port 5173.\n');
  const before = snapshot(root);
  const cases = [
    ['.claude/skills/design-export/SKILL.md', /was not written by uxagent, so it was left alone\. To have uxagent's version, delete the file/],
    ['.uxagent/context/learned/codebase/ports.md', /is learned context\. It is the project's own, and setup never resets it\./],
    ['.uxagent/config.json', /is not a file that setup copies or writes in this project/],
    ['design-system/README.md', /is not a file that setup copies or writes/],
    ['../outside.md', /is not a file that setup copies or writes/],
    ['.uxagent/skills/uxagent-pr/SKILL.md', /is not a file that setup copies or writes in this project/], // its module is off
  ];
  for (const [target, message] of cases) {
    const { code, out } = await setup(root, ['--reset', target]);
    assert.equal(code, 2, target);
    assert.match(out, /--reset: nothing was changed\./);
    assert.match(out, message, target);
  }
  // Inside a folder that was named, a file that is not uxagent's is passed over.
  const folder = await setup(root, ['--reset', '.claude/skills']);
  assert.equal(folder.code, 0);
  assert.match(folder.out, /Left alone: \.claude\/skills\/design-export\/SKILL\.md was not written by uxagent\./);
  assert.equal(read(root, '.claude/skills/design-export/SKILL.md'), mine);
  // One bad path stops the whole command.
  write(root, SKILL, 'Mine.\n');
  assert.equal((await setup(root, ['--reset', SKILL, 'nope.md'])).code, 2);
  assert.equal(read(root, SKILL), 'Mine.\n');
  write(root, SKILL, before[SKILL]);
  assert.deepEqual(snapshot(root), before);
});

test('--reset with no file lists what it will overwrite and asks first', async () => {
  const root = await installed();
  write(root, SKILL, 'Mine.\n');
  write(root, STUB, 'Mine.\n');
  await setup(root, ['--adapted', SCRIPT]);
  write(root, SCRIPT, '// rewritten for our stack\n');
  // What a reset must never touch.
  setConfig(root, (c) => { c.apps[0].stack.framework = 'sveltekit'; });
  write(root, '.uxagent/context/learned/README.md', 'Our notes.\n');
  write(root, '.uxagent/context/learned/ux/users.md', 'What we learned.\n');
  write(root, 'design-system/README.md', '# Ours\n');
  write(root, 'ux/README.md', '# Ours\n');
  const statusFile = read(root, '.uxagent/setup-status.md').replace('| `project-install` | todo | | |', '| `project-install` | done | 2026-01-01 | ok |');
  write(root, '.uxagent/setup-status.md', statusFile);
  const before = snapshot(root);

  // No terminal and no --yes: the list, the flag, exit code 3, and nothing changed.
  const asked = await setup(root, ['--reset']);
  assert.equal(asked.code, 3);
  assert.match(asked.out, /^Question: --reset will replace these 3 files, which were changed in this project, with uxagent's versions\./m);
  assert.match(asked.out, /^ {2}\.uxagent\/skills\/design-tokens\/SKILL\.md {2}\(edited\)$/m);
  assert.match(asked.out, /^ {2}\.uxagent\/scripts\/design-tokens\/units\.mjs {2}\(marked as adapted\)$/m);
  assert.match(asked.out, /^ {2}\.claude\/skills\/design-tokens\/SKILL\.md {2}\(edited\)$/m);
  assert.match(asked.out, /^ {2}Answer with: --yes \(to go ahead; leave it off to change nothing\)$/m);
  assert.match(asked.out, /^ {2}npx uxagent setup --reset --packages skip --yes$/m);
  assert.deepEqual(snapshot(root), before);

  // On a terminal, "no" changes nothing.
  const no = await setup(root, ['--reset'], { typed: ['n'] });
  assert.equal(no.code, 0);
  assert.match(no.out, /Go ahead\? \[y\/N\]/);
  assert.match(no.out, /nothing was changed/);
  assert.deepEqual(snapshot(root), before);

  // "Yes" (or --yes) puts every skill, script, and stub back.
  const yes = await setup(root, ['--reset'], { typed: ['y'] });
  assert.equal(yes.code, 0, yes.out);
  assert.match(yes.out, /Restored \.uxagent\/skills\/design-tokens\/SKILL\.md/);
  assert.equal(read(root, SKILL), reference('agents/skills/design-tokens/SKILL.md'));
  assert.equal(read(root, SCRIPT), reference('scripts/design-tokens/units.mjs'));
  assert.match(read(root, STUB), /Read and follow/);
  assert.deepEqual(readJson(root, '.uxagent/lock.json').copied[SCRIPT], { ref: blobHash(read(root, SCRIPT)) }, 'the adapted mark is gone');
  // The config, setup status, learned context, ux/, and design-system/ are as they were.
  const after = snapshot(root);
  for (const rel of Object.keys(before)) {
    if ([SKILL, SCRIPT, STUB, '.uxagent/lock.json'].includes(rel)) continue;
    assert.equal(after[rel], before[rel], rel);
  }
  assert.deepEqual(Object.keys(after), Object.keys(before));

  // With nothing changed in the project there is nothing to ask.
  const again = await setup(root, ['--reset']);
  assert.equal(again.code, 0);
  assert.match(again.out, /no file was changed in this project/);
  write(root, SKILL, 'Mine.\n');
  assert.equal((await setup(root, ['--reset', '--yes'])).code, 0);
  assert.equal(read(root, SKILL), reference('agents/skills/design-tokens/SKILL.md'));
});

test('--adapted <file> records the state, and setup never replaces the file', async () => {
  const root = await installed();
  const before = readJson(root, '.uxagent/lock.json').copied[SCRIPT];
  const { code, out } = await setup(root, ['--adapted', SCRIPT]);
  assert.equal(code, 0, out);
  assert.match(out, /marked as adapted:\n {2}\.uxagent\/scripts\/design-tokens\/units\.mjs/);
  // The reference id stays: it is the copy the adapted file started from.
  assert.deepEqual(readJson(root, '.uxagent/lock.json').copied[SCRIPT], { ref: before.ref, state: 'adapted' });

  // Even untouched, and even when the reference copy moves on, it is not replaced.
  setLock(root, (lock) => { lock.copied[SCRIPT].ref = blobHash('older'); });
  write(root, SCRIPT, '// ours\n');
  const run = await setup(root);
  assert.equal(read(root, SCRIPT), '// ours\n');
  assert.match(run.out, /units\.mjs {2}\(marked as adapted; uxagent's version has changed since\)/);
  assert.equal(readJson(root, '.uxagent/lock.json').copied[SCRIPT].state, 'adapted');
  assert.equal((await setup(root, ['--check'])).code, 0);

  // A folder marks every file in it. --reset <file> takes the mark away again.
  assert.equal((await setup(root, ['--adapted', '.uxagent/scripts/design-export'])).code, 0);
  const lock = readJson(root, '.uxagent/lock.json');
  assert.equal(lock.copied['.uxagent/scripts/design-export/index.mjs'].state, 'adapted');
  assert.equal(lock.copied['.uxagent/scripts/design-export/platforms/model.mjs'].state, 'adapted');
  assert.equal(lock.copied[SKILL].state, undefined);
  await setup(root, ['--reset', SCRIPT]);
  assert.deepEqual(readJson(root, '.uxagent/lock.json').copied[SCRIPT], { ref: blobHash(reference('scripts/design-tokens/units.mjs')) });
});

test('--adapted gives a clear error for anything that is not a copied file', async () => {
  const root = await installed();
  const before = snapshot(root);
  for (const [args, where, message] of [
    [['--adapted', STUB], 'out', /is not a file copied from the uxagent package\. `--adapted` takes a copied file, or a folder of them, relative to the project root, for example `\.uxagent\/scripts\/design-tokens\/units\.mjs`\./],
    [['--adapted', 'src/app.css'], 'out', /`src\/app\.css` is not a file copied from the uxagent package/],
    [['--adapted', '.uxagent/context/learned/README.md'], 'out', /is not a file copied from the uxagent package/],
    [['--adapted'], 'err', /--adapted needs the file you adapted/],
  ]) {
    const result = await setup(root, args);
    assert.equal(result.code, 2, args.join(' '));
    assert.match(result[where], message);
  }
  remove(root, SCRIPT);
  const gone = await setup(root, ['--adapted', SCRIPT]);
  assert.equal(gone.code, 2);
  assert.match(gone.out, /is not in the project, so there is nothing to mark/);
  write(root, SCRIPT, before[SCRIPT]);
  assert.deepEqual(snapshot(root), before);
});

test('a module turned off after install takes its skills, scripts, stubs, and rows with it', async () => {
  const root = await installed();
  write(root, '.uxagent/scripts/design-export/platforms/targets.mjs', '// our own targets\n');
  setConfig(root, (c) => { c.modules.export = false; });
  const { code, out } = await setup(root);
  assert.equal(code, 0);
  assert.ok(!exists(root, '.uxagent/skills/design-export'));
  assert.ok(!exists(root, '.uxagent/scripts/design-export/index.mjs'));
  for (const dir of ['.claude', '.cursor', '.agents']) assert.ok(!exists(root, `${dir}/skills/design-export`), dir);
  assert.doesNotMatch(read(root, 'AGENTS.md'), /skills\/design-export\//);
  assert.match(out, /Removed \d+ files in /);
  // A file the project changed is never deleted. It is reported once, then it is theirs.
  assert.equal(read(root, '.uxagent/scripts/design-export/platforms/targets.mjs'), '// our own targets\n');
  assert.match(out, /targets\.mjs: uxagent no longer installs it .* but it was changed here, so it was not deleted\./);
  assert.ok(!('.uxagent/scripts/design-export/platforms/targets.mjs' in readJson(root, '.uxagent/lock.json').copied));
  // The docs stay: they are copied whole, whatever the modules.
  assert.ok(exists(root, '.uxagent/context/design-system-platforms.md'));
  assert.ok(exists(root, '.uxagent/skills/uxagent-setup/SKILL.md'));
  assert.equal((await setup(root, ['--check'])).code, 0);

  // Turned on again, everything comes back, except the file that is now the project's.
  setConfig(root, (c) => { delete c.modules.export; });
  const back = await setup(root);
  assert.ok(exists(root, '.uxagent/scripts/design-export/index.mjs') && exists(root, '.claude/skills/design-export/SKILL.md'));
  assert.equal(read(root, '.uxagent/scripts/design-export/platforms/targets.mjs'), '// our own targets\n');
  assert.match(back.out, /targets\.mjs: it was already here and uxagent did not write it\./);
});

test('workflow, lint, and ci each carry their own files and can be turned on one at a time', async () => {
  const root = await installed({ 'package.json': JSON.stringify({ name: 'app', dependencies: { react: '^19.0.0' } }), 'src/main.tsx': '' }, []);
  setConfig(root, (c) => { c.agents = ['claude', 'cursor']; });
  await setup(root);
  const has = () => ({
    pr: exists(root, '.uxagent/skills/uxagent-pr/SKILL.md'),
    prStub: exists(root, '.claude/skills/uxagent-pr/SKILL.md'),
    gitRule: exists(root, '.cursor/rules/ux-git-workflow.mdc'),
    prTemplate: exists(root, '.github/pull_request_template.md'),
    ciWorkflow: exists(root, '.github/workflows/ci.yml'),
    gitRoute: /git-workflow\.md/.test(read(root, 'AGENTS.md')),
  });
  assert.deepEqual(has(), { pr: false, prStub: false, gitRule: false, prTemplate: false, ciWorkflow: false, gitRoute: false });
  assert.ok(!exists(root, '.agents') && !exists(root, 'GEMINI.md'), 'only the configured agent tools are wired');

  setConfig(root, (c) => { c.modules.ci = true; });
  await setup(root);
  assert.deepEqual(has(), { pr: false, prStub: false, gitRule: false, prTemplate: false, ciWorkflow: true, gitRoute: false });

  setConfig(root, (c) => { c.modules.workflow = true; });
  await setup(root);
  assert.deepEqual(has(), { pr: true, prStub: true, gitRule: true, prTemplate: true, ciWorkflow: true, gitRoute: true });

  // `lint` carries checklist items only; turning it on writes no file but the status rows stay as they are.
  const before = snapshot(root);
  setConfig(root, (c) => { c.modules.lint = true; });
  await setup(root);
  const after = snapshot(root);
  delete before['.uxagent/config.json'];
  delete after['.uxagent/config.json'];
  assert.deepEqual(after, before);
});

test('a skill that is opted out is not copied, and neither is its script or what it needs', async () => {
  const root = await installed();
  setConfig(root, (c) => { c.skills['design-validator'] = false; c.agents = ['claude']; });
  const { out } = await setup(root);
  assert.ok(!exists(root, '.uxagent/skills/design-validator'));
  assert.ok(!exists(root, '.uxagent/scripts/design-validator'));
  assert.ok(!exists(root, '.claude/skills/design-validator'));
  assert.doesNotMatch(read(root, 'AGENTS.md'), /skills\/design-validator\//);
  assert.ok(exists(root, '.uxagent/scripts/design-tokens/index.mjs'));
  // Stylelint is the validator's. With the validator out, nobody asks for it.
  assert.match(out, /^Not installed: uxagent@\d+\.\d+\.\d+\.$/m);
  assert.doesNotMatch(out, /stylelint/);
  // Dropping agent tools removes their stubs and entry files.
  for (const rel of ['.cursor', '.agents', 'GEMINI.md', '.github/copilot-instructions.md']) assert.ok(!exists(root, rel), rel);

  setConfig(root, (c) => { delete c.skills['design-validator']; });
  await setup(root);
  assert.ok(exists(root, '.uxagent/scripts/design-validator/plugin.mjs') && exists(root, '.claude/skills/design-validator/SKILL.md'));
});

test('a file that is already where a copy would go, and that uxagent did not write, is left alone', async () => {
  const root = await installed({ '.uxagent/skills/design-tokens/SKILL.md': 'Somebody else wrote this.\n' });
  assert.equal(read(root, SKILL), 'Somebody else wrote this.\n');
  assert.ok(!(SKILL in readJson(root, '.uxagent/lock.json').copied));
  const { out } = await setup(root);
  assert.match(out, /\.uxagent\/skills\/design-tokens\/SKILL\.md: it was already here and uxagent did not write it\./);
  assert.equal((await setup(root, ['--reset', '--yes'])).code, 0);
  assert.equal(read(root, SKILL), 'Somebody else wrote this.\n', 'not even a full reset replaces it');
});

test('a lost lock file is rebuilt from the files that still match, without rewriting them', async () => {
  const root = await installed();
  write(root, SKILL, 'Edited before the lock went.\n');
  const lock = read(root, '.uxagent/lock.json');
  remove(root, '.uxagent/lock.json');
  const before = snapshot(root);
  const { code, out } = await setup(root);
  assert.equal(code, 0);
  assert.match(out, /set up uxagent \S+ from the config that was already here/);
  const rebuilt = readJson(root, '.uxagent/lock.json');
  const original = JSON.parse(lock);
  delete original.copied[SKILL];
  assert.deepEqual(rebuilt, original);
  const after = snapshot(root);
  delete after['.uxagent/lock.json'];
  assert.deepEqual(after, before);
});

test('an update from another version says so', async () => {
  const root = await installed();
  setLock(root, (lock) => { lock.uxagent = '0.0.1'; });
  assert.equal((await setup(root, ['--check'])).code, 1);
  const { out } = await setup(root);
  assert.match(out, /updated from uxagent 0\.0\.1 to /);
  assert.equal((await setup(root, ['--check'])).code, 0);
});

test('a lock file git left conflict markers in gets a plain message, and nothing is changed', async () => {
  const root = await installed();
  const lock = read(root, '.uxagent/lock.json');
  write(root, '.uxagent/lock.json', `<<<<<<< HEAD\n${lock}=======\n${lock}>>>>>>> other-branch\n`);
  const before = snapshot(root);
  await assert.rejects(setup(root), (err) => {
    assert.ok(err instanceof ConfigError);
    assert.match(err.message, /\.uxagent\/lock\.json has git conflict markers/);
    assert.match(err.message, /git checkout --ours \.uxagent\/lock\.json/);
    return true;
  });
  await assert.rejects(setup(root, ['--check']), ConfigError);
  assert.deepEqual(snapshot(root), before);
});

test('a lock file that is not JSON for another reason names the file', async () => {
  const root = await installed();
  write(root, '.uxagent/lock.json', '{ "lock": 1, ');
  await assert.rejects(setup(root, ['--check']), (err) => {
    assert.ok(err instanceof ConfigError);
    assert.match(err.message, /Could not read \.uxagent\/lock\.json/);
    return true;
  });
});

test('setup never writes through a link that leaves the project, and stops before the first write', async () => {
  const root = await installed();
  const elsewhere = fs.mkdtempSync(path.join(path.dirname(root), 'elsewhere-'));
  fs.writeFileSync(path.join(elsewhere, 'SKILL.md'), read(root, SKILL));

  // A copied file replaced by a link to a file outside the project.
  remove(root, SKILL);
  fs.symlinkSync(path.join(elsewhere, 'SKILL.md'), path.join(root, SKILL));
  behind(root, SKILL);
  remove(root, STUB);
  const before = snapshot(root);
  await assert.rejects(setup(root), (err) => {
    assert.ok(err instanceof ConfigError);
    assert.match(err.message, /stopped before changing anything/);
    assert.ok(err.message.includes(SKILL));
    return true;
  });
  assert.deepEqual(snapshot(root), before);
  assert.ok(!exists(root, STUB), 'nothing else was written either');
  assert.equal(fs.readFileSync(path.join(elsewhere, 'SKILL.md'), 'utf8'), 'An older version.\n', 'the file outside is as it was');

  // A folder on the way to a file, linked to a folder outside the project.
  fs.rmSync(path.join(root, SKILL));
  write(root, SKILL, fs.readFileSync(path.join(elsewhere, 'SKILL.md'), 'utf8'));
  fs.rmSync(path.join(root, path.dirname(path.dirname(STUB))), { recursive: true });
  fs.symlinkSync(elsewhere, path.join(root, path.dirname(path.dirname(STUB))));
  await assert.rejects(setup(root), ConfigError);
  assert.deepEqual(fs.readdirSync(elsewhere), ['SKILL.md']);
});

test('a link that stays inside the project is written through as before', async () => {
  const root = await installed();
  const stubs = path.dirname(path.dirname(STUB));
  fs.renameSync(path.join(root, stubs), path.join(root, 'shared-skills'));
  fs.symlinkSync(path.join(root, 'shared-skills'), path.join(root, stubs));
  fs.rmSync(path.join(root, 'shared-skills', path.relative(stubs, STUB)));
  const result = await setup(root);
  assert.equal(result.code, 0);
  assert.ok(exists(root, path.join('shared-skills', path.relative(stubs, STUB))));
});

test('a name under `skills` that is no skill stops setup, with the names that exist', async () => {
  const root = await installed();
  setConfig(root, (config) => { config.skills = { 'design-tokns': false }; });
  const before = snapshot(root);
  await assert.rejects(setup(root), (err) => {
    assert.ok(err instanceof ConfigError);
    assert.match(err.message, /Unknown skill `design-tokns` under `skills` in \.uxagent\/config\.json/);
    assert.match(err.message, /design-tokens/);
    return true;
  });
  assert.deepEqual(snapshot(root), before);
});

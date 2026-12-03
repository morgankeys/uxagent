// `npx uxagent setup` in a project that is already set up: what it replaces, what it leaves
// alone, what it stops on, and `--check` and `--reset`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { ConfigError, loadConfig } from '../../src/config/load.mjs';
import { plan } from '../../src/setup/plan.mjs';
import { blobHash } from '../../src/setup/reference.mjs';
import { PKG, exists, installed, read, readJson, remove, setConfig, setLock, setup, snapshot, write } from './helpers.mjs';

const SKILL = '.uxagent/.library/skills/design-tokens/SKILL.md';
const DOC = '.uxagent/.library/context/design-system.md';
const STUB = '.claude/skills/design-tokens/SKILL.md';
const reference = (rel) => fs.readFileSync(path.join(PKG, rel), 'utf8');

// Makes a library file look as if it was written by an older uxagent: untouched since,
// but behind what the package ships now.
function behind(root, rel, old = 'An older version.\n') {
  write(root, rel, old);
  setLock(root, (lock) => { lock.library[rel] = { ...lock.library[rel], ref: blobHash(old) }; });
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
  assert.match(stale.out, /Would update \.uxagent\/\.library\/skills\/design-tokens\/SKILL\.md/);
  assert.match(stale.out, /Would create \.claude\/skills\/design-tokens\/SKILL\.md/);
  assert.deepEqual(snapshot(root), before, '--check writes nothing');

  // The same plan, applied.
  const applied = await setup(root);
  assert.equal(applied.code, 0);
  assert.match(applied.out, /Updated \.uxagent\/\.library\/skills\/design-tokens\/SKILL\.md/);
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

test('an untouched library file is replaced when uxagent\'s version changes, and the lock follows', async () => {
  const root = await installed();
  behind(root, SKILL);
  behind(root, DOC, '# old\n');
  const { code, out } = await setup(root);
  assert.equal(code, 0);
  assert.match(out, /^uxagent setup: updated\.$/m);
  assert.equal(read(root, SKILL), reference('agents/skills/design-tokens/SKILL.md'));
  assert.equal(read(root, DOC), reference('agents/context/design-system.md'));
  assert.deepEqual(readJson(root, '.uxagent/lock.json').library[SKILL], { ref: blobHash(read(root, SKILL)) });
});

test('a library file that was edited stops setup, which changes nothing and says the two ways out', async () => {
  const root = await installed();
  const mine = `${read(root, SKILL)}\nOur own step.\n`;
  write(root, SKILL, mine);
  remove(root, STUB); // something a run would otherwise put back
  const before = snapshot(root);

  const { code, out } = await setup(root);
  assert.equal(code, 1);
  assert.deepEqual(snapshot(root), before, 'nothing is written, the edited file least of all');
  assert.match(out, /^uxagent setup: stopped before changing anything\.$/m);
  assert.match(out, /A file in \.uxagent\/\.library\/ was edited in this project\. That folder is uxagent's: setup rewrites it on every update, so an edit there does not last\./);
  assert.match(out, /^ {4}\.uxagent\/\.library\/skills\/design-tokens\/SKILL\.md$/m);
  assert.match(out, /To keep the edit: `npx uxagent customize skills\/design-tokens`\. It makes the skill this project's own, edit included, in \.uxagent\/customizations\/skills\/design-tokens\/\./);
  assert.match(out, /To drop it: `npx uxagent setup --reset \.uxagent\/\.library\/skills\/design-tokens`\./);
  assert.match(out, /Then run `npx uxagent setup` again\./);

  // --check says the same, and what a run would do once the file is dealt with.
  const check = await setup(root, ['--check']);
  assert.equal(check.code, 1);
  assert.match(check.out, /--check: `npx uxagent setup` would stop, having changed nothing\./);
  assert.match(check.out, /npx uxagent customize skills\/design-tokens/);
  assert.match(check.out, /After that, it would make these changes:\n {2}Would create \.claude\/skills\/design-tokens\/SKILL\.md/);
  assert.deepEqual(snapshot(root), before);

  // It makes no difference whether uxagent's version has moved on since.
  setLock(root, (lock) => { lock.library[SKILL].ref = blobHash('what it was written from'); });
  assert.equal((await setup(root)).code, 1);
  assert.equal(read(root, SKILL), mine);
  const result = plan(loadConfig({ root }));
  assert.deepEqual(result.edited, [{ path: SKILL, skill: 'design-tokens' }]);
  assert.ok(!result.writes.some((w) => w.path === SKILL));

  // Dropping the edit lets the run go ahead.
  assert.equal((await setup(root, ['--reset', '.uxagent/.library/skills/design-tokens'])).code, 0);
  const after = await setup(root);
  assert.equal(after.code, 0, after.out);
  assert.equal(read(root, SKILL), reference('agents/skills/design-tokens/SKILL.md'));
  assert.ok(exists(root, STUB));
});

test('an edited doc is named too: docs are added to in customizations/, not edited', async () => {
  const root = await installed();
  write(root, DOC, `${read(root, DOC)}\nOur own rule.\n`);
  write(root, SKILL, `${read(root, SKILL)}\nOur own step.\n`);
  const { code, out } = await setup(root);
  assert.equal(code, 1);
  assert.match(out, /2 files in \.uxagent\/\.library\/ were edited in this project\./);
  assert.match(out, /^ {4}\.uxagent\/\.library\/context\/design-system\.md$/m);
  assert.match(out, /uxagent's docs are added to, not edited\. Put what this project adds in a file of its own under \.uxagent\/customizations\/ \(\.uxagent\/customizations\/context\/ for a convention it has learned\), with a row for it in AGENTS\.md\./);
  assert.match(out, /Then drop the edit: `npx uxagent setup --reset \.uxagent\/\.library\/context\/design-system\.md`\./);
  assert.match(out, /npx uxagent customize skills\/design-tokens/);
  assert.equal((await setup(root, ['--reset', DOC, SKILL])).code, 0);
  assert.equal((await setup(root, ['--check'])).code, 0);
});

test('a library file that differs in line endings only counts as untouched', async () => {
  const root = await installed();
  write(root, SKILL, read(root, SKILL).replace(/\n/g, '\r\n'));
  assert.equal((await setup(root, ['--check'])).code, 0);
  // An update keeps the line endings the checkout has.
  setLock(root, (lock) => { lock.library[SKILL].ref = blobHash('An older version.\n'); });
  write(root, SKILL, 'An older version.\r\n');
  const { code } = await setup(root);
  assert.equal(code, 0);
  assert.equal(read(root, SKILL), reference('agents/skills/design-tokens/SKILL.md').replace(/\n/g, '\r\n'));
  assert.equal((await setup(root, ['--check'])).code, 0);
});

test('an edited stub is left alone and reported, and does not stop the run', async () => {
  const root = await installed();
  write(root, STUB, `${read(root, STUB)}\nMy note.\n`);
  behind(root, SKILL);
  const { code, out } = await setup(root);
  assert.equal(code, 0);
  assert.match(read(root, STUB), /My note\./);
  assert.equal(read(root, SKILL), reference('agents/skills/design-tokens/SKILL.md'), 'the rest of the update is made');
  assert.match(out, /Changed in this project, and left as it is:\n {2}\.claude\/skills\/design-tokens\/SKILL\.md\n {2}To take uxagent's version of a file: `npx uxagent setup --reset <file>`\. To keep yours, do nothing\./);
  // Nothing would change, so --check passes; it still says what was left alone.
  const check = await setup(root, ['--check']);
  assert.equal(check.code, 0);
  assert.match(check.out, /\.claude\/skills\/design-tokens\/SKILL\.md/);
});

test('--reset <file> restores one file and nothing else', async () => {
  const root = await installed();
  write(root, SKILL, 'Mine.\n');
  write(root, DOC, '# mine\n');
  write(root, STUB, 'Mine.\n');

  const { code, out } = await setup(root, ['--reset', SKILL]);
  assert.equal(code, 0, out);
  assert.match(out, /Restored \.uxagent\/\.library\/skills\/design-tokens\/SKILL\.md/);
  assert.equal(read(root, SKILL), reference('agents/skills/design-tokens/SKILL.md'));
  assert.equal(read(root, DOC), '# mine\n', 'other changed files are not touched');
  assert.equal(read(root, STUB), 'Mine.\n');
  assert.doesNotMatch((await setup(root)).out, /skills\/design-tokens`/, 'the skill is no longer named as edited');

  // A stub, a folder, and a file that is missing all work the same way.
  assert.equal((await setup(root, ['--reset', STUB])).code, 0);
  assert.match(read(root, STUB), /Read and follow/);
  write(root, '.uxagent/.library/context/git-workflow.md', '# mine too\n');
  remove(root, '.uxagent/.library/context/guiding-users.md');
  const folder = await setup(root, ['--reset', '.uxagent/.library/context/']);
  assert.match(folder.out, /Restored \.uxagent\/\.library\/context\/design-system\.md/);
  assert.match(folder.out, /Restored \.uxagent\/\.library\/context\/git-workflow\.md/);
  assert.match(folder.out, /Created \.uxagent\/\.library\/context\/guiding-users\.md/);
  assert.match(folder.out, /Already uxagent's version: \.uxagent\/\.library\/context\/repo-structure\.md/);
  assert.equal((await setup(root, ['--check'])).code, 0);

  // Run from a subfolder, a path may be relative to that folder or to the root.
  write(root, SKILL, 'Mine again.\n');
  const { cli } = await import('../../src/setup/index.mjs');
  assert.equal(await cli(['--reset', 'design-tokens/SKILL.md'], { cwd: path.join(root, '.uxagent/.library/skills'), log: () => {} }), 0);
  assert.equal(read(root, SKILL), reference('agents/skills/design-tokens/SKILL.md'));
});

test('--reset <file> refuses what uxagent did not write, and says what to do instead', async () => {
  const mine = '---\nname: design-export\n---\nOurs.\n';
  const root = await installed({ '.claude/skills/design-export/SKILL.md': mine });
  write(root, '.uxagent/customizations/context/codebase/ports.md', 'Port 5173.\n');
  write(root, '.uxagent/customizations/scripts/design-tokens/index.mjs', 'export const cli = () => 0;\n');
  const before = snapshot(root);
  const cases = [
    ['.claude/skills/design-export/SKILL.md', /was not written by uxagent, so it was left alone\. To have uxagent's version, delete the file/],
    ['.uxagent/customizations/context/codebase/ports.md', /is the project's own, and setup never resets it\./],
    ['.uxagent/customizations/scripts/design-tokens', /is this project's own version, and setup never resets it\. To go back to uxagent's: `npx uxagent customize scripts\/design-tokens --remove`\./],
    ['.uxagent/customizations', /is the project's own, and setup never resets it\./],
    ['.uxagent/config.json', /is not a file that setup writes in this project/],
    ['design-system/README.md', /is not a file that setup writes/],
    ['../outside.md', /is not a file that setup writes/],
    ['.uxagent/.library/skills/uxagent-pr/SKILL.md', /is not a file that setup writes in this project/], // its module is off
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
  write(root, DOC, '# rewritten for us\n');
  write(root, STUB, 'Mine.\n');
  // What a reset must never touch.
  setConfig(root, (c) => { c.apps[0].stack.framework = 'sveltekit'; });
  write(root, '.uxagent/customizations/context/README.md', 'Our notes.\n');
  write(root, '.uxagent/customizations/context/ux/users.md', 'What we learned.\n');
  write(root, '.uxagent/customizations/scripts/design-export/index.mjs', 'export const cli = () => 0;\n');
  write(root, 'design-system/README.md', '# Ours\n');
  write(root, 'ux/README.md', '# Ours\n');
  const statusFile = read(root, '.uxagent/setup-status.md').replace('| `project-install` | todo | | |', '| `project-install` | done | 2026-01-01 | ok |');
  write(root, '.uxagent/setup-status.md', statusFile);
  const before = snapshot(root);

  // No terminal and no --yes: the list, the flag, exit code 3, and nothing changed.
  const asked = await setup(root, ['--reset']);
  assert.equal(asked.code, 3);
  assert.match(asked.out, /^Question: --reset will replace these 3 files, which were changed in this project, with uxagent's versions\./m);
  assert.match(asked.out, /^ {2}\.uxagent\/\.library\/skills\/design-tokens\/SKILL\.md$/m);
  assert.match(asked.out, /^ {2}\.uxagent\/\.library\/context\/design-system\.md$/m);
  assert.match(asked.out, /^ {2}\.claude\/skills\/design-tokens\/SKILL\.md$/m);
  assert.match(asked.out, /^ {2}Answer with: --yes \(to go ahead; leave it off to change nothing\)$/m);
  assert.match(asked.out, /^ {2}npx uxagent setup --reset --packages skip --yes$/m);
  assert.deepEqual(snapshot(root), before);

  // On a terminal, "no" changes nothing.
  const no = await setup(root, ['--reset'], { typed: ['n'] });
  assert.equal(no.code, 0);
  assert.match(no.out, /Go ahead\? \[y\/N\]/);
  assert.match(no.out, /nothing was changed/);
  assert.deepEqual(snapshot(root), before);

  // "Yes" (or --yes) puts every skill, doc, and stub back.
  const yes = await setup(root, ['--reset'], { typed: ['y'] });
  assert.equal(yes.code, 0, yes.out);
  assert.match(yes.out, /Restored \.uxagent\/\.library\/skills\/design-tokens\/SKILL\.md/);
  assert.equal(read(root, SKILL), reference('agents/skills/design-tokens/SKILL.md'));
  assert.equal(read(root, DOC), reference('agents/context/design-system.md'));
  assert.match(read(root, STUB), /Read and follow/);
  // The config, setup status, customizations, ux/, and design-system/ are as they were.
  const after = snapshot(root);
  for (const rel of Object.keys(before)) {
    if ([SKILL, DOC, STUB, '.uxagent/lock.json'].includes(rel)) continue;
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

test('nothing in .uxagent/customizations/ is ever written, replaced, or removed by setup', async () => {
  const root = await installed();
  const own = {
    '.uxagent/customizations/scripts/design-tokens/units.mjs': '// ours\n',
    '.uxagent/customizations/context/codebase/ports.md': 'Port 5173.\n',
    '.uxagent/customizations/reference/our-tooling.md': '# Ours\n',
    '.uxagent/customizations/context/README.md': 'Our notes.\n',
  };
  for (const [rel, text] of Object.entries(own)) write(root, rel, text);
  const lockBefore = read(root, '.uxagent/lock.json');
  const none = await setup(root);
  assert.equal(none.code, 0);
  assert.match(none.out, /up to date/, 'a customization is not a change setup has to make');
  assert.equal(read(root, '.uxagent/lock.json'), lockBefore, 'and the lock records nothing about it');

  // An update, a module turned off, and a full reset all leave every file there as it is.
  behind(root, SKILL);
  setLock(root, (lock) => { lock.uxagent = '0.0.1'; });
  await setup(root);
  setConfig(root, (c) => { c.modules.tokens = false; });
  await setup(root);
  await setup(root, ['--reset', '--yes']);
  for (const [rel, text] of Object.entries(own)) assert.equal(read(root, rel), text, rel);
  assert.ok(!Object.keys(readJson(root, '.uxagent/lock.json').library).some((rel) => rel.startsWith('.uxagent/customizations/')));
});

test('--adapted, --merged, and --modified are gone: each is an unknown option, and nothing changes', async () => {
  const root = await installed();
  const before = snapshot(root);
  for (const args of [['--adapted', SKILL], ['--merged', SKILL], ['--modified', 'merge'], ['--adapted']]) {
    const result = await setup(root, args);
    assert.equal(result.code, 2, args.join(' '));
    assert.match(result.err, new RegExp(`uxagent setup: Unknown option \`${args[0]}\`\\. See \`npx uxagent setup --help\`\\.`));
  }
  assert.deepEqual(snapshot(root), before);
});

test('a module turned off after install takes its skills, stubs, and rows with it', async () => {
  const root = await installed();
  setConfig(root, (c) => { c.modules.export = false; });
  const { code, out } = await setup(root);
  assert.equal(code, 0);
  assert.ok(!exists(root, '.uxagent/.library/skills/design-export'));
  for (const dir of ['.claude', '.agents']) assert.ok(!exists(root, `${dir}/skills/design-export`), dir);
  assert.doesNotMatch(read(root, 'AGENTS.md'), /skills\/design-export\//);
  assert.match(out, /Removed \.uxagent\/\.library\/skills\/design-export\/SKILL\.md/);
  // The docs stay: they are written whole, whatever the modules.
  assert.ok(exists(root, '.uxagent/.library/context/design-system-platforms.md'));
  assert.ok(exists(root, '.uxagent/.library/skills/uxagent-setup/SKILL.md'));
  assert.equal((await setup(root, ['--check'])).code, 0);
  // The command goes with the skill, though its script is still in the package.
  setConfig(root, (c) => { delete c.modules.export; });
  await setup(root);
  assert.ok(exists(root, '.uxagent/.library/skills/design-export/SKILL.md') && exists(root, '.claude/skills/design-export/SKILL.md'));

  // A stub the project changed is never deleted. It is reported once, then it is theirs.
  const stub = '.claude/skills/design-export/SKILL.md';
  write(root, stub, 'Our own version of the stub.\n');
  setConfig(root, (c) => { c.modules.export = false; });
  const off = await setup(root);
  assert.equal(read(root, stub), 'Our own version of the stub.\n');
  assert.match(off.out, /\.claude\/skills\/design-export\/SKILL\.md: uxagent no longer installs it .* but it was changed here, so it was not deleted\./);
  assert.ok(!(stub in readJson(root, '.uxagent/lock.json').generated));
  setConfig(root, (c) => { delete c.modules.export; });
  const back = await setup(root);
  assert.equal(read(root, stub), 'Our own version of the stub.\n');
  assert.match(back.out, /\.claude\/skills\/design-export\/SKILL\.md: the project has its own `design-export` skill, so uxagent's is not offered to claude\./);
});

test('workflow, lint, and ci each carry their own files and can be turned on one at a time', async () => {
  const root = await installed({ 'package.json': JSON.stringify({ name: 'app', dependencies: { react: '^19.0.0' } }), 'src/main.tsx': '' }, []);
  setConfig(root, (c) => { c.agents = ['claude', 'cursor']; });
  await setup(root);
  const has = () => ({
    pr: exists(root, '.uxagent/.library/skills/uxagent-pr/SKILL.md'),
    prStub: exists(root, '.claude/skills/uxagent-pr/SKILL.md'),
    gitRule: exists(root, '.cursor/rules/ux-git-workflow.mdc'),
    prTemplate: exists(root, '.github/pull_request_template.md'),
    ciWorkflow: exists(root, '.github/workflows/ci.yml'),
    gitRoute: /git-workflow\.md/.test(read(root, 'AGENTS.md')),
  });
  assert.deepEqual(has(), { pr: false, prStub: false, gitRule: false, prTemplate: false, ciWorkflow: false, gitRoute: false });
  assert.ok(!exists(root, 'GEMINI.md') && !exists(root, '.github/copilot-instructions.md'), 'only the configured agent tools are wired');
  assert.ok(exists(root, '.agents/skills/design-tokens/SKILL.md') && !exists(root, '.cursor/skills'), 'Cursor reads the shared skills folder');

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

test('a skill that is opted out is not written, and what its script needs is not asked for', async () => {
  const root = await installed();
  setConfig(root, (c) => { c.skills['design-validator'] = false; c.agents = ['claude']; });
  const { out } = await setup(root);
  assert.ok(!exists(root, '.uxagent/.library/skills/design-validator'));
  assert.ok(!exists(root, '.claude/skills/design-validator'));
  assert.doesNotMatch(read(root, 'AGENTS.md'), /skills\/design-validator\//);
  assert.ok(exists(root, '.uxagent/.library/skills/design-tokens/SKILL.md'));
  // Stylelint is the validator's. With the validator out, nobody asks for it.
  assert.doesNotMatch(out, /Not installed|stylelint/);
  // Dropping agent tools removes their stubs and entry files.
  for (const rel of ['.cursor', '.agents', 'GEMINI.md', '.github/copilot-instructions.md']) assert.ok(!exists(root, rel), rel);

  setConfig(root, (c) => { delete c.skills['design-validator']; });
  await setup(root);
  assert.ok(exists(root, '.uxagent/.library/skills/design-validator/SKILL.md') && exists(root, '.claude/skills/design-validator/SKILL.md'));
});

test('skill stubs an earlier setup wrote for Cursor are removed: it reads .agents/skills/', async () => {
  const root = await installed();
  // As that setup left them: a stub per skill in .cursor/skills/, recorded in the lock.
  const stub = read(root, '.agents/skills/design-tokens/SKILL.md');
  const old = '.cursor/skills/design-tokens/SKILL.md';
  const edited = '.cursor/skills/design-export/SKILL.md';
  write(root, old, stub);
  write(root, edited, `${stub}\nOur note.\n`);
  setLock(root, (lock) => { for (const rel of [old, edited]) lock.generated[rel] = { ref: blobHash(stub) }; });
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.ok(!exists(root, old));
  assert.match(out, /Removed \.cursor\/skills\/design-tokens\/SKILL\.md/);
  // One that was changed is left, and said.
  assert.match(read(root, edited), /Our note\./);
  assert.match(out, /\.cursor\/skills\/design-export\/SKILL\.md: uxagent no longer installs it/);
  // Cursor's rules are not skills, and stay.
  assert.ok(exists(root, '.cursor/rules/ux-design-system.mdc'));
  assert.equal((await setup(root, ['--check'])).code, 0);
});

test('a file that is already where a library file would go, and that uxagent did not write, is left alone', async () => {
  const root = await installed({ '.uxagent/.library/skills/design-tokens/SKILL.md': 'Somebody else wrote this.\n' });
  assert.equal(read(root, SKILL), 'Somebody else wrote this.\n');
  assert.ok(!(SKILL in readJson(root, '.uxagent/lock.json').library));
  const { out } = await setup(root);
  assert.match(out, /\.uxagent\/\.library\/skills\/design-tokens\/SKILL\.md: it was already here and uxagent did not write it\./);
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
  delete original.library[SKILL];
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

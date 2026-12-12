// `npx uxagent customize`: making a script or a skill the project's own, and looking
// after the ones it has.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import { locateScript } from '../../src/cli/index.mjs';
import { cli, relink } from '../../src/setup/customize.mjs';
import { PKG, exists, installed, laterRelease, linkPackages, read, readJson, setConfig, setup, snapshot, tempRepo, write } from './helpers.mjs';

// Runs `npx uxagent customize <args>` in `root`, with no terminal unless `typed` gives the
// lines a person types.
async function customize(root, args = [], { typed = null } = {}) {
  const out = [];
  const err = [];
  const input = new PassThrough();
  const output = new PassThrough();
  output.on('data', (chunk) => out.push(String(chunk).replace(/\n$/, '')));
  if (typed) input.end(typed.map((line) => `${line}\n`).join(''));
  const code = await cli(args, { cwd: root, log: (line = '') => out.push(line), error: (line = '') => err.push(line), input, output, interactive: typed !== null });
  return { code, out: out.join('\n'), err: err.join('\n') };
}

const reference = (rel) => fs.readFileSync(path.join(PKG, rel), 'utf8');
const files = (dir) => fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(dir, path.join(e.parentPath, e.name))).sort();
const OWN_SCRIPT = '.uxagent/customizations/scripts/design-tokens';
const OWN_SKILL = '.uxagent/customizations/skills/design-tokens';
const LIB_SKILL = '.uxagent/.library/skills/design-tokens/SKILL.md';

// Every relative Markdown link in a file leads to a file that exists.
function brokenLinks(root, rel) {
  const broken = [];
  for (const [, target] of read(root, rel).matchAll(/\]\(([^)\s]+)\)/g)) {
    const file = target.replace(/[#?].*$/, '');
    if (!file || /^[a-z]+:/i.test(file)) continue;
    if (!fs.existsSync(path.resolve(root, path.dirname(rel), file))) broken.push(target);
  }
  return broken;
}

test('with nothing customized, it says so, and how to start', async () => {
  const root = await installed();
  const before = snapshot(root);
  const { code, out } = await customize(root);
  assert.equal(code, 0);
  assert.match(out, /^uxagent customize: this project has no customizations\. It runs uxagent \S+'s scripts and skills as they are\.$/m);
  assert.match(out, /npx uxagent customize scripts\/<name>/);
  assert.deepEqual(snapshot(root), before);
  // Outside a project there is nothing to customize.
  const outside = await customize(tempRepo());
  assert.equal(outside.code, 2);
  assert.match(outside.err, /No \.uxagent\/config\.json found here or in a parent folder\. Run `npx uxagent setup` first\./);
  assert.equal((await customize(tempRepo(), ['--help'])).code, 0);
});

test('a script: its folder is copied into customizations/scripts/, and the command runs that version', async () => {
  const root = await installed();
  linkPackages(root);
  const lock = read(root, '.uxagent/lock.json');
  const { code, out } = await customize(root, ['scripts/design-tokens']);
  assert.equal(code, 0, out);
  // The whole folder, byte for byte.
  assert.deepEqual(files(path.join(root, OWN_SCRIPT)), files(path.join(PKG, 'scripts/design-tokens')));
  for (const rel of files(path.join(PKG, 'scripts/design-tokens'))) assert.equal(read(root, `${OWN_SCRIPT}/${rel}`), reference(`scripts/design-tokens/${rel}`), rel);
  assert.match(out, /^uxagent customize: scripts\/design-tokens is now this project's own\.$/m);
  assert.match(out, /Copied \d+ files into \.uxagent\/customizations\/scripts\/design-tokens\/\./);
  assert.match(out, /`npx uxagent design-tokens` runs that version from now on\./);
  assert.match(out, /Commit it before you edit it, so that git shows your changes apart from uxagent's version of the script\./);
  // Customizing a script does not customize its skill: it says so.
  assert.match(out, /Its skill still describes uxagent's script\. If your changes alter what the skill should say, customize it too: `npx uxagent customize skills\/design-tokens`\./);
  assert.ok(!exists(root, '.uxagent/customizations/skills'));
  assert.equal(read(root, LIB_SKILL), reference('agents/skills/design-tokens/SKILL.md'));
  // Nothing is recorded, and setup has nothing to do.
  assert.equal(read(root, '.uxagent/lock.json'), lock);
  assert.equal((await setup(root, ['--check'])).code, 0);
  // The launcher runs it.
  assert.equal(locateScript('design-tokens', root).own, true);
  write(root, `${OWN_SCRIPT}/index.mjs`, "export const cli = () => { console.log('ours'); return 0; };\n");
  assert.equal(spawnSync(process.execPath, [path.join(PKG, 'bin/uxagent.mjs'), 'design-tokens'], { cwd: root, encoding: 'utf8' }).stdout.trim(), 'ours');

  // Again: nothing changes, and the edit is safe.
  const again = await customize(root, ['scripts/design-tokens']);
  assert.equal(again.code, 0);
  assert.match(again.out, /scripts\/design-tokens is already this project's own, in \.uxagent\/customizations\/scripts\/design-tokens\/\. Nothing was changed\./);
  assert.match(read(root, `${OWN_SCRIPT}/index.mjs`), /ours/);

  // A script may be named by its command, or by a path that ends in its folder.
  assert.equal((await customize(root, ['scripts/stack-setup'])).code, 0);
  assert.ok(exists(root, '.uxagent/customizations/scripts/uxagent-stack-setup/index.mjs'));
  assert.match((await customize(root, ['.uxagent/customizations/scripts/design-tokens/'])).out, /already this project's own/);
  // The validator's script is what the editor loads its rules from.
  const validator = await customize(root, ['scripts/design-validator']);
  assert.match(validator.out, /run `npx uxagent editor-setup` again so it loads this version/);
  assert.doesNotMatch(out, /editor-setup/);
});

test('a skill: copied with its links rewritten, and the library, the stubs, and AGENTS.md point at it', async () => {
  const root = await installed();
  // Every module on, so every skill the setup skill links to is in the library.
  setConfig(root, (c) => { c.modules = { workflow: true, lint: true, ci: true }; });
  assert.equal((await setup(root)).code, 0);
  const lock = readJson(root, '.uxagent/lock.json');
  const { code, out } = await customize(root, ['skills/uxagent-setup']);
  assert.equal(code, 0, out);
  const own = '.uxagent/customizations/skills/uxagent-setup';
  assert.deepEqual(files(path.join(root, own)), ['SKILL.md', 'checklist.md']);
  // The text is uxagent's, but for the links that leave the skill's folder.
  const theirs = reference('agents/skills/uxagent-setup/SKILL.md');
  const ours = read(root, `${own}/SKILL.md`);
  assert.notEqual(ours, theirs);
  assert.equal(ours, relink(theirs, 'uxagent-setup', 'SKILL.md'));
  assert.equal(ours.replaceAll('](../../../.library/skills/', '](../').replaceAll('](../../../.library/', '](../../'), theirs, 'nothing else differs');
  assert.match(ours, /\]\(\.\.\/\.\.\/\.\.\/\.library\/context\/guiding-users\.md\)/);
  assert.match(ours, /\]\(checklist\.md[#)]/, 'a link inside the skill stays as it is');
  for (const file of ['SKILL.md', 'checklist.md']) assert.deepEqual(brokenLinks(root, `${own}/${file}`), [], file);
  // The library's files of the skill are pointers, and their links resolve.
  for (const file of ['SKILL.md', 'checklist.md']) {
    const pointer = `.uxagent/.library/skills/uxagent-setup/${file}`;
    assert.match(read(root, pointer), new RegExp(`^This project has its own version of the \`uxagent-setup\` skill\\. Read \\[\`${own.replace(/[./]/g, '\\$&')}/${file.replace('.', '\\.')}\`\\]`));
    assert.deepEqual(brokenLinks(root, pointer), []);
  }
  // Every link to the skill from another library doc still lands on a file.
  for (const rel of Object.keys(readJson(root, '.uxagent/lock.json').library).filter((file) => file.endsWith('.md'))) assert.deepEqual(brokenLinks(root, rel), [], rel);
  // The stubs and the routing table.
  for (const dir of ['.claude', '.agents']) assert.match(read(root, `${dir}/skills/uxagent-setup/SKILL.md`), /Read and follow `\.uxagent\/customizations\/skills\/uxagent-setup\/SKILL\.md`\./);
  assert.match(read(root, '.claude/skills/uxagent-setup/SKILL.md'), /This project has its own version of this skill, which is the file above\. To go back to uxagent's: `npx uxagent customize skills\/uxagent-setup --remove`\./);
  assert.match(read(root, '.claude/skills/design-tokens/SKILL.md'), /To change what this skill does in this project, run `npx uxagent customize skills\/design-tokens`, then edit the version that makes\./);
  assert.match(read(root, 'AGENTS.md'), /`\.uxagent\/customizations\/skills\/uxagent-setup\/SKILL\.md`/);
  assert.match(read(root, 'AGENTS.md'), /`\.uxagent\/customizations\/skills\/uxagent-setup\/checklist\.md`/);
  // What it says.
  assert.match(out, /^uxagent customize: skills\/uxagent-setup is now this project's own\.$/m);
  assert.match(out, /Copied 2 files into \.uxagent\/customizations\/skills\/uxagent-setup\/\./);
  assert.match(out, /Updated \.uxagent\/\.library\/skills\/uxagent-setup\/SKILL\.md/);
  assert.match(out, /Agents read that version from now on/);
  assert.match(out, /Commit it before you edit it/);
  assert.doesNotMatch(out, /Its script is still uxagent's/, 'setup has no script to customize');
  // The lock records the pointers setup wrote, and nothing about the customization.
  const after = readJson(root, '.uxagent/lock.json');
  assert.deepEqual(Object.keys(after.library), Object.keys(lock.library));
  assert.ok(!JSON.stringify(after).includes('customizations/skills'));
  assert.equal((await setup(root, ['--check'])).code, 0);

  // A skill with a script says the script is still uxagent's.
  const tokens = await customize(root, ['skills/design-tokens']);
  assert.match(tokens.out, /Its script is still uxagent's\. To change what `npx uxagent design-tokens` does: `npx uxagent customize scripts\/design-tokens`\./);
  assert.ok(!exists(root, '.uxagent/customizations/scripts'));
});

test('an edit made in the library is what the customization starts with, and setup runs again', async () => {
  const root = await installed();
  write(root, LIB_SKILL, `${read(root, LIB_SKILL)}\nOur own step, with [a link](../../context/design-system.md).\n`);
  assert.equal((await setup(root)).code, 1, 'setup stops on the edited file');
  const { code, out } = await customize(root, ['skills/design-tokens']);
  assert.equal(code, 0, out);
  assert.match(read(root, `${OWN_SKILL}/SKILL.md`), /Our own step, with \[a link\]\(\.\.\/\.\.\/\.\.\/\.library\/context\/design-system\.md\)\.\n$/);
  assert.deepEqual(brokenLinks(root, `${OWN_SKILL}/SKILL.md`), []);
  assert.match(out, /It has the edit that was made in \.uxagent\/\.library\/skills\/design-tokens\/ \(SKILL\.md\)\./);
  assert.match(read(root, LIB_SKILL), /^This project has its own version/);
  const run = await setup(root);
  assert.equal(run.code, 0, run.out);
  assert.match(run.out, /up to date/);
});

test('another edited library file stops it, before anything is copied', async () => {
  const root = await installed();
  const doc = '.uxagent/.library/context/design-system.md';
  write(root, doc, `${read(root, doc)}\nOurs.\n`);
  const before = snapshot(root);
  const { code, out } = await customize(root, ['skills/design-tokens']);
  assert.equal(code, 1);
  assert.match(out, /^uxagent customize: stopped before changing anything\.$/m);
  assert.match(out, /\.uxagent\/\.library\/context\/design-system\.md/);
  assert.match(out, /Then run `npx uxagent customize skills\/design-tokens` again\./);
  assert.deepEqual(snapshot(root), before);
  // A script does not go through setup, so nothing stops it.
  assert.equal((await customize(root, ['scripts/design-tokens'])).code, 0);
});

test('what cannot be customized says why', async () => {
  const root = await installed();
  const before = snapshot(root);
  for (const [args, where, message] of [
    [['skills/nope'], 'err', /uxagent has no skill called `nope`\. The skills are: uxagent-setup, /],
    [['scripts/nope'], 'err', /uxagent has no script called `nope`\. The scripts are: uxagent-create-prototype, /],
    [['scripts/uxagent-setup'], 'err', /`npx uxagent setup` always runs from the uxagent package and cannot be customized\. Its skill can: `npx uxagent customize skills\/uxagent-setup`\./],
    [['scripts/customize'], 'err', /`npx uxagent customize` always runs from the uxagent package/],
    [['scripts/figma-import'], 'err', /The skill `figma-import` has no script\. The skill itself can be customized: `npx uxagent customize skills\/figma-import`\./],
    [['context/design-system.md'], 'err', /is not a script or a skill\. Name one as `scripts\/<name>` or `skills\/<name>`/],
    [['design-tokens'], 'err', /is not a script or a skill/],
    [['skills/design-tokens', 'scripts/design-tokens'], 'err', /Name one script or skill at a time\./],
    [['--bogus'], 'err', /Unknown option `--bogus`\. See `npx uxagent customize --help`\./],
    [['--remove'], 'err', /--remove needs the customization it is about/],
    [['scripts/design-tokens', '--compare', '--remove'], 'err', /Use one of --changes, --compare, --take, and --remove at a time\./],
    [['scripts/design-tokens', '--since', '0.1.0'], 'err', /--since goes with --changes\./],
    [['scripts/design-tokens', '--changes', '--since', 'last-week'], 'err', /--since takes a version/],
    [['skills/uxagent-pr'], 'out', /the skill `uxagent-pr` is off in this project \(its module is off, or it is opted out under `skills` in \.uxagent\/config\.json\), so there is nothing to customize\./],
    [['scripts/design-tokens', '--compare'], 'out', /scripts\/design-tokens is not customized in this project \(there is no \.uxagent\/customizations\/scripts\/design-tokens\/\)\. Nothing was changed\./],
    [['skills/design-tokens', '--remove', '--yes'], 'out', /is not customized in this project/],
  ]) {
    const result = await customize(root, args);
    assert.equal(result.code, 2, args.join(' '));
    assert.match(result[where], message, args.join(' '));
  }
  assert.deepEqual(snapshot(root), before);
});

test('--compare shows this project\'s version against uxagent\'s, and a skill\'s rewritten links are not a difference', async () => {
  const root = await installed();
  await customize(root, ['skills/uxagent-setup']);
  await customize(root, ['scripts/design-tokens']);
  for (const key of ['skills/uxagent-setup', 'scripts/design-tokens']) {
    const same = await customize(root, [key, '--compare']);
    assert.equal(same.code, 0);
    assert.match(same.out, new RegExp(`${key} is the same as uxagent \\S+'s version, file for file\\.`), key);
    assert.match(same.out, /--remove` goes back to uxagent's, which then updates itself\./);
  }
  const before = snapshot(root);
  write(root, `${OWN_SCRIPT}/units.mjs`, read(root, `${OWN_SCRIPT}/units.mjs`).replace(/^/, '// our units\n'));
  write(root, `${OWN_SCRIPT}/ours.mjs`, 'export const ours = true;\n');
  fs.rmSync(path.join(root, OWN_SCRIPT, 'zip.mjs'));
  const { code, out } = await customize(root, ['scripts/design-tokens', '--compare']);
  assert.equal(code, 0);
  assert.match(out, /\.uxagent\/customizations\/scripts\/design-tokens\/ against uxagent \S+'s version \(lines with - are uxagent's, lines with \+ are this project's\):/);
  assert.match(out, /^units\.mjs {2}\(different\)\n {4}@@ .*\n {4}\+\/\/ our units$/m);
  assert.match(out, /^ours\.mjs {2}\(only in this project\)$/m);
  assert.match(out, /^zip\.mjs {2}\(only in uxagent's\)$/m);
  assert.doesNotMatch(out, /^index\.mjs/m, 'a file that is the same is not listed');
  assert.match(out, /--take <file>/);
  const after = snapshot(root);
  delete after[`${OWN_SCRIPT}/units.mjs`]; delete after[`${OWN_SCRIPT}/ours.mjs`];
  delete before[`${OWN_SCRIPT}/units.mjs`]; delete before[`${OWN_SCRIPT}/zip.mjs`];
  assert.deepEqual(after, before, '--compare writes nothing');
});

test('--take replaces one file with uxagent\'s, after a yes', async () => {
  const root = await installed();
  await customize(root, ['skills/design-tokens']);
  const theirs = read(root, `${OWN_SKILL}/SKILL.md`);
  write(root, `${OWN_SKILL}/SKILL.md`, 'Rewritten here.\n');
  write(root, `${OWN_SKILL}/extra.md`, 'Ours alone.\n');
  // No terminal and no --yes: the question, exit code 3, nothing changed.
  const asked = await customize(root, ['skills/design-tokens', '--take', 'SKILL.md']);
  assert.equal(asked.code, 3);
  assert.match(asked.out, /^Question: --take will replace \.uxagent\/customizations\/skills\/design-tokens\/SKILL\.md with uxagent \S+'s version of that file\. What this project changed in it is lost unless it is committed in git\.$/m);
  assert.match(asked.out, /^ {2}npx uxagent customize skills\/design-tokens --take SKILL\.md --yes$/m);
  assert.equal(read(root, `${OWN_SKILL}/SKILL.md`), 'Rewritten here.\n');
  const no = await customize(root, ['skills/design-tokens', '--take', 'SKILL.md'], { typed: ['n'] });
  assert.equal(no.code, 0);
  assert.match(no.out, /nothing was changed/);
  assert.equal(read(root, `${OWN_SKILL}/SKILL.md`), 'Rewritten here.\n');
  // Yes: that file is uxagent's again, links rewritten for where it is; the rest stays.
  const yes = await customize(root, ['skills/design-tokens', '--take', `${OWN_SKILL}/SKILL.md`, '--yes']);
  assert.equal(yes.code, 0, yes.out);
  assert.equal(read(root, `${OWN_SKILL}/SKILL.md`), theirs);
  assert.equal(read(root, `${OWN_SKILL}/extra.md`), 'Ours alone.\n');
  assert.match(yes.out, /SKILL\.md is now uxagent \S+'s version\. The rest of skills\/design-tokens is still this project's\./);
  assert.match((await customize(root, ['skills/design-tokens', '--take', 'SKILL.md', '--yes'])).out, /is already uxagent \S+'s version\. Nothing was changed\./);
  // A file uxagent's version does not have.
  const none = await customize(root, ['skills/design-tokens', '--take', 'extra.md', '--yes']);
  assert.equal(none.code, 2);
  assert.match(none.out, /uxagent's version of skills\/design-tokens has no file `extra\.md`\. Nothing was changed\.\n {2}Its files are: SKILL\.md\./);
});

test('--remove deletes the project\'s version after a yes, and uxagent\'s takes its place', async () => {
  const root = await installed();
  linkPackages(root);
  const pristine = snapshot(root);
  await customize(root, ['skills/design-tokens']);
  await customize(root, ['scripts/design-tokens']);
  await customize(root, ['scripts/design-validator']);
  write(root, `${OWN_SKILL}/SKILL.md`, 'Rewritten here.\n');
  const before = snapshot(root);

  const asked = await customize(root, ['skills/design-tokens', '--remove']);
  assert.equal(asked.code, 3);
  assert.match(asked.out, /^Question: --remove will delete \.uxagent\/customizations\/skills\/design-tokens\/ \(1 file\): this project's own version of the skill\. uxagent's version takes its place\. What this project changed is lost unless it is committed in git\.$/m);
  assert.match(asked.out, /^ {2}npx uxagent customize skills\/design-tokens --remove --yes$/m);
  assert.deepEqual(snapshot(root), before);
  assert.equal((await customize(root, ['skills/design-tokens', '--remove'], { typed: ['n'] })).code, 0);
  assert.deepEqual(snapshot(root), before);

  // The skill: the full skill is written back, and everything points at it again.
  const skill = await customize(root, ['skills/design-tokens', '--remove'], { typed: ['y'] });
  assert.equal(skill.code, 0, skill.out);
  assert.ok(!exists(root, OWN_SKILL));
  assert.equal(read(root, LIB_SKILL), reference('agents/skills/design-tokens/SKILL.md'));
  assert.match(read(root, '.claude/skills/design-tokens/SKILL.md'), /Read and follow `\.uxagent\/\.library\/skills\/design-tokens\/SKILL\.md`\./);
  assert.doesNotMatch(read(root, 'AGENTS.md'), /customizations\/skills\/design-tokens/);
  assert.match(skill.out, /deleted \.uxagent\/customizations\/skills\/design-tokens\/\. skills\/design-tokens is uxagent's again, and updates with it\./);
  assert.match(skill.out, /Updated \.uxagent\/\.library\/skills\/design-tokens\/SKILL\.md/);

  // The scripts.
  const script = await customize(root, ['scripts/design-tokens', '--remove', '--yes']);
  assert.equal(script.code, 0);
  assert.equal(locateScript('design-tokens', root).own, false);
  assert.match(script.out, /`npx uxagent design-tokens` runs the script in the uxagent package from now on\./);
  const validator = await customize(root, ['scripts/design-validator', '--remove', '--yes']);
  assert.match(validator.out, /run `npx uxagent editor-setup` again so it loads uxagent's/);
  assert.equal((await setup(root, ['--check'])).code, 0);
  // Back where it started, but for the empty folders, which are the project's.
  assert.deepEqual(snapshot(root), pristine);
  assert.match((await customize(root)).out, /this project has no customizations/);
});

const DIFF = '@@ -1,3 +1,3 @@\n context\n-what it said\n+what it says now\n';

test('the list marks what the installed release changed, and --changes shows it from the change log', async () => {
  const root = await installed();
  await customize(root, ['scripts/design-tokens']);
  await customize(root, ['scripts/design-export']);
  await customize(root, ['skills/design-tokens']);
  write(root, '.uxagent/customizations/scripts/not-uxagents/index.mjs', '');
  const { version: was } = readJson(PKG, 'package.json');
  const run = laterRelease(root, '9.0.0', {
    'scripts/design-tokens': { files: [{ path: 'units.mjs', change: 'changed', diff: DIFF }, { path: 'lib/new.mjs', change: 'added', diff: '@@ -0,0 +1 @@\n+export {};\n' }] },
    'skills/design-tokens': { files: [{ path: 'SKILL.md', change: 'changed', diff: DIFF }] },
    'skills/design-validator': { files: [{ path: 'SKILL.md', change: 'changed', diff: DIFF }] },
  });
  assert.equal(run('setup', '--packages', 'skip').code, 0);

  const listing = run('customize');
  assert.equal(listing.code, 0, listing.err);
  assert.equal(listing.out.trim(), [
    'uxagent customize: 4 customizations in .uxagent/customizations/ (uxagent 9.0.0):',
    '  scripts/design-export',
    '  scripts/design-tokens  (uxagent 9.0.0 changed its own version)',
    '  scripts/not-uxagents  (uxagent has no script of this name, so nothing uses it)',
    '  skills/design-tokens  (uxagent 9.0.0 changed its own version)',
    'To see what changed in each:',
    '  npx uxagent customize scripts/design-tokens --changes',
    '  npx uxagent customize skills/design-tokens --changes',
    '  Bring across what you want by hand: uxagent never merges into a customization.',
  ].join('\n'));

  const before = snapshot(root);
  const changes = run('customize', 'scripts/design-tokens', '--changes');
  assert.equal(changes.code, 0, changes.err);
  assert.equal(changes.out.trim(), [
    `uxagent customize: what uxagent changed in its own version of scripts/design-tokens, in the releases after ${was}, up to 9.0.0:`,
    '',
    'uxagent 9.0.0',
    '  units.mjs  (changed)',
    ...DIFF.trimEnd().split('\n').map((line) => `    ${line}`),
    '  lib/new.mjs  (added)',
    '    @@ -0,0 +1 @@',
    '    +export {};',
    '',
    'None of this is in .uxagent/customizations/scripts/design-tokens/. Bring across what you want by hand.',
    '  `npx uxagent customize scripts/design-tokens --compare` shows your version against uxagent\'s latest; `--take <file>` replaces one file with uxagent\'s.',
  ].join('\n'));
  assert.deepEqual(snapshot(root), before, '--changes writes nothing');

  // One that uxagent did not change, and a range with nothing in it.
  assert.match(run('customize', 'scripts/design-export', '--changes').out, new RegExp(`uxagent did not change its own version of scripts/design-export in the releases after ${was.replace(/\./g, '\\.')}, up to 9\\.0\\.0\\.\n {2}For earlier releases: \`--since <version>\`\\.`));
  assert.match(run('customize', 'skills/design-tokens', '--changes', '--since', '9.0.0').out, /did not change its own version of skills\/design-tokens in the releases after 9\.0\.0, up to 9\.0\.0\./);
  // Real releases between 0.0.1 and the installed version may come first.
  assert.match(run('customize', 'skills/design-tokens', '--changes', '--since', '0.0.1').out, /in the releases after 0\.0\.1, up to 9\.0\.0:\n\n(?:[\s\S]*\n)?uxagent 9\.0\.0\n {2}SKILL\.md {2}\(changed\)/);
});

test('the listing marks what the installed version changed, even when a later entry ships with it', async () => {
  const root = await installed();
  await customize(root, ['scripts/design-tokens']);
  // An alpha that carries the entry of the release it leads up to.
  const run = laterRelease(root, '9.0.0-alpha.1', {}, (pkg) => {
    fs.writeFileSync(path.join(pkg, 'changes/9.0.0.json'), JSON.stringify({ version: '9.0.0', previous: '9.0.0-alpha.1', state: {}, changed: { 'scripts/design-tokens': { files: [{ path: 'units.mjs', change: 'changed', diff: DIFF }] } } }));
  });
  assert.equal(run('setup', '--packages', 'skip').code, 0);
  const listing = run('customize');
  assert.equal(listing.code, 0, listing.err);
  assert.match(listing.out, /^ {2}scripts\/design-tokens$/m, 'not marked: 9.0.0 is not the installed version');
  assert.doesNotMatch(listing.out, /changed its own version/);
});

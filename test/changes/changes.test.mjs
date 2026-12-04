// The change log: the entry the package ships for its own version, and the tool that
// writes one by comparing with the previous release's git tag.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { buildEntry, changesSince, checkEntry, compareVersions, currentState, releases, writeEntry } from '../../src/setup/changes.mjs';
import { PKG, manifest, read, readJson, tempRepo, write } from '../setup/helpers.mjs';

process.env.GIT_CONFIG_GLOBAL = os.devNull;
process.env.GIT_CONFIG_NOSYSTEM = '1';
const git = (root, ...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

test('the package has an up-to-date change-log entry for its own version', () => {
  // When this fails, a skill or a script was changed after the entry was written (or the
  // version was raised without one): `npm run changes` writes it again.
  assert.deepEqual(checkEntry(), []);
  const { version } = readJson(PKG, 'package.json');
  const entry = readJson(PKG, `changes/${version}.json`);
  // Every skill, and every script, is in it.
  assert.deepEqual(Object.keys(entry.state).filter((key) => key.startsWith('skills/')).sort(), manifest.skills.map((skill) => `skills/${skill.name}`).sort());
  assert.deepEqual(Object.keys(entry.state).filter((key) => key.startsWith('scripts/')).sort(), fs.readdirSync(path.join(PKG, 'scripts')).map((name) => `scripts/${name}`).sort());
  // The folder is shipped: a project reads it from the installed package.
  assert.ok(readJson(PKG, 'package.json').files.includes('changes'));
  assert.deepEqual(releases().at(-1).version, version);
});

test('versions sort as releases do', () => {
  const sorted = ['0.1.0', '0.1.1', '0.2.0-beta.1', '0.2.0-beta.2', '0.2.0-beta.10', '0.2.0', '0.10.0', '1.0.0'];
  assert.deepEqual([...sorted].reverse().sort(compareVersions), sorted);
  assert.equal(compareVersions('1.2.3', '1.2.3'), 0);
});

// A stand-in for the package: two skills and a script, at 1.0.0, in its own repository.
function fakePackage() {
  const root = tempRepo({
    'package.json': JSON.stringify({ name: 'uxagent', version: '1.0.0' }),
    'agents/skills/tokens/SKILL.md': '# Tokens\n\nStep one.\nStep two.\n',
    'agents/skills/tokens/notes.md': 'Notes.\n',
    'agents/skills/setup/SKILL.md': '# Setup\n',
    'scripts/tokens/index.mjs': 'export const cli = () => 0;\n',
    'scripts/tokens/lib/units.mjs': 'export const unit = "px";\n',
  });
  git(root, 'init', '-q', '-b', 'main');
  return root;
}
const release = (root, version) => {
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', `Release ${version}`);
  git(root, 'tag', `v${version}`);
};
const bump = (root, version) => write(root, 'package.json', JSON.stringify({ name: 'uxagent', version }));

test('the first release has nothing to compare with: its entry records every skill and script, and no change', () => {
  const root = fakePackage();
  assert.match(checkEntry(root)[0], /changes\/1\.0\.0\.json is missing: there is no change-log entry for version 1\.0\.0\. Run `npm run changes` and commit the file\./);
  const { file, entry } = writeEntry(root);
  assert.equal(file, path.join(root, 'changes/1.0.0.json'));
  assert.deepEqual({ version: entry.version, previous: entry.previous, changed: entry.changed }, { version: '1.0.0', previous: null, changed: {} });
  assert.deepEqual(Object.keys(entry.state), ['skills/setup', 'skills/tokens', 'scripts/tokens']);
  assert.deepEqual(entry.state, currentState(root));
  assert.deepEqual(checkEntry(root), []);
  assert.deepEqual(changesSince('skills/tokens', null, root), []);
});

test('a later release records what changed in each skill and script since the tag of the one before', () => {
  const root = fakePackage();
  writeEntry(root);
  release(root, '1.0.0');

  // 1.1.0: a skill's text changes and it loses a file; a script gains a file; a skill is
  // new; one skill is untouched.
  write(root, 'agents/skills/tokens/SKILL.md', '# Tokens\n\nStep one, reworded.\nStep two.\n');
  fs.rmSync(path.join(root, 'agents/skills/tokens/notes.md'));
  write(root, 'scripts/tokens/lib/color.mjs', 'export const hex = (c) => c;\n');
  write(root, 'agents/skills/export/SKILL.md', '# Export\n');
  bump(root, '1.1.0');
  assert.match(checkEntry(root)[0], /changes\/1\.1\.0\.json is missing/);
  const { entry } = writeEntry(root);
  assert.equal(entry.previous, '1.0.0');
  assert.deepEqual(Object.keys(entry.changed), ['scripts/tokens', 'skills/export', 'skills/tokens']);
  assert.deepEqual(entry.changed['skills/export'], { added: true });
  assert.deepEqual(entry.changed['skills/tokens'].files.map((f) => [f.path, f.change]), [['SKILL.md', 'changed'], ['notes.md', 'removed']]);
  assert.equal(entry.changed['skills/tokens'].files[0].diff, '@@ -1,4 +1,4 @@\n # Tokens\n \n-Step one.\n+Step one, reworded.\n Step two.\n');
  assert.deepEqual(entry.changed['scripts/tokens'].files.map((f) => [f.path, f.change]), [['lib/color.mjs', 'added']]);
  assert.match(entry.changed['scripts/tokens'].files[0].diff, /^@@ -0,0 \+1 @@\n\+export const hex/);
  assert.ok(!('skills/setup' in entry.changed), 'what did not change is not listed');
  assert.deepEqual(checkEntry(root), []);
  release(root, '1.1.0');

  // 1.2.0: the skill changes again, and one is dropped.
  write(root, 'agents/skills/tokens/SKILL.md', '# Tokens\n\nStep one, reworded.\nStep two.\nStep three.\n');
  fs.rmSync(path.join(root, 'agents/skills/setup'), { recursive: true });
  bump(root, '1.2.0');
  writeEntry(root);
  assert.deepEqual(readJson(root, 'changes/1.2.0.json').changed['skills/setup'], { removed: true });

  // A project asks what changed in one of them since the version it was set up with.
  assert.deepEqual(changesSince('skills/tokens', '1.0.0', root).map((c) => c.version), ['1.1.0', '1.2.0']);
  assert.deepEqual(changesSince('skills/tokens', '1.1.0', root).map((c) => c.version), ['1.2.0']);
  assert.deepEqual(changesSince('skills/tokens', '1.2.0', root), []);
  assert.deepEqual(changesSince('scripts/tokens', '1.0.0', root).map((c) => c.version), ['1.1.0']);
  assert.deepEqual(changesSince('skills/export', '1.0.0', root), [{ version: '1.1.0', added: true }]);
  assert.deepEqual(releases(root).map((r) => r.version), ['1.0.0', '1.1.0', '1.2.0']);
});

test('the check catches an entry that is out of date, without asking git', () => {
  const root = fakePackage();
  writeEntry(root);
  release(root, '1.0.0');
  write(root, 'scripts/tokens/index.mjs', 'export const cli = () => 1;\n');
  // Edited after the entry was written, in the same version.
  assert.deepEqual(checkEntry(root), ['changes/1.0.0.json is out of date: scripts/tokens changed after it was written.', 'Run `npm run changes` and commit the file.']);
  // A new version, and an entry copied from the old one.
  bump(root, '1.1.0');
  fs.copyFileSync(path.join(root, 'changes/1.0.0.json'), path.join(root, 'changes/1.1.0.json'));
  const problems = checkEntry(root);
  assert.match(problems[0], /changes\/1\.1\.0\.json says it is for version 1\.0\.0\./);
  assert.match(problems[1], /compares with nothing, and the release before 1\.1\.0 is 1\.0\.0\./);
  // Git is not needed to find any of that.
  fs.rmSync(path.join(root, '.git'), { recursive: true });
  assert.equal(checkEntry(root).length, 4);
  // Line endings are not a change: a CRLF checkout has the hashes the entry was written with.
  const crlf = fakePackage();
  writeEntry(crlf);
  for (const rel of ['agents/skills/tokens/SKILL.md', 'scripts/tokens/index.mjs']) write(crlf, rel, read(crlf, rel).replace(/\n/g, '\r\n'));
  assert.deepEqual(checkEntry(crlf), []);
});

test('writing needs the tag of the release before, and says so', () => {
  const root = fakePackage();
  writeEntry(root);
  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', 'Release 1.0.0, not tagged');
  write(root, 'agents/skills/tokens/SKILL.md', '# Tokens, changed\n');
  bump(root, '1.1.0');
  assert.throws(() => buildEntry(root), /The change log for 1\.1\.0 is written by comparing with 1\.0\.0, and there is no git tag `v1\.0\.0` here\. Fetch the tags \(`git fetch --tags`\), or tag that release, and run this again\./);
  assert.ok(!fs.existsSync(path.join(root, 'changes/1.1.0.json')));
});

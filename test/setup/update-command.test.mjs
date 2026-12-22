// `npx uxagent update`: install the newest uxagent, then run its setup. The package
// manager is stood in for: where a real one would install a newer uxagent, the stand-in
// turns the project's copy into a later release.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import { cli, followedTag, versionFrom } from '../../src/setup/update.mjs';
import { cli as customizeCli } from '../../src/setup/customize.mjs';
import { PKG, exists, installed, laterRelease, read, readJson, remove, setup, snapshot, tempRepo, write } from './helpers.mjs';

const { version: NOW } = readJson(PKG, 'package.json');
// The tag update follows from this checkout's version: `next` while it is a pre-release
// such as 0.1.0-alpha.1, so the tests pass whatever version is being released.
const TAG = followedTag(NOW);
const SKILL = '.uxagent/.library/skills/design-validator/SKILL.md';
const DIFF = '@@ -1,3 +1,3 @@\n context\n-what it said\n+what it says now\n';

// Runs `npx uxagent update <args>` in `root`. `install(root)` is what the package manager
// does when it is run (by default: nothing, successfully). `tags` is what npm says each
// tag points to (by default the followed tag is 9.0.0, the release `newer` installs); the tags
// update looked up are in `looked`. Setup is run for real, as the command the update
// starts, and what it prints is collected with the rest.
async function update(root, args = [], { typed = null, install = () => 0, tags = { [TAG]: '9.0.0' } } = {}) {
  const out = [];
  const err = [];
  const spawned = [];
  const looked = [];
  const input = new PassThrough();
  const output = new PassThrough();
  output.on('data', (chunk) => out.push(String(chunk).replace(/\n$/, '')));
  if (typed) input.end(typed.map((line) => `${line}\n`).join(''));
  const code = await cli(args, {
    cwd: root,
    log: (line = '') => out.push(line),
    error: (line = '') => err.push(line),
    input,
    output,
    interactive: typed !== null,
    lookup: (name, tag) => {
      looked.push(`${name}@${tag}`);
      return tags[tag] ?? null;
    },
    spawn: (command, commandArgs, options) => {
      if (command === process.execPath) {
        spawned.push(['node', path.relative(root, commandArgs[0]), ...commandArgs.slice(1)].join(' '));
        const result = spawnSync(command, [...commandArgs, '--packages', 'skip'], { cwd: options.cwd, encoding: 'utf8' });
        out.push(result.stdout.trimEnd());
        err.push(result.stderr.trimEnd());
        return result;
      }
      spawned.push([command, ...commandArgs].join(' '));
      return { status: install(root) };
    },
  });
  return { code, out: out.join('\n'), err: err.filter(Boolean).join('\n'), spawned, looked };
}
const customize = (root, ...args) => customizeCli(args, { cwd: root, log: () => {}, error: () => {} });

// The stand-in for installing a newer uxagent: version 9.0.0, in which the validator's
// skill and the token script changed.
const newer = (root) => {
  laterRelease(root, '9.0.0', {
    'skills/design-validator': { files: [{ path: 'SKILL.md', change: 'changed', diff: DIFF }] },
    'scripts/design-tokens': { files: [{ path: 'units.mjs', change: 'changed', diff: DIFF }] },
    'skills/design-export': { files: [{ path: 'SKILL.md', change: 'changed', diff: DIFF }] },
  }, (pkg) => {
    for (const skill of ['design-validator', 'design-export']) fs.appendFileSync(path.join(pkg, 'agents/skills', skill, 'SKILL.md'), '\nA step that is new in 9.0.0.\n');
    fs.appendFileSync(path.join(pkg, 'scripts/design-tokens/units.mjs'), '\n// new in 9.0.0\n');
  });
  return 0;
};

test('it shows the install command and asks first; with no terminal nothing is run', async () => {
  const root = await installed();
  const before = snapshot(root);
  const asked = await update(root);
  assert.equal(asked.code, 3);
  assert.deepEqual(asked.spawned, []);
  assert.match(asked.out, new RegExp(`^Question: Update uxagent in this project\\? It is at ${NOW.replace(/\./g, '\\.')} now\\. This installs the newest version as a dev dependency, then runs setup to bring the skills and docs along:\n {2}npm install -D -E uxagent@9.0.0$`, 'm'));
  assert.match(asked.out, /^ {2}Answer with: --yes \(to go ahead; leave it off to change nothing\)$/m);
  assert.match(asked.out, /^ {2}npx uxagent update --yes$/m);
  assert.deepEqual(snapshot(root), before);

  const no = await update(root, [], { typed: ['n'] });
  assert.equal(no.code, 0);
  assert.match(no.out, /uxagent update: nothing was changed\./);
  assert.deepEqual(no.spawned, []);
  assert.deepEqual(snapshot(root), before);
});

test('after a yes it installs the newest uxagent, then runs that version\'s setup', async () => {
  const root = await installed();
  // One script and one skill are this project's own; one skill that uxagent changes is not.
  await customize(root, 'scripts/design-tokens');
  await customize(root, 'skills/design-validator');
  write(root, '.uxagent/customizations/scripts/design-tokens/units.mjs', '// ours\n');
  write(root, '.uxagent/customizations/skills/design-validator/SKILL.md', 'Ours.\n');
  const own = Object.fromEntries(Object.entries(snapshot(root)).filter(([rel]) => rel.startsWith('.uxagent/customizations/')));

  const { code, out, err, spawned } = await update(root, ['--yes'], { install: newer });
  assert.equal(code, 0, out + err);
  assert.deepEqual(spawned, ['npm install -D -E uxagent@9.0.0', 'node node_modules/uxagent/bin/uxagent.mjs setup']);
  assert.match(out, /^uxagent update: installing the newest uxagent: npm install -D -E uxagent@9.0.0$/m);
  assert.match(out, new RegExp(`^uxagent update: uxagent 9\\.0\\.0 is installed \\(it was ${NOW.replace(/\./g, '\\.')}\\)\\. The scripts are updated\\. Running setup to bring the skills and docs along\\.$`, 'm'));
  // The new version's setup ran: the library is the new release's.
  assert.match(out, new RegExp(`^uxagent setup: updated from uxagent ${NOW.replace(/\./g, '\\.')} to 9\\.0\\.0\\.$`, 'm'));
  assert.match(out, /Updated \.uxagent\/\.library\/skills\/design-export\/SKILL\.md/);
  assert.match(read(root, '.uxagent/.library/skills/design-export/SKILL.md'), /A step that is new in 9\.0\.0\./);
  assert.equal(readJson(root, '.uxagent/lock.json').uxagent, '9.0.0');
  // Nothing of the project's own was touched, and the library still points at it.
  for (const [rel, text] of Object.entries(own)) assert.equal(read(root, rel), text, rel);
  assert.match(read(root, SKILL), /^This project has its own version of the `design-validator` skill/);
  // The report: each customization uxagent changed, with the command that shows how. The
  // skill uxagent changed that is not customized is not in it: it was just updated.
  assert.ok(out.includes([
    `Since ${NOW}, uxagent changed its own version of 2 scripts or skills this project has customized. This project's versions were not touched. To see what changed:`,
    `  npx uxagent customize scripts/design-tokens --changes --since ${NOW}  (changed in 9.0.0)`,
    `  npx uxagent customize skills/design-validator --changes --since ${NOW}  (changed in 9.0.0)`,
    '  Bring across what you want by hand. Nothing has to be: a customization that works can stay as it is.',
  ].join('\n')), out);
  assert.doesNotMatch(out, /customize skills\/design-export/);
  // That command, as printed, shows the change.
  const shown = spawnSync(process.execPath, [path.join(root, 'node_modules/uxagent/bin/uxagent.mjs'), 'customize', 'scripts/design-tokens', '--changes', '--since', NOW], { cwd: root, encoding: 'utf8' });
  assert.match(shown.stdout, /uxagent 9\.0\.0\n {2}units\.mjs {2}\(changed\)\n {4}@@ -1,3 \+1,3 @@/);
  // A report is not something left to do: --check passes, and the notice is gone.
  const check = spawnSync(process.execPath, [path.join(root, 'node_modules/uxagent/bin/uxagent.mjs'), 'setup', '--check'], { cwd: root, encoding: 'utf8' });
  assert.equal(check.status, 0, check.stdout);
  assert.doesNotMatch(check.stdout, /changed its own version/);
});

test('installed by hand, then `npx uxagent setup`: the same update, and until then every command says it is half done', async () => {
  const root = await installed();
  await customize(root, 'scripts/design-tokens');
  const run = (() => { newer(root); return laterReleaseRunner(root); })();
  // The package is new and setup has not run.
  const notice = run('design-export', '--list');
  assert.match(notice.err, new RegExp(`^uxagent: uxagent 9\\.0\\.0 is installed, but this project's skills and docs are from ${NOW.replace(/\./g, '\\.')}\\. Scripts are already the new version\\. Run \`npx uxagent setup\` to finish the update\\.$`, 'm'));
  const check = run('setup', '--check');
  assert.equal(check.code, 1);
  assert.match(check.out, /out of date\. `npx uxagent setup` would make these changes:/);
  assert.match(check.out, new RegExp(`Since ${NOW.replace(/\./g, '\\.')}, uxagent changed its own version of a script or skill this project has customized\\. An update does not touch this project's versions\\. To see what changed:\n {2}npx uxagent customize scripts/design-tokens --changes --since `));
  // Before setup has run, --changes shows everything since the version the project is at.
  assert.match(run('customize', 'scripts/design-tokens', '--changes').out, new RegExp(`in the releases after ${NOW.replace(/\./g, '\\.')}, up to 9\\.0\\.0:`));
  const done = run('setup', '--packages', 'skip');
  assert.equal(done.code, 0, done.out);
  assert.match(done.out, /This project's version was not touched\./);
  assert.equal(run('design-export', '--list').err, '');
  assert.equal(run('setup', '--check').code, 0);
});
const laterReleaseRunner = (root) => (...args) => {
  const result = spawnSync(process.execPath, [path.join(root, 'node_modules/uxagent/bin/uxagent.mjs'), ...args], { cwd: root, encoding: 'utf8' });
  return { code: result.status, out: result.stdout, err: result.stderr };
};

test('an install that fails changes nothing, and gives the command', async () => {
  const root = await installed();
  const before = snapshot(root);
  const { code, out, spawned } = await update(root, ['--yes'], { install: () => 1 });
  assert.equal(code, 1);
  assert.deepEqual(spawned, ['npm install -D -E uxagent@9.0.0'], 'setup is not run');
  assert.match(out, /That did not work\. Run it yourself and read what it prints:\n {4}npm install -D -E uxagent@9.0.0\n {2}Then run `npx uxagent setup` to finish the update\. Nothing in the project was changed\./);
  assert.deepEqual(snapshot(root), before);
});

test('already the newest: setup still runs, so a project that was behind catches up', async () => {
  const root = await installed();
  remove(root, '.claude/skills/design-tokens/SKILL.md');
  const { code, out, spawned } = await update(root, ['--yes'], { tags: { [TAG]: NOW } });
  assert.equal(code, 0, out);
  assert.equal(spawned.length, 2);
  assert.match(out, new RegExp(`uxagent ${NOW.replace(/\./g, '\\.')} is already the newest version\\. Running setup, so that the project matches it\\.`));
  assert.ok(exists(root, '.claude/skills/design-tokens/SKILL.md'));
});

test('setup that stops leaves the update half done, and update says so', async () => {
  const root = await installed();
  write(root, SKILL, `${read(root, SKILL)}\nEdited here.\n`);
  const { code, out } = await update(root, ['--yes'], { install: newer });
  assert.equal(code, 1);
  assert.match(out, /uxagent setup: stopped before changing anything\./);
  assert.match(out, /npx uxagent customize skills\/design-validator/);
  assert.match(out, /uxagent update: uxagent 9\.0\.0 is installed, but setup did not finish\. What it printed above says why\. When that is dealt with, run `npx uxagent setup` again\./);
  assert.equal(readJson(root, '.uxagent/lock.json').uxagent, NOW, 'the project is still recorded at the old version');
});

test('it uses the project\'s package manager, and UXAGENT_PACKAGE when that is set', async () => {
  const root = await installed();
  write(root, 'pnpm-lock.yaml', '');
  assert.match((await update(root)).out, /^ {2}pnpm add -D -E uxagent@9.0.0$/m);
  const tarball = path.join(tempRepo({ 'uxagent-9.9.9.tgz': '' }), 'uxagent-9.9.9.tgz');
  process.env.UXAGENT_PACKAGE = tarball;
  try {
    assert.deepEqual((await update(root)).looked, [], 'npm is not asked about a tag');
    assert.match((await update(root)).out, new RegExp(`^ {2}pnpm add -D -E ${tarball.replace(/[.\\/]/g, '\\$&')}$`, 'm'));
  } finally {
    delete process.env.UXAGENT_PACKAGE;
  }
});

test('it installs the exact version npm tags `latest`, and a pre-release follows `next`', async () => {
  const root = await installed();
  laterRelease(root, '1.0.0');
  const stable = await update(root, ['--yes'], { install: () => 1, tags: { latest: '9.0.0', next: '9.1.0-alpha.1' } });
  assert.deepEqual(stable.looked, ['uxagent@latest']);
  assert.deepEqual(stable.spawned, ['npm install -D -E uxagent@9.0.0']);

  laterRelease(root, '9.1.0-alpha.1');
  const alpha = await update(root, ['--yes'], { install: () => 1, tags: { latest: '0.0.0', next: '9.1.0-alpha.2' } });
  assert.deepEqual(alpha.looked, ['uxagent@next', 'uxagent@latest']);
  assert.deepEqual(alpha.spawned, ['npm install -D -E uxagent@9.1.0-alpha.2'], 'an alpha is not replaced by an older `latest`');
});

test('a pre-release reaches the release when it comes out: the higher of `next` and `latest`', async () => {
  const root = await installed();
  laterRelease(root, '9.1.0-alpha.9');
  // The release is out, and `next` still points at the last alpha.
  const released = await update(root, ['--yes'], { install: () => 1, tags: { next: '9.1.0-alpha.9', latest: '9.1.0' } });
  assert.deepEqual(released.spawned, ['npm install -D -E uxagent@9.1.0']);
  // `next` has moved on to the alphas of the release after.
  const ahead = await update(root, ['--yes'], { install: () => 1, tags: { next: '9.2.0-alpha.1', latest: '9.1.0' } });
  assert.deepEqual(ahead.spawned, ['npm install -D -E uxagent@9.2.0-alpha.1']);
  // npm has no `next` tag (any more): `latest` alone decides.
  const only = await update(root, ['--yes'], { install: () => 1, tags: { latest: '9.1.0' } });
  assert.deepEqual(only.spawned, ['npm install -D -E uxagent@9.1.0']);
  // Both are behind what is installed: nothing is installed, and the nearer one is named.
  const before = snapshot(root);
  const behind = await update(root, ['--yes'], { tags: { next: '9.1.0-alpha.8', latest: '9.0.0' } });
  assert.equal(behind.code, 1);
  assert.deepEqual(behind.spawned, []);
  assert.match(behind.out, /npm's `next` tag is uxagent 9\.1\.0-alpha\.8, which is older than the 9\.1\.0-alpha\.9 installed here, so nothing was installed\./);
  assert.deepEqual(snapshot(root), before);
  assert.match((await update(root, ['--help'])).out, /pre-release \(such as 0\.2\.0-alpha\.1\) follows whichever of \`next\` and\s+\`latest\` is the higher/);
});

test('on Windows the install is run through the shell, and a failed one shows what the package manager said', async () => {
  const root = await installed();
  const out = [];
  const calls = [];
  const code = await cli(['--yes'], {
    cwd: root,
    log: (line = '') => out.push(line),
    error: (line = '') => out.push(line),
    input: new PassThrough(),
    output: new PassThrough(),
    interactive: false,
    platform: 'win32',
    lookup: () => '9.0.0',
    spawn: (command, args, options) => {
      calls.push({ command, args, shell: options.shell });
      return { status: 1, stderr: 'npm error code ETARGET\nnpm error notarget No matching version found for uxagent@9.0.0.\n' };
    },
  });
  assert.equal(code, 1);
  assert.deepEqual(calls, [{ command: 'npm install -D -E uxagent@9.0.0', args: [], shell: true }]);
  assert.match(out.join('\n'), /That did not work\. Run it yourself and read what it prints:\n {4}npm install -D -E uxagent@9\.0\.0\n {2}The last lines npm printed:\n {4}npm error code ETARGET\n {4}npm error notarget No matching version found for uxagent@9\.0\.0\.\n {2}Then run `npx uxagent setup` to finish the update\. Nothing in the project was changed\./);
});

test('it never installs a version older than the one installed', async () => {
  const root = await installed();
  laterRelease(root, '1.0.0');
  const before = snapshot(root);
  const placeholder = await update(root, ['--yes'], { tags: { latest: '0.0.0' } });
  assert.equal(placeholder.code, 1);
  assert.deepEqual(placeholder.spawned, []);
  assert.match(placeholder.out, new RegExp(`^uxagent update: npm's \`latest\` tag is uxagent 0\.0\.0, which is older than the 1\\.0\\.0 installed here, so nothing was installed\. Nothing in the project was changed\.$`, 'm'));
  assert.match(placeholder.out, /^ {2}To try a pre-release, install it by its tag: `npm install -D -E uxagent@next`, then `npx uxagent setup`\.$/m);
  assert.deepEqual(snapshot(root), before);

  // A pre-release whose `next` is behind it (the release came out, and `next` was left).
  laterRelease(root, '9.1.0-alpha.2');
  const behind = await update(root, ['--yes'], { tags: { next: '9.1.0-alpha.1' } });
  assert.equal(behind.code, 1);
  assert.deepEqual(behind.spawned, []);
  assert.match(behind.out, /npm's `next` tag is uxagent 9\.1\.0-alpha\.1, which is older than the 9\.1\.0-alpha\.2 installed here/);
  assert.doesNotMatch(behind.out, /To try a pre-release/);
});

test('when npm cannot say what a tag is, nothing is installed', async () => {
  const root = await installed();
  const before = snapshot(root);
  const { code, out, spawned } = await update(root, ['--yes'], { tags: {} });
  assert.equal(code, 1);
  assert.deepEqual(spawned, []);
  assert.match(out, new RegExp(`^uxagent update: npm did not say which version \`uxagent@${TAG}\` is, so nothing was installed\\. Check the network, or run \`npm view uxagent@${TAG} version\` to see what npm says\\. Nothing in the project was changed\\.$`, 'm'));
  assert.deepEqual(snapshot(root), before);
});

test('it reads the version from what npm 11 prints and from what npm 12 prints', () => {
  assert.equal(versionFrom('"0.1.0-alpha.1"\n'), '0.1.0-alpha.1');
  assert.equal(versionFrom('[\n  "0.1.0-alpha.1"\n]\n'), '0.1.0-alpha.1');
  for (const stdout of ['', 'not json', '[]', '["1.0.0", "2.0.0"]', '{ "error": { "code": "E404" } }']) assert.equal(versionFrom(stdout), null, stdout);
});

test('where there is nothing to update, it says what to run instead', async () => {
  const none = await update(tempRepo(), ['--yes']);
  assert.equal(none.code, 2);
  assert.match(none.err, /No \.uxagent\/config\.json found here or in a parent folder, so there is nothing to update\. To set uxagent up: `npx uxagent setup`\./);
  // Set up, but run from somewhere else: uxagent is not in the project.
  const root = await installed();
  fs.rmSync(path.join(root, 'node_modules'), { recursive: true });
  const bare = await update(root, ['--yes']);
  assert.equal(bare.code, 2);
  assert.match(bare.out, /uxagent is not installed in this project, so there is nothing to update\. `npx uxagent setup` adds it and sets the project up\./);
  assert.deepEqual(bare.spawned, []);
  const bad = await update(root, ['--force']);
  assert.equal(bad.code, 2);
  assert.match(bad.err, /Unknown option `--force`\. See `npx uxagent update --help`\./);
  assert.equal((await update(root, ['--help'])).code, 0);
  assert.equal((await setup(root, ['--check'], { uxagent: false })).code, 0);
});

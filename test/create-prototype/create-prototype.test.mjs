// `npx uxagent create-prototype`: a new folder set up as a prototype workspace. The script
// is a wrapper around `uxagent setup --mode prototype`, which these tests run for real, in
// temp folders, with no packages installed (so nothing needs the network).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import { cli } from '../../scripts/uxagent-create-prototype/index.mjs';
import { loadConfig } from '../../src/config/load.mjs';
import { BIN, exists, git, gitEnv, linkPackages, read, realGit, setup, snapshot, tempRepo, write } from '../setup/helpers.mjs';

// Runs the script in `cwd`. `run` stands in for how it runs setup: by default setup runs
// for real, as a person with git set up, and what it prints is collected with the rest.
async function create(cwd, args = [], { run, typed = null, env = gitEnv() } = {}) {
  const out = [];
  const err = [];
  const calls = [];
  const input = new PassThrough();
  const output = new PassThrough();
  output.on('data', (chunk) => out.push(String(chunk).replace(/\n$/, '')));
  if (typed) input.end(typed.map((line) => `${line}\n`).join(''));
  const real = (command, commandArgs, options) => {
    const result = spawnSync(command, commandArgs, { ...options, stdio: 'pipe', encoding: 'utf8', env: { ...env, ...Object.fromEntries(['UXAGENT_PACKAGE', 'UXAGENT_RERUN_AS'].filter((key) => options.env?.[key]).map((key) => [key, options.env[key]])) } });
    out.push(result.stdout.trimEnd());
    err.push(result.stderr.trimEnd());
    return result;
  };
  const code = await cli(args, {
    cwd,
    out: (line = '') => out.push(line),
    err: (line = '') => err.push(line),
    input,
    output,
    interactive: typed !== null,
    run: (command, commandArgs, options) => {
      calls.push({ args: commandArgs.slice(1), cwd: options.cwd, env: options.env });
      return (run ?? real)(command, commandArgs, options);
    },
  });
  return { code, out: out.join('\n'), err: err.filter(Boolean).join('\n'), calls };
}

// A folder to make workspaces in, with uxagent installed for it in the folder above (Node
// looks there too), as when a person keeps their prototypes under one folder that has
// uxagent. So `--packages skip` has a uxagent to run from, and nothing needs the network.
function workdir(files = {}) {
  const home = tempRepo();
  linkPackages(home, ['uxagent']);
  const dir = path.join(home, 'work');
  fs.mkdirSync(dir);
  for (const [rel, content] of Object.entries(files)) write(dir, rel, content);
  return dir;
}

// Everything in a workspace but git's own folder, which differs from run to run.
const files = (root) => Object.fromEntries(Object.entries(snapshot(root)).filter(([rel]) => !rel.startsWith('.git/')));
const SKIP = ['--starter', 'none', '--packages', 'skip'];

test('create-prototype <name> makes the folder and sets it up as a prototype workspace', async () => {
  const parent = workdir();
  const { code, out, err, calls } = await create(parent, ['my-idea', ...SKIP]);
  assert.equal(code, 0, out + err);
  assert.deepEqual(fs.readdirSync(parent), ['my-idea'], 'nothing is written beside the new folder');
  const root = path.join(parent, 'my-idea');

  const config = loadConfig({ root });
  assert.equal(config.mode, 'prototype');
  assert.deepEqual(config.apps, []);
  for (const rel of ['AGENTS.md', 'ARCHITECTURE.md', 'README.md', 'Code/README.md', 'design-system/README.md', 'ux/README.md',
    '.uxagent/lock.json', '.uxagent/.library/skills/uxagent-create-prototype/SKILL.md', '.claude/skills/uxagent-setup/SKILL.md']) {
    assert.ok(exists(root, rel), rel);
  }

  // One implementation: it ran the setup command, in the new folder, with every answer.
  assert.deepEqual(calls.map((call) => [call.args, call.cwd]), [[['setup', '--mode', 'prototype', '--starter', 'none', '--packages', 'skip'], root]]);

  // A git repository, with the setup as its first commit.
  assert.match(out, /^Saved in git: started a repository here and made the first commit/m);
  assert.equal(git(root, 'rev-list', '--count', 'HEAD').out, '1');
  assert.equal(git(root, 'status', '--porcelain').out, '');

  // What to do next, and where.
  assert.match(out, /1\. Create the first prototype: `npx uxagent stack-setup`\./);
  assert.match(out, /\nThe workspace is in my-idea\/\. Run every command for it from inside that folder: open the folder in your editor, or in a terminal:\n {2}cd my-idea$/);
  assert.equal(err, '');
});

test('it ends in the same state as `setup --mode prototype` in a bare folder', async () => {
  const parent = workdir();
  await create(parent, ['idea', ...SKIP]);
  const created = path.join(parent, 'idea');

  const bare = path.join(workdir(), 'idea');
  fs.mkdirSync(bare);
  assert.equal((await setup(bare, ['--mode', 'prototype'], { spawn: realGit(), uxagent: false })).code, 0);

  assert.deepEqual(files(created), files(bare));
  assert.deepEqual(git(created, 'ls-files').out, git(bare, 'ls-files').out);
  assert.equal(git(created, 'log', '-1', '--format=%s').out, git(bare, 'log', '-1', '--format=%s').out);

  // And so does running it with no name, inside a folder that is already there and empty.
  const inPlace = path.join(workdir(), 'idea');
  fs.mkdirSync(inPlace);
  const { code, out } = await create(inPlace, SKIP);
  assert.equal(code, 0, out);
  assert.deepEqual(files(inPlace), files(bare));
  assert.equal(git(inPlace, 'rev-list', '--count', 'HEAD').out, '1');
  assert.doesNotMatch(out, /The workspace is in/, 'there is nowhere to go: they are in it');
});

test('it stops if the folder exists, and leaves it alone', async () => {
  for (const content of [{}, { 'notes.txt': 'mine' }]) {
    const parent = tempRepo(Object.fromEntries(Object.entries(content).map(([rel, text]) => [`my-idea/${rel}`, text])));
    fs.mkdirSync(path.join(parent, 'my-idea'), { recursive: true });
    const before = snapshot(parent);
    const { code, err, calls } = await create(parent, ['my-idea', ...SKIP]);
    assert.equal(code, 2);
    assert.match(err, /^uxagent create-prototype: my-idea\/ already exists here, so nothing was created\. Choose another name\.$/m);
    assert.match(err, /go into it and run `npx uxagent create-prototype` with no name/);
    assert.deepEqual(snapshot(parent), before);
    assert.deepEqual(calls, []);
  }
});

test('run inside a folder with files in the way, it lists every collision and writes nothing', async () => {
  const root = tempRepo({
    'design-system/tokens/Color.zip': 'zip',
    'ux/notes.md': 'x',
    'AGENTS.md': '# Ours\n',
    '.cursor/rules/ux-git-workflow.mdc': 'ours',
    'sketches/one.png': 'png',
    'README.md': 'Mine.\n',
  });
  const before = snapshot(root);
  const { code, out, err } = await create(root, SKIP);
  assert.equal(code, 1);
  assert.deepEqual(snapshot(root), before, 'nothing is overwritten, merged, or added');
  assert.ok(!exists(root, '.git'));
  const lines = out.split('\n');
  const from = lines.findIndex((line) => /needs these places to itself/.test(line));
  assert.deepEqual(lines.slice(from + 1, from + 5), ['  design-system/', '  ux/', '  .cursor/rules/ux-git-workflow.mdc', '  AGENTS.md']);
  assert.match(out, /Nothing was changed\./);
  assert.doesNotMatch(out + err, /The workspace is in|was removed again/);
});

test('it asks nothing: setup adds the packages a workspace needs without a question', async () => {
  const parent = workdir();
  // Stands in for setup, so that adding does not reach for the network.
  const run = (command, args, options) => {
    write(options.cwd, '.uxagent/config.json', '{}');
    return { status: 0 };
  };
  const { code, out, calls } = await create(parent, ['my-idea'], { run });
  assert.equal(code, 0, out);
  assert.doesNotMatch(out, /Question:|Answer with:/);
  // No answer is passed on: in Prototype mode setup adds them itself.
  assert.deepEqual(calls.map((call) => [call.args, call.cwd]), [[['setup', '--mode', 'prototype'], path.join(parent, 'my-idea')]]);

  // `--packages` is passed on when it is given, and checked before anything is created.
  const skipped = await create(parent, ['other', '--packages', 'skip'], { run });
  assert.deepEqual(skipped.calls[0].args, ['setup', '--mode', 'prototype', '--packages', 'skip']);
  // So is `--starter`: setup checks it, and asks the starter question when it is not given.
  const started = await create(parent, ['fourth', '--starter', 'shadcn', '--starter-stack', 'default'], { run });
  assert.deepEqual(started.calls[0].args, ['setup', '--mode', 'prototype', '--starter', 'shadcn', '--starter-stack', 'default']);
  const bad = await create(parent, ['third', '--packages', 'maybe']);
  assert.equal(bad.code, 2);
  assert.match(bad.err, /`--packages` takes `add` or `skip`, not `maybe`\./);
  assert.deepEqual(fs.readdirSync(parent).sort(), ['fourth', 'my-idea', 'other']);
});

test('with no terminal and a question open, the command to run again is this one, not setup', async () => {
  const parent = workdir();
  const { code, out, err } = await create(parent, ['my-idea', '--packages', 'skip']);
  assert.equal(code, 3, out + err);
  assert.match(out, /^uxagent create-prototype: one answer is needed before it can go on\. Nothing was changed\.$/m);
  assert.match(out, /^ {2}Answer with: --starter <shadcn\|none>$/m);
  // The folder is gone again, so `npx uxagent setup` there would have nowhere to run. The
  // answers already given are kept, and the mode is this command's own.
  assert.match(out, /^Then run it again with the answers:\n {2}npx uxagent create-prototype my-idea --packages skip --starter <shadcn\|none>$/m);
  assert.doesNotMatch(out, /npx uxagent setup --mode|--mode prototype/);
  assert.match(err, /the workspace was not created, and my-idea\/ was removed again/);
  assert.deepEqual(fs.readdirSync(parent), []);

  // The starter's own question, once the starter is answered.
  const stack = await create(parent, ['my-idea', '--starter', 'shadcn']);
  assert.equal(stack.code, 3);
  assert.match(stack.out, /^ {2}npx uxagent create-prototype my-idea --starter shadcn --starter-stack <default\|none>$/m);

  // With no name the folder stays, and setup's own command is the one that runs there.
  const inPlace = path.join(workdir(), 'idea');
  fs.mkdirSync(inPlace);
  const here = await create(inPlace, []);
  assert.equal(here.code, 3);
  assert.match(here.out, /^uxagent setup: one answer is needed/m);
  assert.match(here.out, /^ {2}npx uxagent setup --mode prototype --starter <shadcn\|none>$/m);
});

test('--help says where the starters are listed', async () => {
  const { code, out } = await create(workdir(), ['--help']);
  assert.equal(code, 0);
  assert.match(out, /Setup asks when this is not given, and its\s+question lists the starters\./);
  assert.doesNotMatch(out, /setup --help` lists the starters/);
});

test('with uxagent installed nowhere, --packages skip stops setup, and the new folder is removed again', async () => {
  const parent = tempRepo();
  const { code, out, err } = await create(parent, ['my-idea', ...SKIP]);
  assert.equal(code, 1);
  assert.match(out, /uxagent setup: stopped\. Nothing was changed\.\n {2}uxagent has to be installed in this project before it can be set up\./);
  assert.match(err, /the workspace was not created, and my-idea\/ was removed again/);
  assert.deepEqual(fs.readdirSync(parent), []);
});

test('in a Production project, create-prototype does not point at stack-setup', async () => {
  const root = tempRepo();
  write(root, 'src/app.css', '.a { color: red; }\n');
  await setup(root, ['--mode', 'production']);
  const before = snapshot(root);
  const here = await create(root, SKIP);
  assert.equal(here.code, 2);
  assert.match(here.err, /uxagent is already set up in this folder, so there is nothing to create\./);
  assert.match(here.err, /It is set up in Production mode, around the codebase here\. To bring it up to date: `npx uxagent setup`\./);
  assert.doesNotMatch(here.err, /stack-setup/);
  assert.deepEqual(snapshot(root), before);
});

test('a workspace is never made inside a uxagent project', async () => {
  const root = tempRepo();
  await setup(root, ['--mode', 'prototype']);
  const before = snapshot(root);

  const here = await create(root, SKIP);
  assert.equal(here.code, 2);
  assert.match(here.err, /uxagent is already set up in this folder, so there is nothing to create\./);
  assert.match(here.err, /To add a prototype to it: `npx uxagent stack-setup`\./);

  for (const cwd of [root, path.join(root, 'Code')]) {
    const nested = await create(cwd, ['second', ...SKIP]);
    assert.equal(nested.code, 2);
    assert.match(nested.err, new RegExp(`This folder is inside a uxagent project \\(${root.replace(/[.\\/]/g, '\\$&')}\\)\\. A workspace made here would sit inside that project, so nothing was created\\.`));
    assert.deepEqual(nested.calls, []);
  }
  assert.deepEqual(snapshot(root), before);
});

test('a name is one folder name, with no spaces', async () => {
  const parent = workdir();
  for (const args of [['my idea'], ['../elsewhere'], ['a/b'], ['-x'], ['one', 'two'], ['ok', '--bogus']]) {
    const { code, err } = await create(parent, [...args, ...SKIP]);
    assert.equal(code, 2, args.join(' '));
    assert.match(err, /^uxagent create-prototype: /);
  }
  assert.deepEqual(fs.readdirSync(parent), []);
  assert.match((await create(parent, ['my idea', ...SKIP])).err, /`my idea` cannot be the workspace's name\. It becomes a folder name, so use letters, digits, dots, dashes, and underscores, with no spaces: for example `my-idea`\./);
  assert.match((await create(parent, ['one', 'two', ...SKIP])).err, /A workspace has one name, and 2 were given: one, two\./);
});

test('when setup stops before writing, the new folder is removed; after, it is kept and said so', async () => {
  const parent = workdir();
  const stopped = await create(parent, ['my-idea', ...SKIP], { run: () => ({ status: 1 }) });
  assert.equal(stopped.code, 1);
  assert.deepEqual(fs.readdirSync(parent), []);
  assert.match(stopped.err, /the workspace was not created, and my-idea\/ was removed again\. What setup printed above says why\./);

  // Setup wrote the workspace, then one step (adding packages, say) failed.
  const partly = await create(parent, ['my-idea', ...SKIP], { run: (command, args, options) => {
    write(options.cwd, '.uxagent/config.json', '{}');
    return { status: 1 };
  } });
  assert.equal(partly.code, 1);
  assert.ok(exists(parent, 'my-idea/.uxagent/config.json'));
  assert.match(partly.err, /the workspace is in my-idea\/, but one step did not finish\. What setup printed above says which, and what to run\./);
  assert.match(partly.out, /cd my-idea$/);
});

test('a local UXAGENT_PACKAGE is passed on as an absolute path, since setup runs in the new folder', async () => {
  const parent = workdir({ 'uxagent-9.9.9.tgz': '' });
  const cwd = process.cwd();
  process.env.UXAGENT_PACKAGE = 'uxagent-9.9.9.tgz';
  try {
    const { calls } = await create(parent, ['my-idea', ...SKIP], { run: () => ({ status: 1 }) });
    assert.equal(calls[0].env.UXAGENT_PACKAGE, path.join(parent, 'uxagent-9.9.9.tgz'));
    process.env.UXAGENT_PACKAGE = 'github:someone/uxagent';
    const remote = await create(parent, ['my-idea', ...SKIP], { run: () => ({ status: 1 }) });
    assert.equal(remote.calls[0].env.UXAGENT_PACKAGE, 'github:someone/uxagent');
  } finally {
    delete process.env.UXAGENT_PACKAGE;
    assert.equal(process.cwd(), cwd);
  }
});

test('as a command: it makes a workspace from outside any project, and refuses inside one', () => {
  const parent = workdir();
  const run = (cwd, ...args) => {
    const result = spawnSync(process.execPath, [BIN, ...args], { cwd, encoding: 'utf8', env: gitEnv() });
    return { code: result.status, out: result.stdout, err: result.stderr };
  };
  const help = run(parent, '--help');
  assert.match(help.out, /^ {2}create-prototype +Make a new folder and set it up as a prototype workspace/m);
  assert.match(run(parent, 'create-prototype', '--help').out, /^Usage: npx uxagent create-prototype \[name\] \[--starter <name\|none>\] \[--starter-stack <default\|none>\]\n {39}\[--packages <add\|skip>\]/);

  const made = run(parent, 'create-prototype', 'from-cli', '--starter', 'none', '--packages', 'skip');
  assert.equal(made.code, 0, made.out + made.err);
  assert.equal(made.err, '');
  const root = path.join(parent, 'from-cli');
  assert.equal(loadConfig({ root }).mode, 'prototype');
  assert.equal(git(root, 'rev-list', '--count', 'HEAD').out, '1');
  // The workspace has no copy of the script: scripts run from the package.
  assert.ok(!exists(root, '.uxagent/scripts'));

  // Inside the workspace, the command says no.
  linkPackages(root, ['uxagent']);
  const inside = run(root, 'create-prototype', 'nested', '--packages', 'skip');
  assert.equal(inside.code, 2);
  assert.match(inside.err, /is inside a uxagent project/);
  assert.ok(!exists(root, 'nested'));
});

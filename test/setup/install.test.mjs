// A first run of `npx uxagent setup`: what it detects, what it asks, and what it writes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadConfig } from '../../src/config/load.mjs';
import { SKILL_DIRS } from '../../src/setup/desired.mjs';
import { detect } from '../../src/setup/detect.mjs';
import { apply } from '../../src/setup/plan.mjs';
import { VERSION, blobHash } from '../../src/setup/reference.mjs';
import { PKG, exists, installed, manifest, read, readJson, remove, setConfig, setLock, setup, snapshot, tempRepo, write, linkPackages } from './helpers.mjs';

const STUB_DIRS = [...new Set(Object.values(SKILL_DIRS))];
const production = (name) => !['workflow', 'lint', 'ci'].includes(manifest.skills.find((s) => s.name === name).module);
const liveSkills = manifest.skills.map((s) => s.name).filter(production);
const CODEBASE = { 'package.json': JSON.stringify({ name: 'app', dependencies: { react: '^19.0.0' } }), 'src/main.tsx': '' };

test('a bare folder with --mode production gets the whole layout', async () => {
  const root = tempRepo();
  const { code, out } = await setup(root, ['--mode', 'production']);
  assert.equal(code, 0, out);

  const config = loadConfig({ root });
  assert.equal(config.raw.version, 2);
  assert.equal(config.mode, 'production');
  assert.deepEqual(config.agents, ['claude', 'cursor', 'copilot', 'gemini', 'antigravity']);
  assert.deepEqual(config.apps.map((app) => [app.name, app.path]), [['app', 'src']]);
  assert.deepEqual(config.raw.tokens, { namespace: null });

  // The skills and docs a project reads are in .uxagent/.library/, mirroring the package.
  for (const dir of ['context', 'reference', 'prompts']) {
    for (const file of fs.readdirSync(path.join(PKG, 'agents', dir), { recursive: true, withFileTypes: true }).filter((e) => e.isFile())) {
      const rel = path.relative(path.join(PKG, 'agents'), path.join(file.parentPath, file.name));
      assert.equal(read(root, `.uxagent/.library/${rel}`), fs.readFileSync(path.join(PKG, 'agents', rel), 'utf8'), rel);
    }
  }
  for (const skill of liveSkills) {
    assert.equal(read(root, `.uxagent/.library/skills/${skill}/SKILL.md`), fs.readFileSync(path.join(PKG, 'agents/skills', skill, 'SKILL.md'), 'utf8'));
  }
  assert.ok(exists(root, '.uxagent/.library/skills/uxagent-setup/checklist.md'));
  // Scripts run from the package, and nothing but the library, the project's own zone,
  // and uxagent's records is in .uxagent/.
  assert.deepEqual(fs.readdirSync(path.join(root, '.uxagent')).sort(), ['.library', 'config.json', 'customizations', 'lock.json', 'setup-status.md']);
  assert.deepEqual(fs.readdirSync(path.join(root, '.uxagent/.library')).sort(), ['context', 'prompts', 'reference', 'skills']);
  assert.deepEqual(fs.readdirSync(path.join(root, '.uxagent/customizations'), { recursive: true }).sort(), ['context', 'context/README.md']);
  assert.ok(!exists(root, '.uxagent/.library/skills/uxagent-pr'), 'a skill of a module that is off is not copied');
  assert.ok(!exists(root, '.uxagent/manifest.json') && !exists(root, '.uxagent/overrides'));

  // The stubs, in every folder a supported agent reads.
  assert.deepEqual(STUB_DIRS.sort(), ['.agents/skills', '.claude/skills']);
  assert.ok(!exists(root, '.cursor/skills'), 'Cursor reads .agents/skills/: stubs of its own would list every skill twice');
  assert.ok(exists(root, '.cursor/rules/ux-design-system.mdc'), 'its rules stay');
  for (const dir of STUB_DIRS) for (const skill of liveSkills) assert.ok(exists(root, `${dir}/${skill}/SKILL.md`), `${dir}/${skill}`);

  for (const file of ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', '.github/copilot-instructions.md', '.gitignore',
    '.uxagent/config.json', '.uxagent/lock.json', '.uxagent/setup-status.md', '.uxagent/customizations/context/README.md',
    'ux/content/guidelines.md', 'ux/README.md', 'ux/flows/README.md', 'ux/patterns/README.md', 'ux/users/user-list.md',
    'design-system/README.md', 'design-system/token-usage.json', 'design-system/guidelines/components.md',
    'design-system/tokens/README.md', 'design-system/assets/README.md', 'design-system/export/README.md',
    '.cursor/rules/ux-design-system.mdc']) {
    assert.ok(exists(root, file), file);
  }
  // Production mode leaves git, lint, and CI to the repo, and seeds no architecture file.
  for (const file of ['.github/workflows', '.github/pull_request_template.md', '.cursor/rules/ux-git-workflow.mdc', 'ARCHITECTURE.md', 'package.json']) {
    assert.ok(!exists(root, file), file);
  }
  assert.match(read(root, 'CLAUDE.md'), /^@AGENTS\.md$/m);
  assert.match(read(root, 'GEMINI.md'), /^@\.\/AGENTS\.md$/m);
  // Everything exported is ignored; the export folder's own README is not.
  assert.match(read(root, '.gitignore'), /^design-system\/export\/\*\n!design-system\/export\/README\.md$/m);

  // The lock: the version, and for every copied file the id of its reference copy.
  const lock = readJson(root, '.uxagent/lock.json');
  assert.equal(lock.uxagent, VERSION);
  const skillFile = '.uxagent/.library/skills/design-tokens/SKILL.md';
  assert.deepEqual(lock.library[skillFile], { ref: blobHash(fs.readFileSync(path.join(PKG, 'agents/skills/design-tokens/SKILL.md'))) });
  assert.match(lock.library[skillFile].ref, /^[0-9a-f]{40}$/);
  for (const rel of Object.keys(lock.library)) assert.ok(exists(root, rel) && rel.startsWith('.uxagent/') && !rel.startsWith('.uxagent/customizations/context'), rel);
  assert.ok('.claude/skills/design-tokens/SKILL.md' in lock.generated && 'CLAUDE.md' in lock.generated);
  assert.deepEqual(lock.blocks, ['.gitignore', 'AGENTS.md']);
  assert.ok(lock.seeded.includes('design-system/README.md') && lock.seeded.includes('.uxagent/customizations/context/README.md'));
  assert.ok(!('.uxagent/config.json' in lock.library) && !('.uxagent/setup-status.md' in lock.library));

  // What it says: what it did, and what to do next, with and without an agent.
  assert.match(out, /setting up uxagent .* in Production mode, for Claude Code, Cursor, Copilot, Gemini, and Antigravity/);
  assert.match(out, /Created \.uxagent\/config\.json/);
  assert.match(out, /Copied \d+ files into \.uxagent\/\.library\/context\/, /);
  assert.match(out, /`workflow`, `lint`, and `ci` modules are off/);
  assert.match(out, /Next: ask your agent to run \/uxagent-setup/);
  assert.match(out, /npx uxagent setup --status/);
});

test('every path the AGENTS.md block, the stubs, and the rules point at exists in the project', async () => {
  const root = await installed();
  const block = read(root, 'AGENTS.md');
  assert.doesNotMatch(block, /\{\{|<!-- (if|endif)/, 'no template syntax left');
  const rows = block.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| ---') && !l.startsWith('| If your task'));
  assert.ok(rows.length > 20);
  for (const row of rows) {
    const target = /\| `([^`]+)`[^|]*\|$/.exec(row)?.[1];
    assert.ok(target, `row has a target: ${row}`);
    assert.ok(exists(root, target), `${target} exists`);
    assert.doesNotMatch(target, /node_modules/);
  }
  for (const dir of STUB_DIRS) {
    for (const skill of liveSkills) {
      const stub = read(root, `${dir}/${skill}/SKILL.md`);
      assert.match(stub, new RegExp(`^name: ${skill}$`, 'm'));
      assert.match(stub, /^description:/m);
      const target = /Read and follow `([^`]+)`/.exec(stub)[1];
      assert.equal(target, `.uxagent/.library/skills/${skill}/SKILL.md`);
      assert.ok(exists(root, target));
    }
  }
  for (const rule of fs.readdirSync(path.join(root, '.cursor/rules'))) {
    const text = read(root, `.cursor/rules/${rule}`);
    assert.doesNotMatch(text, /\{\{|<!-- (if|endif)|node_modules/);
    for (const m of text.matchAll(/`(\.uxagent\/[^`]+)`/g)) assert.ok(exists(root, m[1]), `${m[1]} exists`);
  }
  for (const text of [block, ...fs.readdirSync(path.join(root, '.cursor/rules')).map((r) => read(root, `.cursor/rules/${r}`))]) {
    assert.doesNotMatch(text, /uxagent (sync|init|doctor|eject|restore)/);
  }
});

test('relative links in the copied docs resolve inside .uxagent/', async () => {
  const root = await installed();
  // Turn everything on, so every skill the docs link to is there.
  setConfig(root, (c) => { c.modules = { workflow: true, lint: true, ci: true }; });
  await setup(root);
  let checked = 0;
  for (const [rel, text] of Object.entries(snapshot(path.join(root, '.uxagent')))) {
    if (!rel.endsWith('.md') || rel.startsWith('context/learned')) continue;
    let fenced = false;
    for (const line of text.split('\n')) {
      if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
      if (fenced) continue;
      for (const m of line.replace(/`[^`]*`/g, '').matchAll(/\]\(([^)\s#]+)(#[^)\s]*)?\)/g)) {
        if (/^[a-z]+:/i.test(m[1])) continue;
        checked++;
        assert.ok(fs.existsSync(path.resolve(root, '.uxagent', path.dirname(rel), decodeURIComponent(m[1]))), `${rel} links to ${m[1]}`);
      }
    }
  }
  assert.ok(checked > 100, `only ${checked} links checked`);
});

test('a bare folder with no terminal gets the questions, the flags that answer them, and exit code 3', async () => {
  const root = tempRepo();
  linkPackages(root, ['uxagent']); // as after `npm install -D uxagent`
  const before = fs.readdirSync(root);
  const { code, out } = await setup(root, [], { packages: null, git: null, starter: null });
  assert.equal(code, 3);
  assert.deepEqual(fs.readdirSync(root), before, 'nothing was written');
  assert.match(out, /4 answers are needed before it can go on\. Nothing was changed\./);
  assert.match(out, /^Question: This folder has no code in it yet\. What is it for\?$/m);
  assert.match(out, /^ {2}prototype {3}\S/m);
  assert.match(out, /^ {2}Answer with: --mode <prototype\|production>$/m);
  assert.match(out, /^Question: Do you want to start from a starter design system\?/m);
  assert.match(out, /^ {2}shadcn +shadcn\/ui: /m);
  assert.match(out, /^ {2}none +No starter\./m);
  assert.match(out, /^ {2}Answer with: --starter <shadcn\|none>$/m);
  assert.match(out, /^Question: \d+ packages that uxagent's scripts need are not installed/m);
  assert.match(out, /^ {2}stylelint@\d+\.\d+\.\d+ {2}\(for design-validator\)$/m);
  assert.match(out, /^ {2}Answer with: --packages <add\|skip>$/m);
  assert.match(out, /^Question: This folder is not a git repository\. Start one here\?$/m);
  assert.match(out, /^ {2}Answer with: --git <init\|skip>$/m);
  assert.match(out, /^ {2}npx uxagent setup --mode <prototype\|production> --starter <shadcn\|none> --packages <add\|skip> --git <init\|skip>$/m);
  assert.match(out, /If you are an agent, ask the user/);

  // One answer given: only the others are asked, and the rerun line keeps the first.
  const second = await setup(root, ['--mode', 'production'], { packages: null, git: null, starter: null });
  assert.equal(second.code, 3);
  assert.deepEqual(fs.readdirSync(root), before);
  assert.doesNotMatch(second.out, /What is it for/);
  assert.match(second.out, /^ {2}npx uxagent setup --mode production --starter <shadcn\|none> --packages <add\|skip> --git <init\|skip>$/m);
});

test('on a terminal the same questions are asked, and the answers typed are used', async () => {
  const root = tempRepo();
  const { code, out } = await setup(root, [], { packages: null, git: null, typed: ['bogus', '2', 'skip', 'skip'] });
  assert.equal(code, 0, out);
  assert.match(out, /This folder has no code in it yet\. What is it for\?/);
  assert.match(out, /1\. prototype/);
  assert.match(out, /That is not one of the choices: prototype, production\./);
  assert.equal(loadConfig({ root }).mode, 'production');
  assert.match(out, /Not installed: stylelint@/);
  assert.match(out, /Not a git repository\. To start one later: `git init`\./);
});

test('an answer the question does not accept is a usage error', async () => {
  for (const args of [['--mode', 'greenfield'], ['--mode', 'production', '--packages', 'maybe'], ['--mode', 'production', '--git', 'maybe'], ['--bogus'], ['--mode'], ['--check', '--status']]) {
    const root = tempRepo();
    const { code, err } = await setup(root, args, { packages: null, uxagent: false });
    assert.equal(code, 2, args.join(' '));
    assert.ok(err.length > 0);
    assert.deepEqual(fs.readdirSync(root), []);
  }
  const { err } = await setup(tempRepo(), ['--mode', 'greenfield']);
  assert.match(err, /`--mode` takes `prototype` or `production`, not `greenfield`\./);
  assert.match((await setup(tempRepo(), ['--mode', 'production', '--git', 'maybe'])).err, /`--git` takes `init` or `skip`, not `maybe`\./);
  assert.equal((await setup(tempRepo(CODEBASE), ['--mode', 'greenfield'])).code, 2);
});

test('an existing codebase is installed around in Production mode, with no question about the mode', async () => {
  const agents = '# Our agents file\n\nHouse rules.\n';
  const ownPr = '---\nname: uxagent-setup\ndescription: Ours.\n---\n\nOur setup notes.\n';
  const root = tempRepo({
    'package.json': JSON.stringify({ name: 'app', dependencies: { react: '^19.0.0' } }),
    'app/page.tsx': 'export default () => null;\n',
    'AGENTS.md': agents,
    'CLAUDE.md': '# Claude\n\nUse pnpm.\n',
    '.claude/skills/uxagent-setup/SKILL.md': ownPr,
    '.gitignore': 'node_modules\n',
    '.github/workflows/ci.yml': 'name: ours\n',
  });
  assert.deepEqual(detect(root), { situation: 'codebase', agents: ['claude'], source: 'app' });
  const before = snapshot(root);
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);

  const config = loadConfig({ root });
  assert.equal(config.mode, 'production');
  for (const name of ['workflow', 'lint', 'ci']) assert.equal(config.modules[name], false, name);
  assert.deepEqual(config.agents, ['claude']);
  assert.deepEqual(config.sourceFolders(), ['app']);

  // Their files are kept; ours are added beside or inside them.
  assert.ok(read(root, 'AGENTS.md').startsWith(agents));
  assert.match(read(root, 'AGENTS.md'), /<!-- uxagent:start -->[\s\S]*<!-- uxagent:end -->/);
  assert.match(read(root, 'CLAUDE.md'), /Use pnpm\.[\s\S]*<!-- uxagent:start -->\n@AGENTS\.md/);
  assert.ok(read(root, '.gitignore').startsWith('node_modules\n'));
  for (const rel of ['package.json', 'app/page.tsx', '.claude/skills/uxagent-setup/SKILL.md', '.github/workflows/ci.yml']) {
    assert.equal(read(root, rel), before[rel], `${rel} is untouched`);
  }

  // The project's own skill of the same name wins, is reported, and loses its routing row.
  assert.match(out, /\.claude\/skills\/uxagent-setup\/SKILL\.md: the project has its own `uxagent-setup` skill, so uxagent's is not offered to claude\./);
  assert.doesNotMatch(read(root, 'AGENTS.md'), /skills\/uxagent-setup\/SKILL\.md/);
  assert.ok(!('.claude/skills/uxagent-setup/SKILL.md' in readJson(root, '.uxagent/lock.json').generated));
  assert.ok(exists(root, '.claude/skills/design-tokens/SKILL.md'));

  // Only the agent tool the repo already uses is wired.
  for (const rel of ['.cursor', '.agents', 'GEMINI.md', '.github/copilot-instructions.md', '.github/pull_request_template.md']) assert.ok(!exists(root, rel), rel);
  const block = read(root, 'AGENTS.md');
  assert.doesNotMatch(block, /Keep tracks of work organized|git-workflow|skills\/uxagent-pr\//);
  assert.match(block, /under `app\/`/);
});

test('Antigravity alone: skills in .agents/skills/ and AGENTS.md, with no entry file of its own', async () => {
  // A repo that already uses Antigravity shows it with a rules folder.
  const root = tempRepo({ ...CODEBASE, '.agents/rules/house.md': '---\ntrigger: always_on\n---\n\nUse pnpm.\n' });
  assert.deepEqual(detect(root).agents, ['antigravity']);
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  assert.match(out, /in Production mode, for Antigravity\./);
  assert.deepEqual(loadConfig({ root }).agents, ['antigravity']);
  assert.ok(exists(root, '.agents/skills/design-tokens/SKILL.md'));
  assert.match(read(root, 'AGENTS.md'), /<!-- uxagent:start -->/);
  assert.equal(read(root, '.agents/rules/house.md'), '---\ntrigger: always_on\n---\n\nUse pnpm.\n');
  for (const rel of ['.claude', '.cursor', 'CLAUDE.md', 'GEMINI.md', '.github/copilot-instructions.md']) assert.ok(!exists(root, rel), rel);
});

test('a project skill of the same name wins in each skills folder', async () => {
  const mine = '---\nname: design-export\n---\nOurs.\n';
  const root = tempRepo({ '.agents/skills/design-export/SKILL.md': mine });
  const { out } = await setup(root, ['--mode', 'production']);
  assert.equal(read(root, '.agents/skills/design-export/SKILL.md'), mine);
  assert.match(out, /\.agents\/skills\/design-export\/SKILL\.md: the project has its own `design-export` skill, so uxagent's is not offered to cursor, copilot, gemini, and antigravity\./);
  assert.doesNotMatch(read(root, 'AGENTS.md'), /skills\/design-export\/SKILL\.md/);
  assert.match(read(root, 'AGENTS.md'), /design-system-platforms\.md/, 'the rest of the module stays');
  // The other tools still get uxagent's, and the copy it points at.
  assert.match(read(root, '.claude/skills/design-export/SKILL.md'), /\.uxagent\/\.library\/skills\/design-export\/SKILL\.md/);
  assert.ok(exists(root, '.uxagent/.library/skills/design-export/SKILL.md'));
  // And it stays that way on every later run.
  await setup(root);
  assert.equal(read(root, '.agents/skills/design-export/SKILL.md'), mine);
});

test('an existing CLAUDE.md that already points at AGENTS.md is left alone', async () => {
  const claude = '# Claude\n\nSee AGENTS.md.\n';
  const root = await installed({ 'CLAUDE.md': claude });
  assert.equal(read(root, 'CLAUDE.md'), claude);
});

test('an entry file that is a link to AGENTS.md already points there: nothing is written to it', async () => {
  const agents = '# Our agents file\n\nHouse rules.\n';
  const root = tempRepo({ ...CODEBASE, 'AGENTS.md': agents });
  fs.symlinkSync('AGENTS.md', path.join(root, 'CLAUDE.md'));
  fs.symlinkSync(path.join(root, 'AGENTS.md'), path.join(root, 'GEMINI.md'));
  const { code, out } = await setup(root);
  assert.equal(code, 0, out);
  for (const rel of ['CLAUDE.md', 'GEMINI.md']) assert.ok(fs.lstatSync(path.join(root, rel)).isSymbolicLink(), `${rel} is still a link`);
  // AGENTS.md has its own block, once, and no pointer to itself.
  const text = read(root, 'AGENTS.md');
  assert.ok(text.startsWith(agents));
  assert.equal(text.match(/<!-- uxagent:start -->/g).length, 1);
  assert.match(text, /\.uxagent\/\.library\/skills\/uxagent-setup\/SKILL\.md/);
  assert.doesNotMatch(text, /Also read \[`AGENTS\.md`\]/);
  assert.doesNotMatch(out, /CLAUDE\.md|GEMINI\.md/);
  const lock = readJson(root, '.uxagent/lock.json');
  assert.deepEqual(lock.blocks, ['.gitignore', 'AGENTS.md']);
  assert.ok(!('CLAUDE.md' in lock.generated) && !('GEMINI.md' in lock.generated));

  // So the check passes, and a second run changes nothing.
  const check = await setup(root, ['--check']);
  assert.equal(check.code, 0, check.out);
  const before = snapshot(root);
  assert.match((await setup(root)).out, /up to date/);
  assert.deepEqual(snapshot(root), before);

  // A project an earlier uxagent wrote a pointer through the link for is put right: the
  // pointer's place is taken by the block, and nothing takes the block out again.
  setLock(root, (l) => { l.blocks.push('CLAUDE.md'); });
  write(root, 'AGENTS.md', `${agents}\n<!-- uxagent:start -->\n@AGENTS.md\n\nAlso read [\`AGENTS.md\`](AGENTS.md): it holds the design-system rules for this repo.\n<!-- uxagent:end -->\n`);
  assert.equal((await setup(root)).code, 0);
  assert.equal(read(root, 'AGENTS.md'), text);
  assert.equal((await setup(root, ['--check'])).code, 0);

  // A link to an AGENTS.md that is not there yet is the same thing.
  const fresh = tempRepo(CODEBASE);
  fs.symlinkSync('AGENTS.md', path.join(fresh, 'CLAUDE.md'));
  assert.equal((await setup(fresh)).code, 0);
  assert.ok(fs.lstatSync(path.join(fresh, 'CLAUDE.md')).isSymbolicLink());
  assert.ok(read(fresh, 'AGENTS.md').startsWith('# AGENTS.md\n\nInstructions for AI agents working in this repo.\n\n<!-- uxagent:start -->'));
  assert.ok(!('CLAUDE.md' in readJson(fresh, '.uxagent/lock.json').generated));
  assert.equal((await setup(fresh, ['--check'])).code, 0);
});

test('an old prototyping-kit workspace: setup asks whether to migrate', async () => {
  const kit = { 'Agents/skills/setup/SKILL.md': 'x', 'Docs/Design system/README.md': 'y', 'Code/src/app.ts': '' };
  const root = tempRepo(kit);
  assert.equal(detect(root).situation, 'kit');
  const asked = await setup(root, [], { packages: null });
  assert.equal(asked.code, 3);
  assert.match(asked.out, /^Question: This looks like a workspace made from the old prototyping-kit template/m);
  assert.match(asked.out, /^ {2}Answer with: --kit <migrate\|keep>$/m);
  assert.ok(!exists(root, '.uxagent'));

  assert.match(asked.out, /^ {2}migrate {2}Start a new prototype workspace and move the kit's content into it by hand\. Setup prints the steps and changes nothing here\.$/m);

  // Migrating is done by hand: setup says what goes where, and changes nothing.
  const before = snapshot(root);
  const migrate = await setup(root, ['--kit', 'migrate']);
  assert.equal(migrate.code, 1);
  assert.match(migrate.out, /an old prototyping-kit workspace is moved across by hand\. Setup changed nothing here\./);
  assert.match(migrate.out, /npx uxagent create-prototype <name>/);
  assert.match(migrate.out, /"Docs\/Design system\/" here: the Figma export zips go in design-system\/tokens\//);
  assert.match(migrate.out, /everything in Code\/ here goes into Code\/<name>\/ in the new workspace/);
  assert.match(migrate.out, /npx uxagent setup --kit keep/);
  assert.doesNotMatch(migrate.out, /not built yet/);
  assert.deepEqual(snapshot(root), before);
  // A kit workspace has code in it, so it is never turned into a prototype workspace in place.
  const inPlace = await setup(root, ['--kit', 'keep', '--mode', 'prototype']);
  assert.equal(inPlace.code, 1);
  assert.match(inPlace.out, /Prototype mode needs a folder with no code in it/);
  assert.deepEqual(snapshot(root), before);

  // Not migrating: an existing codebase. The kit's files are left alone.
  const keep = await setup(root, ['--kit', 'keep']);
  assert.equal(keep.code, 0, keep.out);
  assert.equal(loadConfig({ root }).mode, 'production');
  for (const [rel, text] of Object.entries(kit)) assert.equal(read(root, rel), text);
  assert.ok(exists(root, 'design-system/README.md'));
});

test('a design-system folder that is in use is never seeded into: setup asks where to put it', async () => {
  const root = tempRepo({ ...CODEBASE, 'design-system/package.json': '{}' });
  const asked = await setup(root);
  assert.equal(asked.code, 3);
  assert.match(asked.out, /^Question: design-system\/ already exists and has files in it\./m);
  assert.match(asked.out, /^ {2}Answer with: --design-system <folder>$/m);
  assert.ok(!exists(root, '.uxagent'));
  assert.deepEqual(fs.readdirSync(path.join(root, 'design-system')), ['package.json']);

  const taken = await setup(root, ['--design-system', 'design-system']);
  assert.equal(taken.code, 2);
  assert.match(taken.err, /design-system\/ already exists and has files in it/);
  assert.match(taken.err, /Choose another folder with `--design-system <folder>`, for example docs\/design-system\.$/);
  assert.equal((await setup(root, ['--design-system', '../elsewhere'])).code, 2);
  assert.ok(!exists(root, '.uxagent'));
  // Not in uxagent's own folder, and not the UX folder itself.
  const state = await setup(root, ['--design-system', '.uxagent/design-system']);
  assert.equal(state.code, 2);
  assert.equal(state.err, 'uxagent setup: `--design-system` cannot be .uxagent/ or a folder inside it, not `.uxagent/design-system`: .uxagent/ is uxagent\'s own folder, where setup writes and removes files. Choose another folder, for example docs/design-system.');
  for (const folder of ['ux', './ux/']) {
    const inUx = await setup(root, ['--design-system', folder]);
    assert.equal(inUx.code, 2, folder);
    assert.equal(inUx.err, `uxagent setup: \`--design-system\` cannot be the UX folder (ux/): the two are two folders. Choose another folder, for example docs/design-system.`);
  }
  assert.ok(!exists(root, '.uxagent') && !exists(root, 'ux'));

  const { code } = await setup(root, ['--design-system', 'docs/ds/']);
  assert.equal(code, 0);
  assert.ok(exists(root, 'docs/ds/guidelines/color.md'));
  assert.deepEqual(fs.readdirSync(path.join(root, 'design-system')), ['package.json']);
  const block = read(root, 'AGENTS.md');
  assert.match(block, /`docs\/ds\/guidelines\/components\.md`/);
  assert.match(block, /In this repo it is\s+`docs\/ds\/`/);
  assert.match(read(root, '.gitignore'), /^docs\/ds\/export\/\*\n!docs\/ds\/export\/README\.md$/m);
});

test('a custom ux folder holds the UX content; uxagent state stays in .uxagent/', async () => {
  const root = await installed();
  setConfig(root, (c) => { c.paths.ux = 'docs/ux'; c.apps[0].path = 'web/src'; });
  await setup(root);
  assert.ok(exists(root, 'docs/ux/users/user-list.md'));
  assert.ok(exists(root, 'docs/ux/README.md'));
  const block = read(root, 'AGENTS.md');
  assert.match(block, /`docs\/ux\/users\/`/);
  assert.match(block, /In this\s+repo it is `docs\/ux\/`/);
  assert.match(block, /`\.uxagent\/customizations\/context\/`/);
  assert.match(read(root, '.cursor/rules/ux-design-system.mdc'), /globs: web\/src\/\*\*/);
  assert.equal(loadConfig({ root }).paths.setupStatus, '.uxagent/setup-status.md');
  assert.deepEqual(fs.readdirSync(path.join(root, 'ux')).sort(), ['README.md', 'assets', 'content', 'flows', 'patterns', 'users'], 'the first seeds stay');
});

test('nothing is written outside the project root', async () => {
  const parent = tempRepo();
  const root = path.join(parent, 'project');
  fs.mkdirSync(root);
  assert.equal((await setup(root, ['--mode', 'production'])).code, 0);
  assert.deepEqual(fs.readdirSync(parent), ['project']);
  // And the engine refuses a path that leaves the root, whatever planned it.
  assert.throws(() => apply({ root, writes: [{ path: '../escaped.md', bytes: 'x' }], deletes: [], lockChanged: false }), /outside the project/);
  assert.throws(() => apply({ root, writes: [], deletes: ['../project-sibling'], lockChanged: false }), /outside the project/);
  assert.deepEqual(fs.readdirSync(parent), ['project']);
});

test('running setup again changes nothing, and reports that', async () => {
  const root = await installed();
  setConfig(root, (c) => { c.apps[0].commands.dev = 'npm run dev'; });
  const before = snapshot(root);
  const { code, out } = await setup(root);
  assert.equal(code, 0);
  assert.deepEqual(snapshot(root), before);
  assert.match(out, /up to date \(uxagent .*, Production mode\)\. Nothing to change\./);
  // --mode is a first-run answer; it never changes a project that is set up.
  const again = await setup(root, ['--mode', 'prototype']);
  assert.equal(again.code, 0);
  assert.match(again.out, /already set up in Production mode, so `--mode` was not used/);
  assert.deepEqual(snapshot(root), before);
});

test('the other first-run answers on a later run are not used either, and setup says so', async () => {
  const root = await installed();
  const before = snapshot(root);
  const { code, out } = await setup(root, ['--git', 'init', '--design-system', 'docs/ds', '--kit', 'keep']);
  assert.equal(code, 0, out);
  assert.match(out, /^ {2}Note: this project is already set up, so `--git` was not used: setup offers to start a git repository only on its first run\. To start one yourself: `git init`\.$/m);
  assert.match(out, /^ {2}Note: this project is already set up, so `--design-system` was not used\. Its design-system folder is design-system\/\. To move it, move the folder, change `paths\.designSystem` in \.uxagent\/config\.json to match, and run `npx uxagent setup` again\.$/m);
  assert.match(out, /^ {2}Note: this project is already set up, so `--kit` was not used: it answers a question setup asks only on its first run, in a workspace made from the old prototyping-kit template\.$/m);
  assert.deepEqual(snapshot(root), before);
  assert.ok(!exists(root, '.git') && !exists(root, 'docs/ds'));

  // The folder the project already uses is no news, and a first run has nothing to note.
  assert.doesNotMatch((await setup(root, ['--design-system', 'design-system/'])).out, /Note:/);
  const first = await setup(tempRepo(CODEBASE), ['--git', 'skip', '--design-system', 'docs/ds']);
  assert.equal(first.code, 0, first.out);
  assert.doesNotMatch(first.out, /was not used/);
});

test('seeded files are never rewritten, and a deleted one stays deleted', async () => {
  const root = await installed();
  write(root, 'design-system/guidelines/color.md', '# Our color rules\n');
  remove(root, 'ux/users');
  write(root, '.uxagent/customizations/context/README.md', 'Ours now.\n');
  await setup(root);
  await setup(root, ['--reset', '--yes']);
  assert.equal(read(root, 'design-system/guidelines/color.md'), '# Our color rules\n');
  assert.ok(!exists(root, 'ux/users'));
  assert.equal(read(root, '.uxagent/customizations/context/README.md'), 'Ours now.\n');
});

test('a seed added by a later version arrives on the next run', async () => {
  const root = await installed();
  // As if this repo was set up before uxagent shipped the motion guideline.
  setLock(root, (lock) => { lock.seeded = lock.seeded.filter((p) => p !== 'design-system/guidelines/motion.md'); });
  remove(root, 'design-system/guidelines/motion.md');
  await setup(root);
  assert.ok(exists(root, 'design-system/guidelines/motion.md'));
});

test('content outside the uxagent block survives a run', async () => {
  const root = await installed();
  write(root, 'AGENTS.md', `# Ours\n\nBefore.\n\n${read(root, 'AGENTS.md').split('\n').slice(4).join('\n')}\n## After\n\nKept.\n`);
  setConfig(root, (c) => { c.modules.catalog = false; });
  await setup(root);
  const text = read(root, 'AGENTS.md');
  assert.match(text, /^# Ours\n\nBefore\.\n/);
  assert.match(text, /<!-- uxagent:end -->\n\n## After\n\nKept\.\n$/);
  assert.doesNotMatch(text, /design-catalog/);
  assert.equal((text.match(/<!-- uxagent:start -->/g) ?? []).length, 1);
});

test('two apps: the block and the Cursor rule name both folders', async () => {
  const root = await installed();
  setConfig(root, (c) => {
    c.apps = [{ name: 'web', path: 'apps/web' }, { name: 'docs', path: 'apps/docs' }];
  });
  await setup(root);
  assert.match(read(root, 'AGENTS.md'), /under `apps\/web\/` and `apps\/docs\/`\./);
  assert.match(read(root, '.cursor/rules/ux-design-system.mdc'), /^globs: apps\/web\/\*\*, apps\/docs\/\*\*$/m);

  // With no app yet, there is no code to point at.
  setConfig(root, (c) => { c.apps = []; });
  await setup(root);
  assert.doesNotMatch(read(root, 'AGENTS.md'), /The code that uses the design system/);
  assert.ok(!exists(root, '.cursor/rules/ux-design-system.mdc'));
  assert.ok(exists(root, '.cursor/rules/ux-design-catalog.mdc'));
});

test('a version 1 config stops setup with one clear error', async () => {
  const root = tempRepo({ '.uxagent/config.json': JSON.stringify({ version: 1, preset: 'greenfield' }) });
  const expected = /is version 1\. This uxagent reads version 2 and does not convert older configs\. Set uxagent up again in a clean checkout\./;
  for (const args of [[], ['--check'], ['--status'], ['--reset', '--yes'], ['--reset', '.uxagent/.library/skills/design-tokens']]) {
    await assert.rejects(() => setup(root, args), expected, args.join(' '));
  }
});

test('--help lists every option and changes nothing', async () => {
  const root = tempRepo();
  const { code, out } = await setup(root, ['--help'], { packages: null, uxagent: false });
  assert.equal(code, 0);
  for (const flag of ['--check', '--status', '--reset <file>', '--reset ', '.uxagent/.library/', '.uxagent/customizations/', '--mode <prototype|production>', '--packages <add|skip>', '--design-system <folder>', '--kit <migrate|keep>', '--git <init|skip>', '--yes']) {
    assert.ok(out.includes(flag), flag);
  }
  assert.match(out, /exits with code 3/);
  assert.deepEqual(fs.readdirSync(root), []);
});

test('the deviations backlog is seeded empty, and only while the validator module is on', async () => {
  const root = await installed();
  assert.equal(read(root, 'design-system/deviations-backlog.md'), fs.readFileSync(path.join(PKG, 'templates/design-system/deviations-backlog.md'), 'utf8'));
  assert.ok(readJson(root, '.uxagent/lock.json').seeded.includes('design-system/deviations-backlog.md'));

  // A backlog the validator already wrote is never replaced by the empty one.
  write(root, 'design-system/deviations-backlog.md', '# Ours\n');
  await setup(root);
  assert.equal(read(root, 'design-system/deviations-backlog.md'), '# Ours\n');

  // With the validator off from the start, there is no backlog to seed.
  const off = tempRepo({ 'package.json': '{ "name": "x" }', '.uxagent/config.json': JSON.stringify({ version: 2, mode: 'production', modules: { validator: false } }) });
  await setup(off);
  assert.ok(!exists(off, 'design-system/deviations-backlog.md'));
  assert.ok(exists(off, 'design-system/README.md'));
});

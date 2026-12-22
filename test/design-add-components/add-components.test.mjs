// design-add-components: proposals, what is written and what is not, and the registry file
// staying as the project wrote it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import { cli } from '../../scripts/design-add-components/index.mjs';
import { addRows } from '../../scripts/design-add-components/registry.mjs';
import { makeProject } from '../design-validator/helpers.mjs';

const REGISTRY = 'design-system/guidelines/components.md';
const TEMPLATE = fs.readFileSync(new URL('../../templates/design-system/guidelines/components.md', import.meta.url), 'utf8');

const BUTTON = 'export function Button() { return <button className="btn">Go</button>; }\n';
const CARD = 'export function Card() { return <section className="card" />; }\n';
const APP = [
  "import * as Dialog from '@radix-ui/react-dialog';",
  "import * as Popover from '@radix-ui/react-popover';",
  "import { ChevronDown } from 'lucide-react';",
  "import { Button } from './components/Button';",
  'export default function App() {',
  '  return <Dialog.Root><Popover.Root><ChevronDown /><Button /></Popover.Root></Dialog.Root>;',
  '}',
].join('\n');

const FILES = { 'src/components/Button.tsx': BUTTON, 'src/components/Card.tsx': CARD, 'src/main.tsx': APP };

function project(files = FILES, options = {}) {
  const proj = makeProject(files, options);
  if (options.registry !== null) proj.write(REGISTRY, options.registry ?? TEMPLATE);
  const read = (rel) => fs.readFileSync(path.join(proj.root, rel), 'utf8');
  const exists = (rel) => fs.existsSync(path.join(proj.root, rel));
  const allow = () => JSON.parse(read('.uxagent/config.json')).validate.components?.allow ?? [];
  const add = async (args = [], io = {}) => {
    const out = [];
    const err = [];
    const code = await cli(args, { cwd: proj.root, out: (l) => out.push(l), err: (l) => err.push(l), interactive: false, ...io });
    return { code, out: out.join('\n'), err: err.join('\n') };
  };
  return { ...proj, read, exists, allow, add };
}

const snapshot = (p) => ({ registry: p.exists(REGISTRY) ? p.read(REGISTRY) : null, config: p.read('.uxagent/config.json') });

test('it proposes rows and allowlist entries, and with no terminal writes nothing and exits 3', async () => {
  const p = project();
  const before = snapshot(p);
  const r = await p.add();
  assert.equal(r.code, 3, r.err);
  assert.match(r.out, /2 components of this project have no row in design-system\/guidelines\/components\.md/);
  assert.match(r.out, /Button\s+src\/components\/Button\.tsx/);
  assert.match(r.out, /Card\s+src\/components\/Card\.tsx/);
  assert.doesNotMatch(r.out, /main\.tsx/, 'a file that is not named like a component is not proposed');
  assert.match(r.out, /@radix-ui\/\*  \(a family\)/);
  assert.match(r.out, /@radix-ui\/react-dialog: Dialog/);
  assert.match(r.out, /^ {2}lucide-react: ChevronDown {2}\(1 file\)$/m);
  assert.match(r.out, /Answer with: --components <all\|none\|Name,Name>/);
  assert.match(r.out, /Answer with: --packages <all\|none\|name,name>/);
  assert.deepEqual(snapshot(p), before);
});

test('--all adds a row per component and the allowlist entries; the rest of the registry is kept', async () => {
  const p = project();
  const r = await p.add(['--all']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Added 2 rows in design-system\/guidelines\/components\.md: Button, Card\./);
  assert.match(r.out, /Added to validate\.components\.allow in \.uxagent\/config\.json: @radix-ui\/\*, lucide-react\./);
  assert.deepEqual(p.allow(), ['@radix-ui/*', 'lucide-react']);

  // Only the rows changed: every other line is as the template had it, in the same order.
  const was = TEMPLATE.split('\n');
  const now = p.read(REGISTRY).split('\n');
  const placeholder = was.find((l) => l.startsWith('| <Name> |'));
  assert.deepEqual(now.filter((l) => was.includes(l)), was.filter((l) => l !== placeholder));
  const added = now.filter((l) => !was.includes(l));
  assert.deepEqual(added, [
    '| Button | `<Figma node link>` | `src/components/Button.tsx` |  |  |  |',
    '| Card | `<Figma node link>` | `src/components/Card.tsx` |  |  |  |',
  ]);
  assert.ok(now.indexOf(added[0]) > now.findIndex((l) => l.startsWith('| --- |')), 'rows follow the header');
  assert.ok(p.read(REGISTRY).includes('### <Name>'), 'the property mapping block is untouched');

  // The validator is satisfied: no unregistered component, no third-party finding.
  const check = await p.run();
  assert.deepEqual(check.unregistered, []);
  assert.deepEqual(check.deviations.filter((d) => d.rule === 'third-party-component'), []);
});

test('accepting a subset writes only that subset', async () => {
  const p = project();
  const r = await p.add(['--components', 'card', '--packages', '@radix-ui/react-dialog']);
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(p.allow(), ['@radix-ui/react-dialog']);
  const registry = p.read(REGISTRY);
  assert.match(registry, /^\| Card \|/m);
  assert.doesNotMatch(registry, /^\| Button \|/m);

  const check = await p.run();
  assert.deepEqual(check.unregistered.map((u) => u.name), ['Button']);
  assert.deepEqual(check.deviations.map((d) => d.detail.match(/from `([^`]+)`/)[1]).sort(), ['@radix-ui/react-popover', 'lucide-react']);

  // A file path names a component too, and `none` skips a kind.
  const again = await p.add(['--components', 'src/components/Button.tsx', '--packages', 'none']);
  assert.equal(again.code, 0, again.err);
  assert.match(p.read(REGISTRY), /^\| Button \|/m);
  assert.deepEqual(p.allow(), ['@radix-ui/react-dialog']);
});

test('running it twice changes nothing the second time', async () => {
  const p = project();
  assert.equal((await p.add(['--all'])).code, 0);
  const before = snapshot(p);
  const second = await p.add(['--all']);
  assert.equal(second.code, 0);
  assert.match(second.out, /nothing to add/);
  assert.deepEqual(snapshot(p), before);

  // The same answers again, while something else is still open, are not an error.
  const p2 = project();
  assert.equal((await p2.add(['--components', 'Button', '--packages', 'lucide-react'])).code, 0);
  const done = snapshot(p2);
  const repeat = await p2.add(['--components', 'Button,Card', '--packages', 'lucide-react,@radix-ui/*']);
  assert.equal(repeat.code, 0, repeat.err);
  assert.deepEqual(p2.allow(), ['lucide-react', '@radix-ui/*']);
  assert.equal(p2.read(REGISTRY).match(/^\| Button \|/gm).length, 1);
  assert.match(p2.read(REGISTRY), /^\| Card \|/m);
  assert.notEqual(snapshot(p2).registry, done.registry);
});

test('existing allowlist entries, rows, and notes stay; only new ones are added', async () => {
  const registry = TEMPLATE.replace(
    '| <Name> |',
    '| Button | `https://figma.com/design/abc?node-id=1-2` | `src/components/Button.tsx` | `button--default` | ✓ | Hand-written note |\n| <Name> |',
  );
  const p = project(FILES, { registry, config: { components: { allow: ['zod'] } } });
  const r = await p.add(['--all']);
  assert.equal(r.code, 0, r.err);
  assert.deepEqual(p.allow(), ['zod', '@radix-ui/*', 'lucide-react']);
  const text = p.read(REGISTRY);
  assert.ok(text.includes('| Button | `https://figma.com/design/abc?node-id=1-2` | `src/components/Button.tsx` | `button--default` | ✓ | Hand-written note |'));
  assert.equal(text.match(/^\| Button \|/gm).length, 1);
  assert.match(text, /^\| Card \|/m);
  assert.doesNotMatch(r.out, /Button\s+src\/components\/Button\.tsx/, 'a registered component is not proposed');
});

test('a registry that is missing is created; one with no table is left alone', async () => {
  const none = project(FILES, { registry: null });
  assert.equal(none.exists(REGISTRY), false);
  const r = await none.add(['--components', 'all', '--packages', 'none']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Created 2 rows/);
  assert.match(none.read(REGISTRY), /^\| Component \| Figma \| Code \| Story \| Code Connect \| Notes \|$/m);
  assert.deepEqual((await none.run()).unregistered, []);

  const prose = '# Components\n\nWe keep these in Figma only.\n';
  const odd = project(FILES, { registry: prose });
  const bad = await odd.add(['--components', 'all', '--packages', 'all']);
  assert.equal(bad.code, 2);
  assert.match(bad.err, /was left alone: it has no inventory table/);
  assert.equal(odd.read(REGISTRY), prose);
  assert.deepEqual(odd.allow(), [], 'nothing was written, including the allowlist');
});

test('line endings and a comment holding a table-like example are kept', () => {
  const text = TEMPLATE.replace(/\n/g, '\r\n').replace('<!-- The component registry.', '<!-- | Component | Code |\r\n| --- | --- |\r\n| Fake | `x.tsx` |\r\n The component registry.');
  const result = addRows(text, [{ name: 'Button', file: 'src/Button.tsx' }]);
  assert.ok(result.text.includes('\r\n| Button | `<Figma node link>` | `src/Button.tsx` |  |  |  |\r\n'));
  assert.ok(!result.text.replace(/\r\n/g, '').includes('\n'), 'every line ending is still CRLF');
  assert.ok(result.text.includes('| Fake | `x.tsx` |'), 'the comment is untouched');
  assert.equal(result.text.match(/^\| Button \|/gm).length, 1);
});

test('mixed line endings are kept line by line, and a table without a trailing newline gets none', () => {
  const head = '| Component | Code |\n| --- | --- |';
  const text = `# Components\r\n\r\n${head}\n| Card | \`src/Card.tsx\` |\r\n\r\nNotes\n`;
  const result = addRows(text, [{ name: 'Button', file: 'src/Button.tsx' }]);
  assert.equal(result.text, `# Components\r\n\r\n${head}\n| Card | \`src/Card.tsx\` |\r\n| Button | \`src/Button.tsx\` |\r\n\r\nNotes\n`);
  const end = addRows(`${head}\n| Card | x |`, [{ name: 'Button', file: 'src/Button.tsx' }]);
  assert.equal(end.text, `${head}\n| Card | x |\n| Button | \`src/Button.tsx\` |`);
});

test('a component listed in a second inventory table is not added again; new rows go to the first', () => {
  const head = '| Component | Code |\n| --- | --- |';
  const text = `### Core\n\n${head}\n| <Name> | |\n\n### This project\n\n${head}\n| Hero | \`src/Hero.tsx\` |\n`;
  const result = addRows(text, [{ name: 'Hero', file: 'src/Hero.tsx' }, { name: 'Button', file: 'src/Button.tsx' }]);
  assert.deepEqual(result.added.map((c) => c.name), ['Button']);
  assert.deepEqual(result.skipped.map((c) => c.name), ['Hero']);
  assert.equal(result.text, `### Core\n\n${head}\n| Button | \`src/Button.tsx\` |\n\n### This project\n\n${head}\n| Hero | \`src/Hero.tsx\` |\n`);
});

test('a row named with a comment in its cell counts as listed', () => {
  const text = '| Component | Code |\n| --- | --- |\n| Button <!-- was Btn --> | |\n';
  const result = addRows(text, [{ name: 'Button', file: 'src/Button.tsx' }]);
  assert.equal(result.text, null);
  assert.deepEqual(result.skipped.map((c) => c.name), ['Button']);
});

test('a name or package that matches nothing stops the run before anything is written', async () => {
  const p = project();
  const before = snapshot(p);
  const r = await p.add(['--components', 'Button,Nope', '--packages', 'all']);
  assert.equal(r.code, 2);
  assert.match(r.err, /`Nope` is not in the proposed components/);
  const q = await p.add(['--components', 'all', '--packages', 'left-pad']);
  assert.equal(q.code, 2);
  assert.match(q.err, /`left-pad` is not in the proposed packages/);
  assert.deepEqual(snapshot(p), before);
});

test('--dry-run shows the change and writes nothing', async () => {
  const p = project();
  const before = snapshot(p);
  const r = await p.add(['--all', '--dry-run']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Would add 2 rows/);
  assert.match(r.out, /Would add to validate\.components\.allow/);
  assert.match(r.out, /dry run/);
  assert.deepEqual(snapshot(p), before);
});

test('several apps: every app is scanned, and --app narrows it to one', async () => {
  const files = {
    'web/src/Nav.tsx': "import { Menu } from 'menu-lib';\nexport const Nav = () => <Menu />;\n",
    'admin/src/Table.tsx': "import { Grid } from 'grid-lib';\nexport const Table = () => <Grid />;\n",
  };
  const apps = { apps: [{ name: 'web', path: 'web/src' }, { name: 'admin', path: 'admin/src' }] };
  const p = project(files, { root: apps });
  const all = await p.add();
  assert.equal(all.code, 3);
  for (const word of ['Nav', 'Table', 'menu-lib', 'grid-lib']) assert.match(all.out, new RegExp(word));

  const one = await p.add(['--app', 'admin']);
  assert.match(one.out, /Table/);
  assert.doesNotMatch(one.out, /Nav|menu-lib/);

  const done = await p.add(['--all']);
  assert.equal(done.code, 0, done.err);
  assert.match(p.read(REGISTRY), /\| Nav \| .* \| `web\/src\/Nav\.tsx` \|/);
  assert.match(p.read(REGISTRY), /\| Table \| .* \| `admin\/src\/Table\.tsx` \|/);
  assert.deepEqual(p.allow(), ['grid-lib', 'menu-lib']);
});

test('on a terminal it asks, and writes what the answers say', async () => {
  const p = project();
  const input = new PassThrough();
  const output = new PassThrough();
  input.isTTY = true;
  output.isTTY = true;
  input.end('Card\nlucide-react\n');
  const r = await p.add([], { interactive: true, input, output });
  assert.equal(r.code, 0, r.err);
  assert.match(p.read(REGISTRY), /^\| Card \|/m);
  assert.doesNotMatch(p.read(REGISTRY), /^\| Button \|/m);
  assert.deepEqual(p.allow(), ['lucide-react']);
});

test('a bad flag after a question answered at the prompt still lets go of the terminal', async () => {
  const p = project();
  const before = snapshot(p);
  // A terminal that stays open: nothing ends the input, as nothing ends a real one.
  const input = new PassThrough();
  const output = new PassThrough();
  input.write('Card\n');
  const r = await p.add(['--packages', 'left-pad'], { interactive: true, input, output });
  assert.equal(r.code, 2);
  assert.match(r.err, /`left-pad` is not in the proposed packages/);
  assert.deepEqual(snapshot(p), before);
  // readline was closed: it no longer listens to the input, so the process can end.
  assert.equal(input.listenerCount('data') + input.listenerCount('readable') + input.listenerCount('end'), 0, 'the asker still holds the terminal');
});

test('two files with the same component name: one row is added, and it says which file got it', async () => {
  const files = {
    'src/components/Button/index.tsx': BUTTON,
    'src/widgets/Button.tsx': BUTTON,
    'src/components/Card.tsx': CARD,
  };
  const p = project(files);
  const dry = await p.add(['--components', 'all', '--dry-run']);
  assert.equal(dry.code, 0, dry.err);
  assert.match(dry.out, /Would add 2 rows in design-system\/guidelines\/components\.md: Button, Card\./);
  assert.doesNotMatch(dry.out, /Already in the registry/);
  assert.match(dry.out, /^More than one file is named Button\. The row is for src\/components\/Button\/index\.tsx; src\/widgets\/Button\.tsx would get no row\.$/m);

  const r = await p.add(['--components', 'all']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Added 2 rows in design-system\/guidelines\/components\.md: Button, Card\./);
  assert.doesNotMatch(r.out, /Already in the registry/);
  assert.match(r.out, /^More than one file is named Button\. The row is for src\/components\/Button\/index\.tsx; src\/widgets\/Button\.tsx got no row\.$/m);
  assert.match(r.out, /^ {2}If they are one component, add the other path to the row's Code cell\. If they are two, give one of them another name\.$/m);
  assert.equal(p.read(REGISTRY).match(/^\| Button \|/gm).length, 1);
  assert.match(p.read(REGISTRY), /^\| Button \| .* \| `src\/components\/Button\/index\.tsx` \|/m);

  // A name the registry already had is still said to be there, once per file.
  const again = addRows(p.read(REGISTRY), [{ name: 'Button', file: 'src/widgets/Button.tsx' }, { name: 'Button', file: 'src/other/Button.tsx' }]);
  assert.deepEqual([again.added, again.sameName, again.skipped.map((c) => c.file)], [[], [], ['src/widgets/Button.tsx', 'src/other/Button.tsx']]);

  // With no registry yet, the new file gets one row for the name too.
  const fresh = addRows(null, [{ name: 'Button', file: 'a/Button.tsx' }, { name: 'button', file: 'b/button.tsx' }, { name: 'Card', file: 'a/Card.tsx' }]);
  assert.deepEqual(fresh.added.map((c) => c.file), ['a/Button.tsx', 'a/Card.tsx']);
  assert.deepEqual(fresh.sameName, [{ name: 'button', file: 'b/button.tsx', kept: 'a/Button.tsx' }]);
  assert.equal(fresh.text.match(/^\| button \|/gim).length, 1);
});

test('with nothing to propose it says so and exits 0', async () => {
  const p = project({ 'src/lib.ts': 'export const x = 1;\n' });
  const r = await p.add();
  assert.equal(r.code, 0);
  assert.match(r.out, /nothing to add/);
});

test('outside a project it says what to do', async () => {
  const out = [];
  const err = [];
  const code = await cli([], { cwd: fs.mkdtempSync(path.join(os.tmpdir(), 'ds-add-none-')), out: (l) => out.push(l), err: (l) => err.push(l), interactive: false });
  assert.equal(code, 2);
  assert.match(err.join('\n'), /npx uxagent setup/);
});

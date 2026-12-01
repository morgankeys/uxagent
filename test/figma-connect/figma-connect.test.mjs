// `npx uxagent figma-connect`: checks the Code Connect setup, lists what is connected,
// scaffolds one component's file from its registry row, and runs `connect`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cli } from '../../scripts/figma-connect/index.mjs';
import { parseRegistry } from '../../scripts/figma-connect/registry.mjs';

const LINK = 'https://www.figma.com/design/AbC123/Library?node-id=12-34';

const REGISTRY = `# Components

## Inventory

<!-- comment | with a pipe -->

| Component | Figma | Code | Story | Code Connect | Notes |
| --- | --- | --- | --- | --- | --- |
| <Name> | \`<Figma node link>\` | \`src/components/<Name>.<ext>\` | \`<story id>\` | | placeholder |
| Button | \`${LINK}\` | \`src/components/Button.svelte\` | \`button--primary\` | | |
| Card | \`${LINK.replace('12-34', '5-6')}\` | \`src/components/Card.svelte\` | | | |
| Badge | | \`src/components/Badge.svelte\` | | | not in Figma |
| Tooltip | \`${LINK.replace('12-34', '7-8')}\` | | | | Figma only |

## Property mappings

### <Name>

| Figma property | Figma values | Code attribute | Code values |
| --- | --- | --- | --- |
| \`<Size>\` | \`<Small>\`, \`<Medium>\` | \`data-size\` | \`<sm>\`, \`<md>\` |

### Button

| Figma property | Figma values | Code attribute | Code values |
| --- | --- | --- | --- |
| \`Size\` | \`Small\`, \`Medium\` | \`data-size\` | \`sm\`, \`md\` |
| \`Tone\` | \`Primary\`, \`Quiet\`, \`Danger\` | \`data-tone\` | \`primary\`, \`quiet\` |
`;

function makeProject({ config = {}, files = {} } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'figma-connect-'));
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  };
  write('.uxagent/config.json', JSON.stringify({ version: 2, figma: { site: null, library: LINK }, ...config }, null, 2));
  write('design-system/guidelines/components.md', REGISTRY);
  for (const name of ['Button', 'Card', 'Badge']) write(`src/components/${name}.svelte`, '<div></div>\n');
  for (const [rel, text] of Object.entries(files)) write(rel, text);
  return {
    root,
    write,
    read: (rel) => fs.readFileSync(path.join(root, rel), 'utf8'),
    exists: (rel) => fs.existsSync(path.join(root, rel)),
    run: async (argv = []) => {
      const out = [];
      const err = [];
      const code = await cli(argv, { cwd: root, out: (l) => out.push(l), err: (l) => err.push(l) });
      return { code, out: out.join('\n'), err: err.join('\n') };
    },
  };
}

const SETUP = {
  'package.json': JSON.stringify({ name: 'site', devDependencies: { '@figma/code-connect': '1.4.2' } }),
  'figma.config.json': JSON.stringify({ codeConnect: { include: ['src/**/*.figma.js'], label: 'Svelte', language: 'html' } }),
  '.env.example': 'FIGMA_ACCESS_TOKEN=\n',
};

test('the registry parser skips placeholders and comments, and reads property mappings', () => {
  const r = parseRegistry(REGISTRY);
  assert.deepEqual(r.rows.map((x) => x.name), ['Button', 'Card', 'Badge', 'Tooltip']);
  assert.deepEqual(r.rows[0].code, ['src/components/Button.svelte']);
  assert.equal(r.rows[0].story, 'button--primary');
  assert.deepEqual(Object.keys(r.mappings), ['button']);
  assert.deepEqual(r.mappings.button[0], { figmaProperty: 'Size', figmaValues: ['Small', 'Medium'], codeAttribute: 'data-size', codeValues: ['sm', 'md'] });
});

test('with no component it reports the setup gaps and every component by state, writing nothing', async () => {
  const p = makeProject({ config: { apps: [{ name: 'app', path: 'src' }] } });
  p.write('src/components/Card.figma.js', '// url=x\n');
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /todo {2}`@figma\/code-connect` is not a dev dependency/);
  assert.match(r.out, /todo {2}No figma\.config\.json/);
  assert.match(r.out, /todo {2}`connect` has no command yet/);
  assert.match(r.out, /Connected \(1\):\n {2}Card {2}src\/components\/Card\.figma\.js {2}\(not yet ✓ in the registry\)/);
  assert.match(r.out, /Ready to connect.*\(1\):\n {2}Button/);
  assert.match(r.out, /No Figma node link in the registry \(1\):\n {2}Badge/);
  assert.match(r.out, /No code path in the registry \(1\):\n {2}Tooltip/);
  assert.match(r.out, /Publishing is the owner's step/);
  assert.equal(p.exists('src/components/Button.figma.js'), false);
});

test('with a complete setup every check is ok', async () => {
  const p = makeProject({ config: { apps: [{ name: 'app', path: 'src', commands: { connect: 'npx figma connect parse' } }] }, files: SETUP });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.doesNotMatch(r.out, /todo/);
  assert.match(r.out, /figma\.config\.json includes `src\/\*\*\/\*\.figma\.js`/);
});

test('a version range is reported as not pinned', async () => {
  const p = makeProject({ files: { ...SETUP, 'package.json': JSON.stringify({ devDependencies: { '@figma/code-connect': '^1.4.2' } }) } });
  const r = await p.run();
  assert.match(r.out, /is \^1\.4\.2; pin it/);
});

test('one component: scaffolds its file from the registry row and lists the others ready', async () => {
  const p = makeProject({ files: SETUP });
  const r = await p.run(['button']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Wrote src\/components\/Button\.figma\.js: .* 2 properties/);
  const text = p.read('src/components/Button.figma.js');
  assert.match(text, new RegExp(`^// url=${LINK.replace(/[?.]/g, '\\$&')}\n`));
  assert.match(text, /\/\/ source=src\/components\/Button\.svelte/);
  assert.match(text, /import figma from 'figma'/);
  assert.match(text, /const size = instance\.getEnum\('Size', \{ 'Small': 'sm', 'Medium': 'md' \}\)/);
  // Three Figma values, two code values: left for the agent.
  assert.match(text, /TODO: the registry lists a different number/);
  assert.match(text, /const tone = instance\.getString\('Tone'\)/);
  assert.match(text, /example: figma\.code`<Button size="\$\{size\}" tone="\$\{tone\}" \/>`/);
  assert.match(text, /id: 'button'/);
  assert.doesNotMatch(r.out, /does not match `codeConnect\.include`/);
  // Card is ready too; Badge and Tooltip are not.
  assert.match(r.out, /Also ready to connect \(1\), if the user wants them: Card\./);
  // Nothing else was written.
  assert.equal(p.exists('src/components/Card.figma.js'), false);
});

test('a TypeScript project gets a .figma.ts file, and a file outside the include is noted', async () => {
  const p = makeProject({ config: { apps: [{ name: 'app', path: 'src', stack: { language: 'TypeScript' } }] }, files: SETUP });
  const r = await p.run(['Card']);
  assert.equal(r.code, 0, r.err);
  assert.ok(p.exists('src/components/Card.figma.ts'));
  assert.match(r.out, /does not match `codeConnect\.include`/);
  assert.match(p.read('src/components/Card.figma.ts'), /registry has no property mapping/);
});

test('an existing file is never changed', async () => {
  const p = makeProject({ files: { ...SETUP, 'src/components/Button.figma.ts': 'mine\n' } });
  const r = await p.run(['Button']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /already has a Code Connect file: src\/components\/Button\.figma\.ts/);
  assert.equal(p.read('src/components/Button.figma.ts'), 'mine\n');
});

test('a component without a Figma link or code path cannot be scaffolded (exit 1)', async () => {
  const p = makeProject({ files: SETUP });
  let r = await p.run(['Badge']);
  assert.equal(r.code, 1);
  assert.match(r.out, /no Figma node link/);
  r = await p.run(['Tooltip']);
  assert.equal(r.code, 1);
  assert.match(r.out, /no code path in the registry/);
});

test('an unknown component is exit 2 and lists the registered ones', async () => {
  const p = makeProject();
  const r = await p.run(['Modal']);
  assert.equal(r.code, 2);
  assert.match(r.err, /`Modal` is not in the component registry.*Registered: Button, Card, Badge, Tooltip/);
});

test('--connect runs the app\'s connect command and reports its result', async () => {
  const ok = makeProject({ config: { apps: [{ name: 'app', path: 'src', commands: { connect: 'node -e "console.log(\'parsed 1 file\')"' } }] }, files: SETUP });
  let r = await ok.run(['--connect']);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /parsed 1 file/);
  assert.match(r.out, /`connect` passed\./);

  const bad = makeProject({ config: { apps: [{ name: 'app', path: 'src', commands: { connect: 'node -e "process.exit(4)"' } }] }, files: SETUP });
  r = await bad.run(['--connect']);
  assert.equal(r.code, 1);
  assert.match(r.out, /`connect` failed \(exit 4\)/);

  const none = makeProject({ files: SETUP });
  r = await none.run(['--connect']);
  assert.equal(r.code, 1);
  assert.match(r.out, /has no command in the app `app`, so nothing was run/);
});

test('with two apps, a component picks its app; --connect alone needs --app', async () => {
  const apps = [{ name: 'web', path: 'src' }, { name: 'docs', path: 'docs-site' }];
  const p = makeProject({ config: { apps }, files: SETUP });
  let r = await p.run(['Button']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Code Connect setup for the app `web`/);
  r = await p.run(['--connect']);
  assert.equal(r.code, 2);
  assert.match(r.err, /--app <name>: web, docs/);
  r = await p.run(['--app', 'docs']);
  assert.equal(r.code, 0);
  assert.match(r.out, /No component in the registry .* has its code in the app `docs`/);
});

test('a project that does not use Figma has nothing to do', async () => {
  const p = makeProject({ config: { figma: false } });
  const r = await p.run(['Button']);
  assert.equal(r.code, 0);
  assert.match(r.out, /does not use Figma/);
  assert.equal(p.exists('src/components/Button.figma.js'), false);
});

test('outside a project it says so (exit 2)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'figma-connect-none-'));
  const err = [];
  const code = await cli([], { cwd: dir, out: () => {}, err: (l) => err.push(l) });
  assert.equal(code, 2);
  assert.match(err.join('\n'), /No \.uxagent\/config\.json/);
});

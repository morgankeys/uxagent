// `npx uxagent design-catalog`: the component inventory from the registry and the app folders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cli } from '../../scripts/design-catalog/index.mjs';

const REGISTRY = `# Components

| Component | Figma | Code | Story | Code Connect | Notes |
| --- | --- | --- | --- | --- | --- |
| <Name> | \`<Figma node link>\` | \`src/components/<Name>.<ext>\` | \`<story id>\` | | |
| Button | | \`src/components/Button.svelte\` | \`button--default\` | | |
| Card | | \`src/components/Card.svelte\` | | | |
| Gone | | \`src/components/Gone.svelte\` | | | |
| Tooltip | \`https://www.figma.com/design/x/y?node-id=1-2\` | | | | |
`;

function makeProject({ config = {}, files = {} } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'design-catalog-'));
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  };
  write('.uxagent/config.json', JSON.stringify({ version: 2, ...config }, null, 2));
  write('design-system/guidelines/components.md', REGISTRY);
  const stock = {
    'src/components/Button.svelte': '<button></button>',
    'src/components/Button.stories.js': 'export default {}',
    'src/components/Card.svelte': '<div></div>',
    'src/components/Avatar/index.tsx': 'export default () => null',
    'src/components/Avatar/Avatar.stories.tsx': 'export default {}',
    'src/components/helpers.js': '',
    'src/components/Button.figma.ts': '// url=x',
    'src/routes/+page.svelte': '<p></p>',
  };
  for (const [rel, text] of Object.entries({ ...stock, ...files })) write(rel, text);
  return {
    root,
    run: async (argv = []) => {
      const out = [];
      const err = [];
      const code = await cli(argv, { cwd: root, out: (l) => out.push(l), err: (l) => err.push(l) });
      return { code, out: out.join('\n'), err: err.join('\n') };
    },
  };
}

test('lists registered components with and without stories, unregistered ones, and broken rows', async () => {
  const p = makeProject();
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Workbench: not set up yet \(`stories` and `stories-build` not wired\)/);
  assert.match(r.out, /Registered, with a story \(1\):\n {2}Button {2}src\/components\/Button\.stories\.js\n/);
  assert.match(r.out, /Registered, no story yet \(1\):\n {2}Card {2}src\/components\/Card\.svelte/);
  assert.match(r.out, /Not in the registry \(1\):\n {2}Avatar {2}src\/components\/Avatar\/index\.tsx {2}\(story: src\/components\/Avatar\/Avatar\.stories\.tsx\)/);
  assert.match(r.out, /code path does not exist \(1\):\n {2}Gone {2}src\/components\/Gone\.svelte/);
  assert.match(r.out, /no code path .*\(1\):\n {2}Tooltip/);
  // Stories, Code Connect files, routes, and helpers are not components.
  assert.doesNotMatch(r.out, /\+page|helpers|Button\.figma/);
});

test('--check fails while a registered component has no story', async () => {
  const p = makeProject();
  assert.equal((await p.run(['--check'])).code, 1);
  const done = makeProject({ files: { 'src/components/Card.stories.ts': 'export default {}' } });
  const r = await done.run(['--check']);
  assert.equal(r.code, 0);
  assert.match(r.out, /Card {2}src\/components\/Card\.stories\.ts {2}\(no story id in the registry yet\)/);
});

test('reports a wired workbench, honours validate.ignore and componentExtensions', async () => {
  const p = makeProject({
    config: {
      apps: [{ name: 'app', path: 'src', commands: { stories: 'storybook dev', 'stories-build': 'storybook build' } }],
      validate: { ignore: ['src/legacy/**'], componentExtensions: { '.mdx': 'astro' } },
    },
    files: { 'src/legacy/Old.svelte': '', 'src/components/Doc.mdx': '' },
  });
  const r = await p.run();
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Workbench: `stories` runs `storybook dev`; `stories-build` runs `storybook build`\./);
  assert.match(r.out, /Doc {2}src\/components\/Doc\.mdx/);
  assert.doesNotMatch(r.out, /Old/);
});

test('--app narrows to one app; an unknown app is exit 2', async () => {
  const p = makeProject({
    config: { apps: [{ name: 'web', path: 'src' }, { name: 'docs', path: 'site' }] },
    files: { 'site/Hero.vue': '<template></template>' },
  });
  let r = await p.run(['--app', 'docs']);
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /Workbench for the app `docs`/);
  assert.match(r.out, /Not in the registry \(1\):\n {2}Hero/);
  assert.doesNotMatch(r.out, /Button|Gone|Tooltip/);
  r = await p.run(['--app', 'nope']);
  assert.equal(r.code, 2);
  assert.match(r.err, /No app is named `nope`/);
});

test('outside a project it says so (exit 2)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'design-catalog-none-'));
  const err = [];
  assert.equal(await cli([], { cwd: dir, out: () => {}, err: (l) => err.push(l) }), 2);
  assert.match(err.join('\n'), /No \.uxagent\/config\.json/);
});

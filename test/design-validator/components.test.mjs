import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { allowed, blankComments, packageName, readImports } from '../../scripts/design-validator/components.mjs';
import { designSystemConfig } from '../../scripts/design-validator/stylelint-config.mjs';
import { details, makeProject, summary } from './helpers.mjs';

const RULE = 'third-party-component';
const flagged = (r) => r.deviations.filter((d) => d.rule === RULE);
const where = (r) => flagged(r).map((d) => `${d.file}:${d.line}`).sort();
const msg = (name, from) => `\`${name}\` from \`${from}\` is a component from a package that is not on \`validate.components.allow\`.`;

test('a package that is not allow-listed: one deviation per rendered component, in the backlog, exit 0', async () => {
  const proj = makeProject({
    'src/routes/Page.tsx': [
      "import { Button, TextField } from '@mui/material';",
      "import Card from '@mui/material/Card';",
      '',
      'export default function Page() {',
      '  return <Card><TextField label="Name" /><Button variant="text">Save</Button></Card>;',
      '}',
    ].join('\n'),
  });
  const r = await proj.run();
  assert.equal(r.code, 0);
  assert.deepEqual(summary(flagged(r)), [`${RULE}@1`, `${RULE}@1`, `${RULE}@2`]);
  assert.deepEqual(details(r.deviations, RULE).sort(), [
    msg('Button', '@mui/material'),
    msg('Card', '@mui/material/Card'),
    msg('TextField', '@mui/material'),
  ]);
  const backlog = proj.backlog();
  assert.match(backlog, /### `src\/routes\/Page\.tsx`/);
  assert.ok(backlog.includes(`- **L2 · ${RULE}** — ${msg('Card', '@mui/material/Card')}\n  - Rationale: Unknown — needs review`));
  assert.match(backlog, /\| `third-party-component` \| 3 \|/);
  assert.match(r.output, /third-party-component: 3/);

  const strict = await proj.run({ strict: true });
  assert.equal(strict.code, 1);
});

test('rationale for a component finding carries forward when the import moves', async () => {
  const file = (pad) => `${pad}import { Button } from 'some-ui';\nexport const A = () => <Button />;\n`;
  const proj = makeProject({ 'src/A.jsx': file('') });
  await proj.run();
  fs.writeFileSync(proj.backlogPath, proj.backlog().replace('Rationale: Unknown — needs review', 'Rationale: Our Button has no icon-only variant yet.'));
  proj.write('src/A.jsx', file('\n\n'));
  const r = await proj.run();
  assert.equal(flagged(r)[0].line, 3);
  assert.match(proj.backlog(), /\*\*L3 · third-party-component\*\* — .*\n {2}- Rationale: Our Button has no icon-only variant yet\./);
});

test('allow-listed packages: an exact name covers its subpaths, `/*` covers a family or scope', async () => {
  const proj = makeProject(
    {
      'src/A.tsx': [
        "import { Button } from '@mui/material';",
        "import Card from '@mui/material/Card';",
        "import * as Dialog from '@radix-ui/react-dialog';",
        "import { Root } from '@radix-ui/react-popover';",
        "import { ChevronDown } from 'lucide-react';",
        "import { Icon } from 'icons/solid';",
        'export const A = () => <Card><Button /><Dialog.Root /><Root /><ChevronDown /><Icon /></Card>;',
      ].join('\n'),
    },
    { config: { components: { allow: ['@mui/material', '@radix-ui/*', 'icons/*'] } } },
  );
  const r = await proj.run();
  assert.deepEqual(details(r.deviations, RULE), [msg('ChevronDown', 'lucide-react')]);
});

test('local components are never flagged: relative, aliases, tsconfig paths, workspace packages', async () => {
  const proj = makeProject({
    'package.json': JSON.stringify({
      name: 'my-app',
      dependencies: { '@acme/ui': 'workspace:*', 'local-kit': 'file:../kit', 'some-ui': '^1.0.0' },
    }),
    'tsconfig.json': [
      '{',
      '  // path aliases',
      '  "compilerOptions": {',
      '    "paths": { "@components/*": ["./src/components/*"], "ui": ["./src/ui/index.ts"], },',
      '  },',
      '}',
    ].join('\n'),
    'src/A.tsx': [
      "import Card from './Card';",
      "import Header from '../Header';",
      "import Nav from '$lib/Nav.svelte';",
      "import Footer from '@/components/Footer';",
      "import Hero from '~/components/Hero';",
      "import Tile from '#components/Tile';",
      "import Badge from '@components/Badge';",
      "import { Panel } from 'ui';",
      "import { Button } from '@acme/ui';",
      "import { Box } from 'local-kit';",
      "import { Self } from 'my-app/components';",
      'export const A = () => <><Card /><Header /><Nav /><Footer /><Hero /><Tile /><Badge /><Panel /><Button /><Box /><Self /></>;',
    ].join('\n'),
  });
  const r = await proj.run();
  assert.deepEqual(flagged(r), []);
});

test('each app is read with its own tsconfig and package.json, and the project root\'s', async () => {
  const page = [
    "import { Button } from '@components/Button';",
    "import { Icon } from '@acme/ui';",
    "import { Shared } from '@shared/Shared';",
    "import { Self } from 'shop/Self';",
    "import { Other } from 'some-ui';",
    'export const Page = () => <><Button /><Icon /><Shared /><Self /><Other /></>;',
    '',
  ].join('\n');
  const proj = makeProject(
    {
      'tsconfig.json': JSON.stringify({ compilerOptions: { paths: { '@shared/*': ['./shared/*'] } } }),
      'package.json': JSON.stringify({ name: 'workspace', private: true }),
      'apps/shop/tsconfig.json': JSON.stringify({ compilerOptions: { paths: { '@components/*': ['./src/components/*'] } } }),
      'apps/shop/package.json': JSON.stringify({ name: 'shop', dependencies: { '@acme/ui': 'workspace:*', 'some-ui': '^1.0.0' } }),
      'apps/shop/src/Page.tsx': page,
      // The other app has neither alias nor the workspace package: there they are packages.
      'apps/admin/package.json': JSON.stringify({ name: 'admin', dependencies: { '@acme/ui': '^2.0.0' } }),
      'apps/admin/src/Page.tsx': page,
    },
    { config: { include: null }, root: { apps: [{ name: 'shop', path: 'apps/shop' }, { name: 'admin', path: 'apps/admin' }] } },
  );
  const r = await proj.run();
  assert.deepEqual(r.deviations.filter((d) => d.rule === RULE).map((d) => `${d.file}:${d.line} ${d.package}`), [
    'apps/admin/src/Page.tsx:1 @components/Button',
    'apps/admin/src/Page.tsx:2 @acme/ui',
    'apps/admin/src/Page.tsx:4 shop',
    'apps/admin/src/Page.tsx:5 some-ui',
    'apps/shop/src/Page.tsx:5 some-ui',
  ]);
});

test('path aliases in a tsconfig the root one references, or one beside it, are this codebase', async () => {
  const page = "import { Button } from '@components/Button';\nimport { Tile } from '@tiles/Tile';\nimport { Leaf } from '@leaf/Leaf';\nimport { Other } from 'some-ui';\nexport const Page = () => <><Button /><Tile /><Leaf /><Other /></>;\n";
  // The Vite template: the root tsconfig.json has only `references`.
  const vite = makeProject({
    'src/Page.tsx': page,
    'tsconfig.json': JSON.stringify({ files: [], references: [{ path: './tsconfig.app.json' }, { path: './tsconfig.node.json' }, { path: './packages/tiles' }, { path: './gone' }] }),
    'tsconfig.app.json': '{\n  // comments, as tsc allows\n  "compilerOptions": { "paths": { "@components/*": ["./src/components/*"] } },\n}\n',
    'tsconfig.node.json': JSON.stringify({ compilerOptions: {}, references: [{ path: './tsconfig.json' }] }),
    'packages/tiles/tsconfig.json': JSON.stringify({ compilerOptions: { paths: { '@tiles/*': ['./src/*'] } }, references: [{ path: './leaf.json' }] }),
    'packages/tiles/leaf.json': JSON.stringify({ compilerOptions: { paths: { '@leaf/*': ['./leaf/*'] } } }),
  });
  assert.deepEqual(details((await vite.run()).deviations, RULE), [msg('Other', 'some-ui')]);
  // Not referenced, but beside the root one: read as well. A jsconfig counts the same.
  const beside = makeProject({
    'src/Page.tsx': page,
    'tsconfig.json': JSON.stringify({ files: [] }),
    'tsconfig.app.json': JSON.stringify({ compilerOptions: { paths: { '@components/*': ['./src/components/*'], '@tiles/*': ['./t/*'] } } }),
    'jsconfig.json': JSON.stringify({ compilerOptions: { paths: { '@leaf/*': ['./l/*'] } } }),
  });
  assert.deepEqual(details((await beside.run()).deviations, RULE), [msg('Other', 'some-ui')]);
});

test('ordinary library imports are not components: utilities, hooks, types, classes, providers, the framework', async () => {
  const proj = makeProject({
    'src/A.tsx': [
      "import { debounce } from 'lodash';",
      "import clsx from 'clsx';",
      "import { useForm } from 'react-hook-form';",
      "import type { ButtonProps } from 'some-ui';",
      "import { type CardProps, formatDate } from 'some-ui';",
      "import { DateTime } from 'luxon';",
      "import { QueryClient, QueryClientProvider } from '@tanstack/react-query';",
      "import { Suspense, useState } from 'react';",
      "import Link from 'next/link';",
      "import 'some-ui/styles.css';",
      "// import { Button } from 'some-ui';",
      '/* import { Modal } from "some-ui"; */',
      "const Lazy = await import('some-ui/Lazy');",
      'export function A(props: ButtonProps) {',
      '  const [d] = useState<DateTime>(DateTime.now());',
      '  const client = new QueryClient();',
      '  return <QueryClientProvider client={client}><Suspense><Link href="/">{clsx(formatDate(d))}</Link></Suspense></QueryClientProvider>;',
      '}',
    ].join('\n'),
  });
  const r = await proj.run();
  assert.deepEqual(flagged(r), []);
});

test('each file type: .js, .jsx, .ts, .tsx, .svelte, .vue, .astro', async () => {
  const proj = makeProject({
    'src/a/One.jsx': "import { Button } from 'some-ui';\nexport const One = () => <Button />;\n",
    'src/a/two.js': "import { Button } from 'some-ui';\nexport const two = () => (\n  <Button />\n);\n",
    'src/a/three.ts': "import { Button } from 'some-ui';\nexport const list: Array<Button> = [];\nexport const make = () => Button;\n",
    'src/a/Four.tsx': "import { Button } from 'some-ui';\nexport const Four = () => <Button />;\n",
    'src/a/Five.svelte': '<script lang="ts">\n  import { Button } from \'some-ui\';\n</script>\n\n<Button>Go</Button>\n',
    'src/a/Six.vue': [
      '<template>',
      '  <date-picker v-model="d" />',
      '  <button>Plain HTML</button>',
      '</template>',
      '<script setup>',
      "import { DatePicker, Button } from 'some-ui';",
      '</script>',
    ].join('\n'),
    'src/a/Seven.astro': "---\nimport { Button } from 'some-ui';\nconst title = 'x';\n---\n<Button>{title}</Button>\n",
    'src/a/Eight.svelte': '<!-- <Button /> -->\n<script>\n  import { Button } from \'some-ui\';\n</script>\n<p>Nothing rendered</p>\n',
  });
  const r = await proj.run();
  assert.deepEqual(where(r), [
    'src/a/Five.svelte:2',
    'src/a/Four.tsx:1',
    'src/a/One.jsx:1',
    'src/a/Seven.astro:2',
    'src/a/Six.vue:6',
    'src/a/two.js:1',
  ]);
  assert.deepEqual(details(r.deviations, RULE).filter((d) => d.includes('DatePicker')), [msg('DatePicker', 'some-ui')]);
});

test('namespace imports, aliases, and member tags are reported once per binding', async () => {
  const proj = makeProject({
    'src/A.tsx': [
      "import * as Dialog from 'dialog-kit';",
      "import { Button as UiButton } from 'some-ui';",
      "import { motion } from 'framer-motion';",
      'export const A = () => <Dialog.Root><Dialog.Content><UiButton /><motion.div /><motion.span /></Dialog.Content></Dialog.Root>;',
    ].join('\n'),
  });
  const r = await proj.run();
  assert.deepEqual(details(r.deviations, RULE).sort(), [
    msg('Button` as `UiButton', 'some-ui'),
    msg('Dialog', 'dialog-kit'),
    msg('motion', 'framer-motion'),
  ]);
});

test('an exemption covers third-party-component for its files', async () => {
  const proj = makeProject(
    { 'src/demo/Demo.tsx': "import { Button } from 'some-ui';\nexport const D = () => <Button />;\n" },
    { config: { exemptions: [{ files: 'src/demo/**', rules: [RULE], why: 'Vendor demo page, not shipped.' }] } },
  );
  const r = await proj.run();
  assert.deepEqual(flagged(r), []);
});

test('files under validate.ignore and node_modules are not read', async () => {
  const proj = makeProject(
    {
      'src/node_modules/x/A.tsx': "import { Button } from 'some-ui';\nexport const A = () => <Button />;\n",
      'src/generated/B.tsx': "import { Button } from 'some-ui';\nexport const B = () => <Button />;\n",
    },
    { config: { ignore: ['**/node_modules/**', 'src/generated/**'] } },
  );
  const r = await proj.run();
  assert.deepEqual(flagged(r), []);
});

test('registry report: local components without a row are listed, not written to the backlog, and never fail', async () => {
  const registry = [
    '# Components',
    '',
    '<!-- | Hidden | | `src/lib/Hidden.svelte` | -->',
    '',
    '| Component | Figma | Code | Story | Code Connect | Notes |',
    '| --- | --- | --- | --- | --- | --- |',
    '| <Name> | `<Figma node link>` | `src/components/<Name>.<ext>` | | | |',
    '| Card | | `src/lib/Card.svelte` | | | |',
    '| Primary button | | `src/lib/PrimaryButton.tsx` | | | |',
  ].join('\n');
  const proj = makeProject({
    'design-system/guidelines/components.md': registry,
    'src/lib/Card.svelte': '<div class="card"></div>\n',
    'src/lib/PrimaryButton.tsx': 'export const PrimaryButton = () => <button />;\n',
    'src/lib/Hidden.svelte': '<p></p>\n',
    'src/lib/Unlisted.vue': '<template><p /></template>\n',
    'src/lib/Modal/index.tsx': 'export default () => null;\n',
    'src/lib/Card.stories.tsx': 'export default {};\n',
    'src/lib/helpers.ts': 'export const x = 1;\n',
    'src/routes/+page.svelte': '<p></p>\n',
    'src/pages/index.astro': '<p></p>\n',
  });
  const r = await proj.run({ strict: true });
  assert.equal(r.code, 0);
  assert.deepEqual(r.unregistered, [
    { name: 'Hidden', file: 'src/lib/Hidden.svelte' },
    { name: 'Modal', file: 'src/lib/Modal/index.tsx' },
    { name: 'Unlisted', file: 'src/lib/Unlisted.vue' },
  ]);
  assert.match(r.output, /3 local components are not in the component registry \(design-system\/guidelines\/components\.md\)/);
  assert.match(r.output, /src\/lib\/Unlisted\.vue {2}Unlisted/);
  assert.doesNotMatch(proj.backlog(), /Unlisted/);
});

test('registry report without a registry says so', async () => {
  const proj = makeProject({ 'src/lib/Card.svelte': '<div></div>\n' });
  const r = await proj.run();
  assert.deepEqual(r.unregistered, [{ name: 'Card', file: 'src/lib/Card.svelte' }]);
  assert.match(r.output, /There is no registry at design-system\/guidelines\/components\.md yet\./);
});

test('validate.components.allow: a bad entry or a non-object stops validate with exit code 2', async () => {
  for (const components of [{ allow: ['@mui/*/core'] }, { allow: ['*'] }, { allow: [3] }, ['@mui/material']]) {
    const r = await makeProject({}, { config: { components } }).run();
    assert.equal(r.code, 2, JSON.stringify(components));
    assert.match(r.output, /validate\.components/);
  }
});

test('the component rule is not a Stylelint rule', () => {
  const proj = makeProject();
  const config = designSystemConfig({ root: proj.root });
  assert.ok(!(`ds/${RULE}` in config.rules));
  assert.ok('ds/raw-spacing' in config.rules);
});

test('helpers: comments blanked with lines kept, package names, allowlist matching, import clauses', () => {
  const text = "a // x 'y'\n/* b\n c */ d 'e // f'";
  const out = blankComments(text);
  assert.equal(out.length, text.length);
  assert.equal(out.split('\n').length, 3);
  assert.equal(out, `a${' '.repeat(9)}\n${' '.repeat(4)}\n${' '.repeat(6)}d 'e // f'`);

  assert.equal(packageName('@scope/pkg/sub/path'), '@scope/pkg');
  assert.equal(packageName('pkg/sub'), 'pkg');

  assert.ok(allowed('@radix-ui/react-dialog', ['@radix-ui/*']));
  assert.ok(allowed('@radix-ui', ['@radix-ui/*']));
  assert.ok(!allowed('@radix-uix/a', ['@radix-ui/*']));
  assert.ok(allowed('react-aria', ['react-aria']));
  assert.ok(!allowed('react-aria-components', ['react-aria']));

  const [imp] = readImports("import Def, { A, B as C, type D, default as E } from 'pkg';");
  assert.equal(imp.specifier, 'pkg');
  assert.deepEqual(imp.bindings.map((b) => b.local).sort(), ['A', 'C', 'Def', 'E']);
  assert.equal(readImports("import type { X } from 'pkg';").length, 0);
  assert.deepEqual(readImports("import * as NS from 'pkg';")[0].bindings, [{ local: 'NS', imported: '*' }]);
});

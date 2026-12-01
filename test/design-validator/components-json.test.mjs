// `design-validator --components-json`: the component checks as data, for scripts that
// read the validator's findings (design-add-components).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { cli } from '../../scripts/design-validator/validate.mjs';
import { makeProject } from './helpers.mjs';

const FILES = {
  'web/src/Nav.tsx': "import { Menu, Item } from 'menu-lib';\nexport const Nav = () => <Menu><Item /></Menu>;\n",
  'web/src/Page.tsx': "import { Menu } from 'menu-lib';\nimport { Grid } from 'grid-lib';\nexport const Page = () => <Menu><Grid /></Menu>;\n",
  'admin/src/Table.tsx': "import { Grid } from 'grid-lib';\nexport const Table = () => <Grid />;\n",
};
const APPS = { apps: [{ name: 'web', path: 'web/src' }, { name: 'admin', path: 'admin/src' }] };

async function report(proj, args = []) {
  const lines = [];
  const code = await cli(['--components-json', ...args], { cwd: proj.root, log: (l) => lines.push(l) });
  return { code, lines, json: code === 0 ? JSON.parse(lines.join('\n')) : null };
}

test('--components-json prints the unregistered components and the packages, and writes nothing', async () => {
  const proj = makeProject(FILES, { root: APPS, config: { components: { allow: ['zod'] } } });
  proj.write('design-system/guidelines/components.md', '| Component | Code |\n| --- | --- |\n| Nav | `web/src/Nav.tsx` |\n');
  const { code, json } = await report(proj);
  assert.equal(code, 0);
  assert.deepEqual(json, {
    registry: { path: 'design-system/guidelines/components.md', found: true },
    allow: ['zod'],
    unregistered: [{ name: 'Table', file: 'admin/src/Table.tsx' }, { name: 'Page', file: 'web/src/Page.tsx' }],
    packages: [
      { package: 'grid-lib', components: ['Grid'], files: ['admin/src/Table.tsx', 'web/src/Page.tsx'] },
      { package: 'menu-lib', components: ['Item', 'Menu'], files: ['web/src/Nav.tsx', 'web/src/Page.tsx'] },
    ],
  });
  assert.equal(fs.existsSync(proj.backlogPath), false, 'the backlog is not written');
});

test('--components-json takes --app, and says when there is no registry', async () => {
  const proj = makeProject(FILES, { root: APPS });
  const { json } = await report(proj, ['--app', 'admin']);
  assert.deepEqual(json.unregistered, [{ name: 'Table', file: 'admin/src/Table.tsx' }]);
  assert.deepEqual(json.packages.map((p) => p.package), ['grid-lib']);
  assert.equal(json.registry.found, false);
});

test('--components-json for an app that does not exist exits 2', async () => {
  const proj = makeProject({}, { root: APPS });
  const { code } = await report(proj, ['--app', 'nope']);
  assert.equal(code, 2);
});

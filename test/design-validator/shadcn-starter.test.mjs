// End to end: the shadcn starter as setup writes it (its theme, built from Theme.zip and
// styles.json, and every pinned component) through the validator. Every value the
// components use comes from the theme, so no arbitrary value, no theme finding, and no
// Tailwind default but the two bare `shadow` classes. After `npm run refresh-shadcn`, a
// new finding here is a class shadcn added: give it a theme token (THEME_EDITS).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { PKG, starterProject } from './tailwind-helpers.mjs';

const FILES = path.join(PKG, 'starters/shadcn/stacks/react/files/src');

function starterFiles() {
  const files = {};
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) walk(abs);
      else files[`src/${path.relative(FILES, abs).split(path.sep).join('/')}`] = fs.readFileSync(abs, 'utf8');
    }
  };
  walk(FILES);
  return files;
}

test('the shadcn starter\'s components take every value from its theme', async () => {
  const r = await starterProject(starterFiles(), { tailwind: { classes: true } }).run();
  const by = (rule) => r.deviations.filter((d) => d.rule === rule);
  assert.ok(by('dark-variant-on-semantic').length > 0, 'the class checks ran');
  assert.deepEqual(r.scopingErrors, [], 'no style of the starter is in the wrong place');
  assert.deepEqual(by('arbitrary-value').map((d) => `${d.file}: ${d.detail}`), []);
  // Every class exists, but for a slip of shadcn's own (`origin-top-center`) and the class
  // Sonner reads. Any other is a stylesheet the starter doesn't import.
  assert.deepEqual(by('unknown-class').map((d) => d.detail.match(/`([^`]+)`/)[1]).sort(), ['origin-top-center', 'toaster']);
  assert.deepEqual(by('theme-drift').concat(by('primitive-drift'), by('stray-theme-variable')).map((d) => d.detail), []);
  assert.deepEqual(by('primitive-class').map((d) => d.detail.match(/`([^`]+)`/)[1]).sort(), ['group-data-[viewport=false]/navigation-menu:shadow', 'shadow']);
});

// Starters: each starter.json names its Figma file and that file's checksum, and the
// package leaves the Figma files out (setup downloads them from GitHub instead).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { PKG } from '../setup/helpers.mjs';

const STARTERS = path.join(PKG, 'starters');
const starters = fs.readdirSync(STARTERS, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name);
const manifestOf = (name) => JSON.parse(fs.readFileSync(path.join(STARTERS, name, 'starter.json'), 'utf8'));

test('there is at least one starter, and each has a starter.json named after its folder', () => {
  assert.ok(starters.includes('shadcn'));
  for (const name of starters) assert.equal(manifestOf(name).name, name, `starters/${name}/starter.json`);
});

test("each starter's Figma file matches the checksum in its starter.json", () => {
  // When this fails, the .fig was saved again without updating starter.json (or the
  // other way round): put the file's sha256 in starter.json. See docs/releasing.md.
  for (const name of starters) {
    const { figma } = manifestOf(name);
    if (!figma) continue;
    assert.match(figma.file, /^figma\/[^/]+\.fig$/, `starters/${name}: figma.file is in figma/`);
    assert.match(figma.sha256, /^[0-9a-f]{64}$/, `starters/${name}: figma.sha256 is a sha256`);
    const bytes = fs.readFileSync(path.join(STARTERS, name, figma.file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), figma.sha256, `starters/${name}/${figma.file} doesn't match its checksum in starter.json`);
  }
});

test('the package ships starters/ but no Figma file', () => {
  // npm 11 and earlier print a list of packages; npm 12 prints an object keyed by name.
  const [pack] = Object.values(JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: PKG, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32' })));
  const files = pack.files.map((file) => file.path.replaceAll('\\', '/'));
  assert.deepEqual(files.filter((file) => file.endsWith('.fig') || /^starters\/[^/]+\/figma\//.test(file)), []);
  for (const name of starters) assert.ok(files.includes(`starters/${name}/starter.json`), `starters/${name}/starter.json is in the package`);
});

test("setup can read every starter, and each one's settings make a config the loader takes", async () => {
  const { listStarters, applyStarterConfig } = await import('../../src/setup/starters.mjs');
  const { initialConfig } = await import('../../src/config/defaults.mjs');
  const { resolveConfig } = await import('../../src/config/load.mjs');
  const listed = listStarters();
  assert.deepEqual(listed.map((s) => s.name), [...starters].sort());
  for (const starter of listed) {
    for (const mode of ['production', 'prototype']) {
      const raw = initialConfig({ mode, apps: mode === 'prototype' ? [] : undefined });
      assert.deepEqual(applyStarterConfig(raw, starter), [], `starters/${starter.name}: a new config keeps none of its own values over the starter's`);
      assert.equal(resolveConfig(raw, PKG).starter.name, starter.name);
    }
  }
});

test("shadcn's own README and guidelines fill the stubs that setup's versions leave open, and keep their front matter", () => {
  const seeds = path.join(STARTERS, 'shadcn', 'seeds', 'design-system');
  const templates = path.join(PKG, 'templates', 'design-system');
  const readme = fs.readFileSync(path.join(seeds, 'README.md'), 'utf8');
  assert.doesNotMatch(readme, /<!-- Summarize the system here/);
  // The stubs about the codebase stay: they are filled in for the stack, not by the starter.
  for (const stub of ['<!-- How this stack scopes', '<!-- Which validator implements', '<!-- When to regenerate tokens']) assert.ok(readme.includes(stub), stub);
  for (const name of ['color', 'typography', 'shape', 'layout']) {
    const text = fs.readFileSync(path.join(seeds, 'guidelines', `${name}.md`), 'utf8');
    const frontMatter = (t) => t.match(/^---\n[\s\S]*?\n---\n/)[0];
    assert.equal(frontMatter(text), frontMatter(fs.readFileSync(path.join(templates, 'guidelines', `${name}.md`), 'utf8')), `${name}.md keeps the template's front matter`);
    assert.doesNotMatch(text, /- \*\*Do\*\* …|<prefix>|<collection>/, `${name}.md has no stub left`);
  }
});

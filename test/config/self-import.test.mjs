// Scripts import the config loader as `uxagent/config` (and the asking helper as
// `uxagent/ask`), never by relative path, so the
// same file runs from scripts/<name>/ in the package and from a customized copy in
// a project (.uxagent/customizations/scripts/<name>/). Node resolves a package's own name through `exports`; these tests hold it to
// that, from both places.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(full) : full.endsWith('.mjs') ? [full] : [];
});

test('uxagent/config is the loader, resolved from inside the package', async () => {
  const byName = await import('uxagent/config');
  const byPath = await import('../../src/config/load.mjs');
  assert.equal(byName.loadConfig, byPath.loadConfig);
  assert.equal(byName.ConfigError, byPath.ConfigError);
  for (const name of ['ConfigError', 'findRoot', 'loadConfig', 'resolveConfig']) assert.ok(name in byName, name);
});

test('a script imports only its own folder, node built-ins, uxagent/config, uxagent/ask, uxagent/registry, and the packages it declares', () => {
  const scripts = path.join(PKG, 'scripts');
  const manifest = JSON.parse(fs.readFileSync(path.join(PKG, 'agents/manifest.json'), 'utf8'));
  const problems = [];
  for (const file of walk(scripts)) {
    const name = path.relative(scripts, file).split(path.sep)[0];
    const folder = path.join(scripts, name);
    const declared = Object.keys(manifest.skills.find((skill) => skill.name === name)?.requires ?? {});
    // Comment lines are dropped: some show an import as an example.
    const text = fs.readFileSync(file, 'utf8').split('\n').filter((line) => !/^\s*(\/\/|\*)/.test(line)).join('\n');
    for (const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|^\s*import\s+)(['"])([^'"\n]+)\1/gm)) {
      const spec = m[2];
      const rel = path.relative(PKG, file);
      if (spec.startsWith('.')) {
        const target = path.resolve(path.dirname(file), spec);
        if (!target.startsWith(folder + path.sep)) problems.push(`${rel} imports ${spec}, outside its folder`);
      } else if (spec === 'uxagent' || spec.startsWith('uxagent/')) {
        if (!['uxagent/config', 'uxagent/ask', 'uxagent/registry'].includes(spec)) problems.push(`${rel} imports ${spec}; only uxagent/config, uxagent/ask, and uxagent/registry are allowed`);
      } else if (!spec.startsWith('node:')) {
        // A package: the project owns it, so the skill must declare it under `requires`.
        const pkg = spec.split('/').slice(0, spec.startsWith('@') ? 2 : 1).join('/');
        if (!declared.includes(pkg)) problems.push(`${rel} imports ${pkg}, which \`${name}\` does not list under \`requires\` in agents/manifest.json`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test('uxagent/config resolves from a script copied into a project', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-self-import-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  };
  // The package as installed: real files, not a link back to this checkout.
  const installed = path.join(root, 'node_modules/uxagent');
  fs.mkdirSync(installed, { recursive: true });
  fs.copyFileSync(path.join(PKG, 'package.json'), path.join(installed, 'package.json'));
  fs.cpSync(path.join(PKG, 'src/config'), path.join(installed, 'src/config'), { recursive: true });
  // A real script file, copied to where a project's customized scripts live. The validator's settings
  // module needs only the loader and its own folder.
  const copy = '.uxagent/customizations/scripts/design-validator';
  fs.mkdirSync(path.join(root, copy), { recursive: true });
  fs.copyFileSync(path.join(PKG, 'scripts/design-validator/settings.mjs'), path.join(root, copy, 'settings.mjs'));
  fs.cpSync(path.join(PKG, 'scripts/design-validator/lib'), path.join(root, copy, 'lib'), { recursive: true });

  write('package.json', JSON.stringify({ name: 'a-project', private: true, type: 'module' }));
  write('.uxagent/config.json', JSON.stringify({ version: 2, tokens: { namespace: 'acme' } }));
  write('design-system/token-usage.json', JSON.stringify({ groups: [] }));
  write('probe.mjs', [
    `import { loadSettings } from './${copy}/settings.mjs';`,
    "import { findRoot } from 'uxagent/config';",
    'const settings = loadSettings(findRoot());',
    "console.log(JSON.stringify({ root: settings.root, prefix: settings.prefix, loader: import.meta.resolve('uxagent/config') }));",
  ].join('\n'));

  const run = spawnSync(process.execPath, ['probe.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  const out = JSON.parse(run.stdout);
  assert.equal(fs.realpathSync(out.root), fs.realpathSync(root));
  assert.equal(out.prefix, '--acme-');
  assert.equal(fs.realpathSync(fileURLToPath(out.loader)), fs.realpathSync(path.join(installed, 'src/config/load.mjs')));
});

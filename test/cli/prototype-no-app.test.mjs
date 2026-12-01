// In a prototype workspace with no prototype yet, a command that needs an app says how to
// create one. In a Production project it points at the config instead.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const BIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../bin/uxagent.mjs');

function project(mode) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-no-app-'));
  fs.mkdirSync(path.join(root, '.uxagent'));
  fs.writeFileSync(path.join(root, '.uxagent/config.json'), JSON.stringify({ version: 2, mode, apps: [] }));
  return root;
}

const run = (root, command) => {
  const r = spawnSync(process.execPath, [BIN, command], { cwd: root, encoding: 'utf8' });
  return { code: r.status, text: `${r.stdout}${r.stderr}` };
};

for (const [command, code] of [['editor-setup', 0], ['design-catalog', 0], ['figma-connect', 2]]) {
  test(`${command} with no app: Prototype mode points at stack-setup, Production at the config`, () => {
    const prototype = run(project('prototype'), command);
    assert.equal(prototype.code, code, prototype.text);
    assert.match(prototype.text, /no prototype yet/);
    assert.match(prototype.text, /npx uxagent stack-setup/);

    const production = run(project('production'), command);
    assert.equal(production.code, code, production.text);
    assert.match(production.text, /`apps` in \.uxagent\/config\.json/);
    assert.doesNotMatch(production.text, /stack-setup/);
  });
}

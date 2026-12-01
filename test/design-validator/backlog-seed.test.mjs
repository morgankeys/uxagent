// The backlog setup seeds is the one the validator writes for no deviations, byte for
// byte. If they differed, the validator's first run in a new project would change the file.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { renderBacklog } from '../../scripts/design-validator/backlog.mjs';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('the seeded backlog is what the validator writes when there are no deviations', () => {
  assert.equal(fs.readFileSync(path.join(PKG, 'templates/design-system/deviations-backlog.md'), 'utf8'), renderBacklog([]));
});

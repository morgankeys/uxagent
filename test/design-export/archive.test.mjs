import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { tarGz, zipStore } from '../../scripts/design-export/platforms/archive.mjs';
import { run, tempProject, untar } from './helpers.mjs';

const ARCHIVE = new URL('../../scripts/design-export/platforms/archive.mjs', import.meta.url).href;

test('a zip made at a fixed time has the same bytes in every time zone', (t) => {
  // The time is read in the child, where TZ is set before Node starts.
  const code = `import { zipStore } from ${JSON.stringify(ARCHIVE)}; process.stdout.write(zipStore({ "a.txt": "hello" }, new Date(1796169000000)).toString("hex"));`;
  const zipIn = (TZ) => {
    const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8', env: { ...process.env, TZ } });
    assert.equal(r.status, 0, r.stderr);
    return Buffer.from(r.stdout, 'hex');
  };
  const utc = zipIn('UTC');
  assert.ok(utc.equals(zipIn('Asia/Tokyo')), 'Tokyo differs from UTC');
  assert.ok(utc.equals(zipIn('America/Los_Angeles')), 'Los Angeles differs from UTC');
  // 2026-12-01 23:50:00 UTC, in the DOS form a zip keeps: the time, then the date.
  assert.equal(utc.readUInt16LE(10), (23 << 11) | (50 << 5));
  assert.equal(utc.readUInt16LE(12), ((2026 - 1980) << 9) | (12 << 5) | 1);

  // The same through the command, with the export time fixed by SOURCE_DATE_EPOCH.
  const zip = 'design-system/export/platforms/replit/design-system-design-system-skill.zip';
  const exported = (TZ) => {
    const root = tempProject(t);
    assert.equal(run(root, ['replit'], { env: { TZ } }).code, 0);
    return fs.readFileSync(path.join(root, zip));
  };
  assert.ok(exported('UTC').equals(exported('Asia/Tokyo')));
});

test('a tarball keeps every entry\'s whole path, however long', () => {
  const long = `package/guidelines/${'a-folder-inside-a-folder/'.repeat(4)}card.md`;
  assert.ok(long.length > 100);
  const files = { 'package/package.json': '{}\n', [long]: '# Card\n', 'package/src/index.ts': 'export {};\n' };
  assert.deepEqual(untar(tarGz(files)), files);
  // A path no tar header can hold is refused, not cut short.
  assert.throws(() => tarGz({ [`${'x'.repeat(120)}/${'y'.repeat(120)}.md`]: '' }), /too long for a tarball/);
});

test('a zip lists every file it was given', () => {
  const zip = zipStore({ 'a.txt': 'hello', 'dir/b.txt': 'there' }, new Date(1796169000000));
  assert.equal(zip.subarray(0, 2).toString(), 'PK');
  assert.equal(zip.readUInt16LE(zip.length - 22 + 10), 2);
  assert.ok(zip.includes(Buffer.from('dir/b.txt')));
});

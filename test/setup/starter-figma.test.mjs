// The shadcn starter's Figma file and tokens on the run that applies it: setup downloads
// the .fig from GitHub at the installed version's tag, checks it against starter.json's
// checksum, and never writes over a file; it builds the theme from the seeded tokens.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { loadConfig } from '../../src/config/load.mjs';
import { downloadFigma, figmaUrl, listStarters } from '../../src/setup/starters.mjs';
import { PKG, exists, linkPackages, read, setup, tempRepo, write } from './helpers.mjs';

const VERSION = JSON.parse(fs.readFileSync(path.join(PKG, 'package.json'), 'utf8')).version;
const shadcn = listStarters().find((s) => s.name === 'shadcn');
const FIG = fs.readFileSync(path.join(shadcn.dir, shadcn.figma.file));
// Named from starter.json, so the tests follow a rename of the file.
const NAME = path.basename(shadcn.figma.file);
const DEST = `design-system/figma/${NAME}`;
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A fetch that serves `body` and records what was asked for.
function server(body, status = 200) {
  const asked = [];
  const fetch = async (url) => {
    asked.push(url);
    return { ok: status === 200, status, arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) };
  };
  return { fetch, asked };
}

const apply = (root, fetch) => setup(root, ['--mode', 'production', '--starter', 'shadcn', '--starter-stack', 'none'], { fetch });

test('the Figma file is downloaded from GitHub at the installed version\'s tag, and written when its checksum matches', async () => {
  const root = tempRepo();
  const { fetch, asked } = server(FIG);
  const { code, out } = await apply(root, fetch);
  assert.equal(code, 0, out);
  assert.deepEqual(asked, [`https://raw.githubusercontent.com/morgankeys/uxagent/v${VERSION}/starters/shadcn/figma/${encodeURIComponent(NAME)}`]);
  assert.equal(figmaUrl(shadcn), asked[0]);
  assert.deepEqual(fs.readFileSync(path.join(root, DEST)), FIG);
  assert.match(out, new RegExp(`Downloaded the shadcn/ui starter's Figma file to ${esc(DEST)}\\.`));
  // A later run never downloads it again.
  const again = server(FIG);
  await setup(root, [], { fetch: again.fetch });
  assert.deepEqual(again.asked, []);
});

test('a download that does not match the checksum writes nothing, and setup carries on with the link to get it by hand', async () => {
  const root = tempRepo();
  const { code, out } = await apply(root, server(Buffer.from('not the file')).fetch);
  assert.equal(code, 0, out);
  assert.ok(!exists(root, DEST));
  assert.match(out, /Could not download the shadcn\/ui starter's Figma file \(what arrived does not match its checksum, so nothing was written\)\. Setup carried on without it\./);
  assert.match(out, /Get it by hand: https:\/\/raw\.githubusercontent\.com\/morgankeys\/uxagent\/v/);
});

test('offline, or a version with no tag yet, setup carries on and says how to get the file', async () => {
  const offline = tempRepo();
  const a = await apply(offline);
  assert.equal(a.code, 0, a.out);
  assert.match(a.out, /Could not download the shadcn\/ui starter's Figma file \(ENOTFOUND\)/);
  const untagged = tempRepo();
  const b = await apply(untagged, server(Buffer.alloc(0), 404).fetch);
  assert.match(b.out, /\(the server answered 404\)/);
  assert.match(b.out, new RegExp(`Save it as ${esc(DEST)}, then follow design-system/starter\\.md\\.`));
});

test('a Figma file already in the project is never written over, nor fetched', async () => {
  const root = tempRepo();
  await apply(root);
  write(root, DEST, 'mine');
  const { fetch, asked } = server(FIG);
  const lines = await downloadFigma(loadConfig({ cwd: root }), shadcn, { fetch });
  assert.deepEqual(asked, []);
  assert.equal(read(root, DEST), 'mine');
  assert.deepEqual(lines, [`Left ${DEST} as it is: a file is already there.`]);
});

test('the starter\'s tokens are seeded and built into the theme on the same run, also with no stack', async () => {
  const root = tempRepo();
  const { out } = await apply(root);
  assert.deepEqual(fs.readFileSync(path.join(root, 'design-system/tokens/Theme.zip')), fs.readFileSync(path.join(shadcn.dir, 'seeds/design-system/tokens/Theme.zip')));
  // With no stack there is no Tailwind engine, so the build writes the namespaced tokens.
  assert.match(out, /Built design-system\/tokens\/tokens\.css from the shadcn\/ui starter's tokens/);
  assert.match(read(root, 'design-system/tokens/tokens.css'), /--shadcnui-color-primary:/);
});

test('if the theme cannot be built, setup says so and how to build it', async () => {
  const root = tempRepo();
  const failing = async (argv, io) => { io.err('design-tokens: something went wrong'); return 1; };
  linkPackages(root, ['uxagent']);
  const { cli } = await import('../../src/setup/index.mjs');
  const out = [];
  const code = await cli(['--mode', 'production', '--starter', 'shadcn', '--starter-stack', 'default', '--packages', 'skip', '--git', 'skip'], {
    cwd: root, log: (l = '') => out.push(l), error: (l = '') => out.push(l), designTokens: failing, fetch: async () => { throw new Error('offline'); },
    spawn: () => ({ status: 1 }),
  });
  const text = out.join('\n');
  assert.equal(code, 0, text);
  assert.match(text, /Could not build design-system\/tokens\/theme\.css from the shadcn\/ui starter's tokens\. Run `npx uxagent design-tokens` and read what it prints\./);
  assert.match(text, /design-tokens: something went wrong/);
});

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const BIN = fileURLToPath(new URL('../../bin/uxagent.mjs', import.meta.url));

export function tempProject(t, { designSystem = 'design-system' } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-export-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  write(root, '.uxagent/config.json', JSON.stringify({ version: 2, paths: { designSystem } }, null, 2));
  write(root, `${designSystem}/guidelines/overview.md`, '# Overview\n\n## Summary\n\nA calm product UI for reading long articles.\n\n## Principles\n\n1. **Quiet** — chrome recedes so the text leads.\n');
  write(root, `${designSystem}/guidelines/components.md`, '# Components\n\n## Inventory\n\n| Component | Figma | Code |\n| --- | --- | --- |\n| Button | | src/Button.vue |\n');
  write(root, `${designSystem}/tokens/unpacked/Color/modes.tokens.json`, JSON.stringify({
    color: { primary: { $type: 'color', $value: { hex: '#112233', alpha: 1, components: { red: 0.07, green: 0.13, blue: 0.2 } } } },
  }));
  write(root, 'src/Button.vue', '<button class="btn" data-kind="primary">Go</button>\n');
  return root;
}

export function write(root, rel, content) {
  const file = path.join(root, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

// Runs `uxagent design-export <args>` from `cwd`. `env` adds to or replaces the environment.
export function run(cwd, args, { env = {} } = {}) {
  // A fixed export time, so that two runs can be compared byte for byte.
  const r = spawnSync(process.execPath, [BIN, 'design-export', ...args], { cwd, encoding: 'utf8', env: { ...process.env, SOURCE_DATE_EPOCH: '1796169000', ...env } });
  return { code: r.status, out: r.stdout, err: r.stderr };
}

// A PATH with a stand-in for `npx` first, so the lint step runs without the network. The
// stand-in records its arguments in `log`, prints `stdout`, and exits with `status`.
export function fakeNpx(t, { stdout = '', stderr = '', status = 0 } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-npx-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const log = path.join(dir, 'calls.log');
  const script = `#!/bin/sh\necho "$@" >> "${log}"\ncat <<'__OUT__'\n${stdout}\n__OUT__\ncat >&2 <<'__ERR__'\n${stderr}\n__ERR__\nexit ${status}\n`;
  fs.writeFileSync(path.join(dir, 'npx'), script, { mode: 0o755 });
  return {
    env: { PATH: `${dir}${path.delimiter}${process.env.PATH}` },
    calls: () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf8').trim().split('\n') : []),
  };
}

// A PATH with no `npx` on it, which is what offline and minimal machines look like to the
// lint step. Node itself is started by absolute path, so the command still runs.
export function noNpx(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-nopath-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return { PATH: dir };
}

export const lintReport = (findings = [], summary = { errors: 0, warnings: 0, infos: 0 }) => JSON.stringify({ findings, summary });

// The entries of a .tgz, as { name: text }. Names include the ustar prefix field, as tar
// and npm read them.
export function untar(tgz) {
  const tar = zlib.gunzipSync(tgz);
  const field = (from, to) => tar.subarray(from, to).toString().replace(/\0.*$/s, '');
  const entries = {};
  for (let at = 0; at + 512 <= tar.length && tar[at] !== 0;) {
    const prefix = field(at + 345, at + 500);
    const size = parseInt(field(at + 124, at + 136), 8);
    entries[`${prefix ? `${prefix}/` : ''}${field(at, at + 100)}`] = tar.subarray(at + 512, at + 512 + size).toString();
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return entries;
}

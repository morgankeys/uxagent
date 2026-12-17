// Builds a throwaway project (.uxagent/config.json, design-system/, src/) in a temp folder and
// runs `validate` on it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validate } from '../../scripts/design-validator/validate.mjs';

const BIN = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../bin/uxagent.mjs');

export const USAGE_MAP = {
  propertySets: {
    fill: ['background', 'background-color'],
    'text-color': ['color'],
    spacing: ['margin*', 'padding*', 'gap'],
  },
  figmaScopes: { GAP: ['@spacing'], TEXT_FILL: ['@text-color'], FRAME_FILL: ['@fill'] },
  groups: [
    { id: 'primitive', match: 'ref-*', direct: false },
    { id: 'state-layer', match: 'color-state-*', properties: ['@fill'], selectors: [':hover'] },
    { id: 'on-color', match: 'color-on-{role}', properties: ['@text-color'], pairs: [{ properties: ['@fill'], tokens: ['color-{role}'] }] },
    { id: 'color', match: 'color-*', properties: ['@fill', '@text-color'] },
    { id: 'spacing', match: 'spacing-*', properties: ['@spacing'] },
    { id: 'radius', match: 'shape-*', properties: ['border-radius', 'border-*-radius'] },
    { id: 'type', match: 'type-*', properties: ['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing'] },
    { id: 'unused', match: 'elevation-*' },
  ],
};

export const MANIFEST = {
  '--ds-color-primary': { type: 'color', scopes: ['FRAME_FILL'] },
  '--ds-color-on-primary': { type: 'color', scopes: ['TEXT_FILL'] },
  '--ds-color-surface': { type: 'color', scopes: ['FRAME_FILL'] },
  '--ds-color-state-hover': { type: 'color', scopes: ['FRAME_FILL'] },
  '--ds-spacing-md': { type: 'number', scopes: ['GAP'] },
  '--ds-shape-sm': { type: 'number', scopes: ['ALL_SCOPES'] },
  '--ds-type-body-family': { type: 'string' },
  '--ds-type-body-size': { type: 'number' },
  '--ds-type-body-weight': { type: 'number' },
  '--ds-type-body-line': { type: 'number' },
  '--ds-type-body-tracking': { type: 'number' },
  '--ds-ref-blue-500': { type: 'color' },
  '--ds-misc-thing': { type: 'number' },
};

// The `validate` key of .uxagent/config.json.
export const CONFIG = {
  include: ['src/**/*.{css,svelte,vue,astro}'],
  tokenFiles: ['src/styles/tokens/**/*.css'],
  globalStylesheets: ['src/styles/global.css'],
  manifest: 'src/styles/tokens/manifest.json',
  allowedVariables: ['--tw-*'],
};

// files: { 'src/x.svelte': '...' } relative to the project root. Options override the
// `validate` config, usage map, or manifest; `root` sets other top-level config keys
// (`apps`, `tokens`).
export function makeProject(files = {}, { config = {}, usageMap = USAGE_MAP, manifest = MANIFEST, root: top = {} } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-validate-'));
  const write = (rel, text) => {
    const p = path.join(root, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, text);
  };
  write('design-system/token-usage.json', JSON.stringify(usageMap, null, 2));
  write('.uxagent/config.json', JSON.stringify({ version: 2, ...top, validate: { ...CONFIG, ...config } }, null, 2));
  if (manifest) write('src/styles/tokens/manifest.json', JSON.stringify(manifest, null, 2));
  write('src/styles/tokens/tokens.css', ':root { --ds-color-primary: #6750a4; padding: 3px; }\n');
  for (const [rel, text] of Object.entries(files)) write(rel, text);
  return {
    root,
    write,
    backlogPath: path.join(root, 'design-system/deviations-backlog.md'),
    backlog: () => fs.readFileSync(path.join(root, 'design-system/deviations-backlog.md'), 'utf8'),
    read: (rel) => fs.readFileSync(path.join(root, rel), 'utf8'),
    // Runs `npx uxagent design-tokens` in the project; throws when it fails.
    tokens: (args = []) => {
      const r = spawnSync(process.execPath, [BIN, 'design-tokens', ...args], { cwd: root, encoding: 'utf8' });
      if (r.status !== 0) throw new Error(`design-tokens exited ${r.status}:\n${r.stdout}\n${r.stderr}`);
      return r;
    },
    run: (opts = {}) => {
      const lines = [];
      return validate({ root, log: (l) => lines.push(l), ...opts }).then((r) => ({ ...r, output: lines.join('\n') }));
    },
  };
}

// Compact "rule@line" list, sorted, for assertions.
export const summary = (findings) => findings.map((f) => `${f.rule}@${f.line}`).sort();
export const details = (findings, rule) => findings.filter((f) => f.rule === rule).map((f) => f.detail);

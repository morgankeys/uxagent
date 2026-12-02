// Builds throwaway projects with Figma-style variable exports for the design-tokens tests.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { crc32, deflateRawSync } from 'node:zlib';
import { cli } from '../../scripts/design-tokens/index.mjs';

// A minimal zip writer. files: { name: string | Buffer }. method: 0 (stored) or 8
// (deflated); any other number is written as-is to test rejection.
export function makeZip(files, { method = 8 } = {}) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.from(content);
    const body = method === 8 ? deflateRawSync(data) : data;
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x800, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    nameBuf.copy(local, 30);
    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x800, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);
    locals.push(local, body);
    centrals.push(central);
    offset += local.length + body.length;
  }
  const dir = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(centrals.length, 8);
  end.writeUInt16LE(centrals.length, 10);
  end.writeUInt32LE(dir.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, end]);
}

// A Figma colour value. rgb are 0–1 floats.
export const color = (r, g, b, alpha = 1, hex) => ({
  colorSpace: 'srgb',
  components: { red: r, green: g, blue: b },
  alpha,
  hex: hex ?? `#${[r, g, b].map((f) => Math.round(f * 255).toString(16).padStart(2, '0')).join('').toUpperCase()}`,
});

// A Figma colour value with `components` as an array, the shape real exports use.
export const colorArr = (r, g, b, alpha = 1) => ({ ...color(r, g, b, alpha), components: [r, g, b] });

// A token as Figma exports it. Options add the extensions real exports carry:
//   web        `com.figma.codeSyntax.WEB`, e.g. 'var(--acme-spacing-sm)'
//   aliasData  [collection, 'Group/Name'] → `com.figma.aliasData` (the $value stays resolved)
//   hidden     `com.figma.hiddenFromPublishing`
//   figmaType  `com.figma.type`; noType drops `$type`
export const token = ($type, $value, { scopes, description, web, aliasData, hidden, figmaType, noType } = {}) => ({
  ...(noType ? {} : { $type }),
  $value,
  ...(description ? { $description: description } : {}),
  $extensions: {
    'com.figma.variableId': 'VariableID:1:1',
    ...(scopes ? { 'com.figma.scopes': scopes } : {}),
    ...(figmaType ? { 'com.figma.type': figmaType } : {}),
    ...(hidden ? { 'com.figma.hiddenFromPublishing': true } : {}),
    ...(web ? { 'com.figma.codeSyntax': { WEB: web } } : {}),
    ...(aliasData
      ? {
          'com.figma.aliasData': {
            targetVariableId: 'VariableID:0123abcd/-1:-1',
            targetVariableName: aliasData[1],
            targetVariableSetId: 'VariableCollectionId:4567ef/-1:-1',
            targetVariableSetName: aliasData[0],
          },
        }
      : {}),
  },
});

// A mode file that declares its mode name, as real exports do.
export const modeFile = (modeName, groups) => JSON.stringify({ ...groups, $extensions: { 'com.figma.modeName': modeName } });

// Two collections that both export `Baseline.tokens.json`, translucent state layers,
// aliases (within and across collections), a second mode, numbers, and a string.
export function sampleExports() {
  const palette = {
    Ref: {
      Palette: {
        'Primary 40': token('color', color(0.404, 0.314, 0.643)),
        'Primary 100': token('color', color(1, 1, 1)),
      },
    },
  };
  const scheme = (dark) => ({
    Color: {
      Primary: token('color', dark ? color(0.816, 0.737, 1) : '{Ref.Palette.Primary 40}', { scopes: ['FRAME_FILL', 'SHAPE_FILL'], description: 'Main actions.' }),
      'On Primary': token('color', '{Ref.Palette.Primary 100}', { scopes: ['TEXT_FILL'], description: 'Text and icons on primary.' }),
      Surface: token('color', color(dark ? 0.08 : 0.996, dark ? 0.07 : 0.969, dark ? 0.09 : 1)),
      'State Layers': {
        'Primary Hover': token('color', color(0.404, 0.314, 0.643, 0.08), { scopes: ['FRAME_FILL'] }),
        'On Surface Pressed': token('color', color(0.11, 0.106, 0.122, dark ? 0.16 : 0.12)),
      },
      Scrim: token('color', color(0, 0, 0, 0.32)),
    },
  });
  const sizes = {
    Spacing: { Md: token('number', 16, { scopes: ['GAP'] }), None: token('number', 0, { scopes: ['GAP'] }) },
    Shape: { Corner: { Small: token('number', 8, { scopes: ['CORNER_RADIUS'] }) } },
    Type: {
      Body: {
        Family: token('string', 'Roboto Flex', { scopes: ['FONT_FAMILY'] }),
        Size: token('number', 14, { scopes: ['FONT_SIZE'] }),
        Weight: token('number', 400, { scopes: ['FONT_WEIGHT'] }),
        'Line Height': token('number', 20, { scopes: ['LINE_HEIGHT'] }),
        Ratio: token('number', 1.5, { scopes: ['LINE_HEIGHT'] }),
      },
    },
    Flag: token('boolean', true),
  };
  return {
    'Palette.zip': { 'Baseline.tokens.json': JSON.stringify(palette) },
    'Scheme.zip': { 'Light.tokens.json': JSON.stringify(scheme(false)), 'Dark.tokens.json': JSON.stringify(scheme(true)) },
    'Sizes.zip': { 'Baseline.tokens.json': JSON.stringify(sizes) },
  };
}

// A temp project. zips: { 'Name.zip': { file: text } }. Returns helpers.
export function makeProject(zips = sampleExports(), { namespace = 'ds', usageMap, method } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ds-tokens-'));
  const write = (rel, content) => {
    const p = path.join(root, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  };
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
  const exists = (rel) => fs.existsSync(path.join(root, rel));
  for (const [name, files] of Object.entries(zips)) write(`design-system/tokens/${name}`, makeZip(files, { method }));
  if (usageMap !== null) write('design-system/token-usage.json', JSON.stringify(usageMap ?? { namespace, groups: [] }, null, 2));

  const run = async (argv = [], extra = {}) => {
    const out = [];
    const err = [];
    const code = await cli(argv, { cwd: root, out: (s) => out.push(s), err: (s) => err.push(s), ...extra });
    return { code, out: out.join('\n'), err: err.join('\n') };
  };
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const initGit = () => {
    git('init', '-q', '-b', 'main');
    git('config', 'user.email', 'test@example.com');
    git('config', 'user.name', 'Test');
    git('config', 'commit.gpgsign', 'false');
  };
  const commit = (msg = 'snapshot') => {
    git('add', '-A');
    git('commit', '-q', '-m', msg);
  };
  return { root, write, read, exists, run, git, initGit, commit };
}

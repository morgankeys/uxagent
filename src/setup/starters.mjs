// Starter design systems: `starters/<name>/` in the package, each described by its
// `starter.json`. Setup reads the list from there, so a new starter is a new folder and no
// change to setup.
//
// A starter is a one-time scaffold. Setup applies it on the run that chooses it: it fills
// in the config settings the starter needs and seeds the starter's files. From then on
// every file is the project's, `starter` in the config records what was applied, and
// setup refuses to apply a starter again.
//
// starter.json:
//   name      the folder's name, and what `--starter` takes
//   title     how a person calls it ("shadcn/ui")
//   summary   one line for the question
//   config    settings it fills in under the config's own keys (`tokens`, `validate`, …)
//   seeds     a folder of files that mirrors project paths, written with the default
//             layout (`seeds/design-system/starter.md`); seeded like setup's own seeds,
//             and in place of setup's own seed at the same path
//   figma     its Figma file and that file's sha256 (setup downloads it: UXA-23)
import fs from 'node:fs';
import path from 'node:path';
import { projectPath } from '../config/load.mjs';
import { PKG_ROOT, VERSION, listFiles } from './reference.mjs';

export const STARTERS_DIR = path.join(PKG_ROOT, 'starters');
export const NO_STARTER = 'none';

export class StarterError extends Error {}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// Every starter in `dir`, sorted by name. A starter.json that is not as described above is
// an error in the package, so it throws rather than leaving the starter out quietly.
export function listStarters(dir = STARTERS_DIR) {
  if (!fs.existsSync(dir)) return [];
  const starters = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const folder = path.join(dir, entry.name);
    const file = path.join(folder, 'starter.json');
    if (!fs.existsSync(file)) continue;
    let manifest;
    try {
      manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      throw new StarterError(`starters/${entry.name}/starter.json is not valid JSON: ${err.message}`);
    }
    const problem = checkManifest(manifest, entry.name, folder);
    if (problem) throw new StarterError(`starters/${entry.name}/starter.json: ${problem}`);
    starters.push({ ...manifest, config: manifest.config ?? {}, dir: folder });
  }
  return starters.sort((a, b) => a.name.localeCompare(b.name));
}

function checkManifest(manifest, folderName, folder) {
  if (!isObject(manifest)) return 'must hold a JSON object.';
  if (manifest.name !== folderName) return `\`name\` must be \`${folderName}\`, the starter's folder.`;
  if (!/^[a-z][a-z0-9-]*$/.test(manifest.name) || manifest.name === NO_STARTER) return `\`name\` must be lowercase letters, digits, and dashes, and not \`${NO_STARTER}\`.`;
  for (const key of ['title', 'summary']) {
    if (typeof manifest[key] !== 'string' || !manifest[key].trim()) return `\`${key}\` must be text.`;
  }
  if (manifest.config !== undefined && !isObject(manifest.config)) return '`config` must be an object.';
  if (manifest.config?.starter !== undefined) return '`config` must not set `starter`: setup records that itself.';
  if (manifest.seeds !== undefined) {
    if (typeof manifest.seeds !== 'string') return '`seeds` must be a folder in the starter, for example "seeds/".';
    const seeds = path.resolve(folder, manifest.seeds);
    if (!seeds.startsWith(`${folder}${path.sep}`) || !fs.existsSync(seeds) || !fs.statSync(seeds).isDirectory()) return `\`seeds\` names \`${manifest.seeds}\`, which is not a folder in the starter.`;
  }
  return null;
}

// The starter `--starter` names, or null for `none`. Throws a StarterError naming the
// starters there are.
export function findStarter(name, starters) {
  if (name === NO_STARTER) return null;
  const starter = starters.find((s) => s.name === name);
  if (!starter) throw new StarterError(`\`--starter\` takes ${[...starters.map((s) => `\`${s.name}\``), `\`${NO_STARTER}\``].join(', ')}, not \`${name}\`.`);
  return starter;
}

// The choices of the starter question.
export const starterChoices = (starters) => [
  ...starters.map((s) => ({ value: s.name, label: `${s.title}: ${s.summary}` })),
  { value: NO_STARTER, label: 'No starter. Use your own design system, or start one later.' },
];

// The starter's files, as project path -> absolute source.
export function starterSeeds(starter, paths) {
  const seeds = new Map();
  if (!starter?.seeds) return seeds;
  const from = path.resolve(starter.dir, starter.seeds);
  for (const rel of listFiles(from)) seeds.set(projectPath(paths, rel), path.join(from, rel));
  return seeds;
}

// Why a starter can't be applied to this project any more, or null when it can. A starter
// is for a project with no design system: once one is recorded, or tokens are here, it
// would only write over the project's own choices.
export function starterRefusal(config) {
  const why = 'A starter is only applied to a project that has none, and only once.';
  if (config.raw.starter) return `This project already has a design system: it was started from the \`${config.raw.starter.name}\` starter. ${why}`;
  const tokens = config.abs(config.paths.tokens);
  const exported = fs.existsSync(tokens) && fs.readdirSync(tokens).some((name) => name.toLowerCase().endsWith('.zip'));
  if (exported || fs.existsSync(config.abs(config.tokens.css))) return `This project already has a design system: it has tokens in ${config.paths.tokens}/. ${why}`;
  return null;
}

// A value the project has not set: what a new config holds until somebody decides.
const unset = (value) => value === undefined || value === null || (Array.isArray(value) && !value.length);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Fills the starter's settings into a raw config and records the starter. The project's
// own settings win: a value it has set is kept, and listed in what this returns, as
// `{ key, kept, starter }`. A list the project has started is added to, not replaced.
// `raw` is changed in place.
export function applyStarterConfig(raw, starter) {
  const kept = [];
  const fill = (target, wanted, where) => {
    for (const [key, value] of Object.entries(wanted)) {
      const at = where ? `${where}.${key}` : key;
      const current = target[key];
      if (isObject(value)) {
        if (current === undefined || current === null) target[key] = structuredClone(value);
        else if (isObject(current)) fill(current, value, at);
        else kept.push({ key: at, kept: current, starter: value });
      } else if (unset(current)) {
        target[key] = structuredClone(value);
      } else if (Array.isArray(value) && Array.isArray(current)) {
        for (const item of value) if (!current.some((c) => same(c, item))) current.push(structuredClone(item));
      } else if (!same(current, value)) {
        kept.push({ key: at, kept: current, starter: value });
      }
    }
  };
  fill(raw, starter.config, '');
  raw.starter = { name: starter.name, version: VERSION };
  return kept;
}

// What setup says about a starter it applied.
export function starterLines(starter, kept) {
  const lines = [`Started the design system from the ${starter.title} starter. Its files are this project's now: change them as you like. Setup never applies a starter again.`];
  for (const k of kept) {
    lines.push(`  Kept this project's \`${k.key}\` (${JSON.stringify(k.kept)}). The starter would set ${JSON.stringify(k.starter)}.`);
  }
  return lines;
}

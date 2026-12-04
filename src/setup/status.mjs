// Setup progress: what can be told about it without judgment.
//
//   `npx uxagent setup --status`   Read-only. Prints the project's mode, modules, Figma decision,
//                                  token prefix, each app's stack and commands, and the packages
//                                  its scripts need; how .uxagent/setup-status.md compares with the
//                                  checklist (new items, leftover rows, rows that should be n/a);
//                                  and every stub that is still open.
//   `npx uxagent setup`            Creates .uxagent/setup-status.md with one row per checklist item,
//                                  or adds rows for items the file does not have yet (statusPlan).
//                                  Items of a module that is off (or Figma items when Figma is not
//                                  used) start as `n/a`. It never changes or removes a row.
//
// Item and stub definitions are read from the checklist (skills/uxagent-setup/checklist.md:
// the package's, or the project's own version when it has customized the setup skill);
// nothing is listed here.
import fs from 'node:fs';
import path from 'node:path';
import { MODULES } from '../config/defaults.mjs';
import { projectPath as mapPath } from '../config/load.mjs';
import { liveSkills, prototypeSeeds } from './desired.mjs';
import { missingPackages } from './packages.mjs';
import { LIBRARY, PKG_ROOT, customSkill, hasScript } from './reference.mjs';

const SETUP_SKILL = 'uxagent-setup';
const CHECKLIST_FILE = 'checklist.md';
export const CHECKLIST = path.join(PKG_ROOT, 'agents/skills', SETUP_SKILL, CHECKLIST_FILE);
// Where a project reads the checklist. When the project has customized the setup skill,
// this file points at its own version.
export const PROJECT_CHECKLIST = `${LIBRARY}/skills/${SETUP_SKILL}/${CHECKLIST_FILE}`;
export const KNOWN_MODULES = ['core', ...MODULES];

export class ChecklistError extends Error {}

// The checklist setup works from: the project's own when it has customized the setup
// skill, and the package's otherwise (the library's copy is that same file).
export function checklistText(root) {
  const own = root && path.join(root, customSkill(SETUP_SKILL), CHECKLIST_FILE);
  return fs.readFileSync(own && fs.existsSync(own) ? own : CHECKLIST, 'utf8');
}

// Cells of a Markdown table row whose first cell is a backticked id, or null.
const idRow = (line) => {
  if (!/^\|\s*`[a-z0-9-]+`\s*\|/.test(line)) return null;
  return line.split('|').slice(1, -1).map((cell) => cell.trim());
};
const unquote = (cell) => cell.replace(/^`+|`+$/g, '');

// Parses the checklist into items and stubs. Throws a ChecklistError on a malformed table.
//   item: { id, who, level, module, needs, section }
//   stub: { id, kind: 'file' | 'config', where, marker, item }
export function parseChecklist(text = fs.readFileSync(CHECKLIST, 'utf8')) {
  const items = [];
  const stubs = [];
  let section = '';
  for (const line of text.split('\n')) {
    if (line.startsWith('## ')) section = line.slice(3).trim();
    const cells = idRow(line);
    if (!cells) continue;
    const id = unquote(cells[0]);
    if (section === 'Stubs') {
      if (cells.length !== 4) throw new ChecklistError(`checklist: stub row \`${id}\` needs 4 columns (is there a "|" in the marker?)`);
      const where = unquote(cells[1]);
      const isConfig = where.startsWith('config:');
      stubs.push({
        id,
        kind: isConfig ? 'config' : 'file',
        where: isConfig ? where.slice('config:'.length).trim() : where,
        marker: unquote(cells[2]),
        item: unquote(cells[3]),
      });
    } else if (/^\d+\. /.test(section)) {
      if (cells.length !== 7) throw new ChecklistError(`checklist: item row \`${id}\` needs 7 columns`);
      const module = unquote(cells[4]);
      if (!KNOWN_MODULES.includes(module)) throw new ChecklistError(`checklist: item \`${id}\` has unknown module \`${module}\``);
      const needs = [...cells[5].matchAll(/`([a-z0-9-]+)`/g)].map((m) => m[1]);
      items.push({ id, who: cells[2], level: cells[3], module, needs, section: section.replace(/^\d+\. /, '') });
    }
  }
  const ids = new Set(items.map((item) => item.id));
  if (ids.size !== items.length) throw new ChecklistError('checklist: duplicate item id');
  const stubIds = new Set();
  for (const stub of stubs) {
    if (stubIds.has(stub.id)) throw new ChecklistError(`checklist: duplicate stub id \`${stub.id}\``);
    stubIds.add(stub.id);
    if (!ids.has(stub.item)) throw new ChecklistError(`checklist: stub \`${stub.id}\` points at unknown item \`${stub.item}\``);
  }
  return { items, stubs };
}

// Why an item does not apply to this project, or null.
export function notApplicable(config, item) {
  if (!config.modules[item.module]) return `module \`${item.module}\` is off`;
  if (item.module === 'figma' && config.figma === false) return 'Figma is not used';
  return null;
}

// Checklist stubs name files by the default layout; map them to this project's folders.
export const projectPath = (config, rel) => mapPath(config.paths, rel);

// The value at a key path as the config file has it: `null` when the key is not there,
// `false` when a parent is `false` (`figma: false`).
const written = (object, keyPath) => {
  let value = object;
  for (const key of keyPath.split('.')) {
    if (value === false) return false;
    if (value === null || typeof value !== 'object') return null;
    value = value[key];
  }
  return value ?? null;
};

// A config stub is open while its value is `null`. A path that starts with `apps[]` is
// read in every app: the stub is open while any app's value is `null`, and the display
// names those apps. With no app in the config, there is nothing filled in, so it is open.
const APPS = 'apps[].';
function configStub(config, keyPath) {
  if (!keyPath.startsWith(APPS)) return { open: written(config.raw, keyPath) === null, display: `config ${keyPath}` };
  const rest = keyPath.slice(APPS.length);
  if (!config.apps.length) return { open: true, display: `config ${keyPath} (no app in the config yet)` };
  const unset = config.apps.filter((app) => written(app, rest) === null).map((app) => app.name);
  return { open: unset.length > 0, display: unset.length ? `config apps[${unset.join(', ')}].${rest}` : `config ${keyPath}` };
}

function parseStatus(text) {
  const rows = new Map();
  for (const line of text.split('\n')) {
    const cells = idRow(line);
    if (cells) rows.set(unquote(cells[0]), { status: cells[1] ?? '', notes: cells[3] ?? '' });
  }
  return rows;
}

const readStatus = (config) => {
  const file = config.abs(config.paths.setupStatus);
  return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
};

function lineNumbers(text, marker) {
  const lines = [];
  text.split('\n').forEach((line, index) => {
    if (line.includes(marker)) lines.push(index + 1);
  });
  return lines;
}

function figmaSummary(figma) {
  if (figma === false) return 'not used';
  if (figma.site === null || figma.library === null) {
    const missing = ['site', 'library'].filter((key) => figma[key] === null);
    return `undecided (no ${missing.join(' or ')} link in \`.uxagent/config.json\`)`;
  }
  return 'used (links recorded)';
}

// A file only a prototype workspace is seeded with (the root `ARCHITECTURE.md`): its stubs
// apply in Prototype mode. Anywhere else no setup wrote it, so a file of that name is the
// project's own and its stubs cannot be open.
export const prototypeOnly = (config, rel) => prototypeSeeds(config.paths).has(rel);

// Evaluates every stub: open, filled, gone (file missing), or off (its item does not apply).
function evaluateStubs(config, items, stubs) {
  const byId = new Map(items.map((item) => [item.id, item]));
  const result = { open: [], filled: [], gone: [], off: [] };
  for (const stub of stubs) {
    const item = byId.get(stub.item);
    const why = notApplicable(config, item)
      ?? (stub.kind === 'file' && config.mode !== 'prototype' && prototypeOnly(config, stub.where) ? `\`${stub.where}\` is written in Prototype mode only` : null);
    if (why) {
      result.off.push({ ...stub, why });
    } else if (stub.kind === 'config') {
      const { open, display } = configStub(config, stub.where);
      (open ? result.open : result.filled).push({ ...stub, display });
    } else {
      const rel = projectPath(config, stub.where);
      const file = config.abs(rel);
      if (!fs.existsSync(file)) {
        result.gone.push({ ...stub, display: rel });
        continue;
      }
      const lines = lineNumbers(fs.readFileSync(file, 'utf8'), stub.marker);
      if (lines.length) result.open.push({ ...stub, display: `${rel}:${lines.join(',')}` });
      else result.filled.push({ ...stub, display: rel });
    }
  }
  return result;
}

// `npx uxagent setup --status`. Prints the report; changes nothing.
export function status(config, { log = console.log } = {}) {
  const { items, stubs } = parseChecklist(checklistText(config.root));
  const statusText = readStatus(config);
  const rows = statusText === null ? null : parseStatus(statusText);
  const statusRel = config.paths.setupStatus;
  const off = Object.entries(config.modules).filter(([, on]) => !on).map(([name]) => name);

  log('# Setup scan\n');
  log(`Project: ${config.root} (mode: ${config.mode})`);
  log(`Modules off: ${off.join(', ') || 'none'}`);
  log(`Figma: ${figmaSummary(config.figma)}`);
  const chosen = typeof config.raw.tokens?.namespace === 'string';
  log(`Token prefix: --${config.tokens.namespace}-${chosen ? '' : ' (the default; `tokens.namespace` is not set in `.uxagent/config.json`)'}`);
  if (!config.apps.length) {
    log(config.mode === 'prototype'
      ? `Apps: no prototype yet. \`npx uxagent stack-setup\` creates the first one in ${config.paths.prototypes}/.`
      : 'Apps: none in `.uxagent/config.json` yet');
  }
  for (const app of config.apps) {
    const stack = Object.entries(app.stack).map(([fact, value]) => `${fact} ${value ?? 'not recorded'}`).join(', ');
    const roles = (test) => Object.entries(app.commands).filter(([, c]) => test(c)).map(([role]) => role).join(', ') || 'none';
    log(`App \`${app.name}\` (${app.path === '.' ? './' : `${app.path}/`})`);
    log(`  Stack: ${stack}`);
    log(`  Commands wired: ${roles((c) => typeof c === 'string' && c !== 'n/a')}; not wired: ${roles((c) => c === null)}; n/a: ${roles((c) => c === 'n/a')}`);
  }
  const missing = missingPackages(config.root, liveSkills(config).filter((skill) => hasScript(skill.name)));
  log(`Packages the scripts need: ${missing.length ? `not installed: ${missing.map((p) => `${p.name}@${p.version}`).join(', ')} (\`npx uxagent setup --packages add\` adds them)` : 'all installed'}`);

  const notApplicableItems = items.map((item) => ({ item, why: notApplicable(config, item) })).filter((x) => x.why);

  log(`\n## Status file (${statusRel})\n`);
  if (!rows) {
    log(`Missing. ${items.length} checklist items, none tracked yet. Run \`npx uxagent setup\` to create it.`);
  } else {
    const known = new Set(items.map((item) => item.id));
    const fresh = items.filter((item) => !rows.has(item.id));
    const leftover = [...rows.keys()].filter((id) => !known.has(id));
    const counts = {};
    for (const [id, row] of rows) {
      if (known.has(id)) counts[row.status || '(empty)'] = (counts[row.status || '(empty)'] ?? 0) + 1;
    }
    log(`${rows.size} rows: ${Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(', ') || 'none'}`);
    log(`New in the checklist, not tracked yet: ${fresh.length ? `${fresh.map((i) => i.id).join(', ')} (\`npx uxagent setup\` adds the rows)` : 'none'}`);
    log(`Rows whose item is no longer in the checklist: ${leftover.join(', ') || 'none'}`);
    const shouldBeNa = notApplicableItems.filter(({ item }) => rows.has(item.id) && !['n/a', 'opted out'].includes(rows.get(item.id).status));
    log(`Rows that should be n/a: ${shouldBeNa.map(({ item, why }) => `${item.id} (${why})`).join(', ') || 'none'}`);
  }

  log('\n## Items that do not apply\n');
  log(`${notApplicableItems.length} of ${items.length} checklist items`);
  for (const { item, why } of notApplicableItems) log(`  n/a  ${item.id}  (${why})`);

  const { open, filled, gone, off: stubsOff } = evaluateStubs(config, items, stubs);
  log('\n## Stubs\n');
  log(`${open.length} open, ${filled.length} filled, ${gone.length} file gone, ${stubsOff.length} n/a (of ${stubs.length})\n`);
  const byItem = new Map();
  for (const stub of open) byItem.set(stub.item, [...(byItem.get(stub.item) ?? []), stub]);
  for (const [item, list] of byItem) {
    const tracked = rows?.get(item)?.status;
    log(`${item}${tracked ? ` [${tracked}]` : ''}`);
    for (const stub of list) log(`  open  ${stub.id}  ${stub.display}`);
  }
  if (gone.length) {
    log('\nFile gone (not open: deleted on purpose, or never seeded):');
    for (const stub of gone) log(`  ${stub.id}  ${stub.display}  (${stub.item})`);
  }
  return 0;
}

const HEADER = `# Setup status

Where this project stands against the uxagent setup checklist. \`npx uxagent setup\` adds a
row for each checklist item; \`/uxagent-setup\` fills them in. Item definitions are in the
checklist (\`${PROJECT_CHECKLIST}\`), so this file only records progress. Edit a row by
hand whenever that is quicker: tick off a step you did, or write \`opted out\` to drop a
tool.

Status is one of \`todo\`, \`waiting\` (on the item or person named in Notes), \`done\`,
\`opted out\`, or \`n/a\`. Checked is the date an agent or person last confirmed the row.

| Item | Status | Checked | Notes |
| --- | --- | --- | --- |
`;

// What setup would write to the status file: the whole file when it is missing, or the
// file with a row added for each checklist item it does not have. Existing rows, and any
// text a person added, are never changed.
//   { action: 'create' | 'add rows to' | null, content, added: [ids], problem }
export function statusPlan(config, checklist, today = new Date().toISOString().slice(0, 10)) {
  const { items } = parseChecklist(checklist);
  const current = readStatus(config);
  const row = (item) => {
    const why = notApplicable(config, item);
    return why ? `| \`${item.id}\` | n/a | ${today} | ${why} |` : `| \`${item.id}\` | todo | | |`;
  };
  if (current === null) {
    return { action: 'create', content: `${HEADER}${items.map(row).join('\n')}\n`, added: items.map((i) => i.id) };
  }
  const rows = parseStatus(current);
  const fresh = items.filter((item) => !rows.has(item.id));
  if (!fresh.length) return { action: null, added: [] };
  // Append after the last table row, so text a person added below the table stays below it.
  const lines = current.replace(/\n+$/, '').split('\n');
  const last = lines.findLastIndex((line) => line.startsWith('|'));
  if (last === -1) {
    return { action: null, added: [], problem: `${config.paths.setupStatus} has no table to add rows to. Delete it and run \`npx uxagent setup\` again to start a new one.` };
  }
  lines.splice(last + 1, 0, ...fresh.map(row));
  return { action: 'add rows to', content: `${lines.join('\n')}\n`, added: fresh.map((i) => i.id) };
}

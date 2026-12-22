// Adds rows to the component registry's inventory table. `uxagent/registry` reads the file
// (where the table is, what it lists); this module only edits it, line by line. Every
// other line of the file (headings, comments, notes, other tables) is kept as it is,
// including each line's ending.
import fs from 'node:fs';
import path from 'node:path';
import { parseRegistry } from 'uxagent/registry';

export const FIGMA_PLACEHOLDER = '`<Figma node link>`';

const HEADER = ['Component', 'Figma', 'Code', 'Story', 'Code Connect', 'Notes'];

// One row in the table's own columns: the name and the code path from the code, the Figma
// column as the registry's placeholder, everything else empty.
export function rowFor(columns, { name, file }) {
  const cells = columns.map((c) => {
    if (c === 'component') return name;
    if (c === 'code') return `\`${file}\``;
    if (c === 'figma') return FIGMA_PLACEHOLDER;
    return '';
  });
  return `| ${cells.join(' | ')} |`;
}

const newFile = (rows) => [
  '---',
  'title: Components',
  'description: Which components exist and where their code and Figma sources live. Load before building any UI so you reuse a component instead of recreating it.',
  '---',
  '',
  '# Components',
  '',
  '## Inventory',
  '',
  `| ${HEADER.join(' | ')} |`,
  `| ${HEADER.map(() => '---').join(' | ')} |`,
  ...rows,
  '',
].join('\n');

// Adds a row for each component not yet listed (by name or by code path), after the last
// row of the inventory table, and removes that table's placeholder rows (`<Name>`) once a
// real row is there. Returns { added, skipped, sameName, text, created, problem }.
// `skipped` are the components the registry already listed. `sameName` are the ones left
// out because an earlier file in this run has the same name, which is the registry's key:
// [{ name, file, kept }], with `kept` the file whose row was added. `text` is the file's
// new content, or null when nothing changes. `problem` explains a registry it cannot edit.
// `current` is the file's text, or null when there is no registry yet.
export function addRows(current, components) {
  const registry = current === null ? null : parseRegistry(current);
  const inventory = registry?.inventory;
  if (registry && !inventory) {
    return { added: [], skipped: [], sameName: [], text: null, problem: 'it has no inventory table (a table with a Component and a Code column), so there is nowhere to add rows.' };
  }
  const added = [];
  const skipped = [];
  const sameName = [];
  const first = new Map(); // lowercase name -> the file whose row this run adds
  for (const c of components) {
    const name = c.name.toLowerCase();
    if (registry?.names.has(name) || registry?.paths.has(c.file)) skipped.push(c);
    else if (first.has(name)) sameName.push({ name: c.name, file: c.file, kept: first.get(name) });
    else {
      added.push(c);
      first.set(name, c.file);
    }
  }
  if (!registry) {
    const columns = HEADER.map((c) => c.toLowerCase());
    return { added, skipped, sameName, text: newFile(added.map((c) => rowFor(columns, c))), created: true };
  }
  if (!added.length) return { added, skipped, sameName, text: null };

  // Lines and their endings, kept apart so each line keeps its own.
  const parts = current.split(/(\r?\n)/);
  const lines = parts.filter((_, i) => i % 2 === 0);
  const endings = parts.filter((_, i) => i % 2 === 1);
  const fallback = current.includes('\r\n') ? '\r\n' : '\n';
  const last = inventory.last - 1;
  const drop = new Set(registry.placeholders.filter((p) => p.table === 0).map((p) => p.line - 1));
  const out = []; // [text, ending or undefined]
  lines.forEach((line, i) => {
    if (!drop.has(i)) out.push([line, endings[i]]);
    if (i === last) for (const c of added) out.push([rowFor(inventory.columns, c), endings[last]]);
  });
  const text = out.map(([line, ending], i) => line + (ending ?? (i < out.length - 1 ? fallback : ''))).join('');
  return { added, skipped, sameName, text };
}

// The names (lowercase) and code paths a registry's text already lists.
export function registered(current) {
  if (current === null) return { names: new Set(), code: new Set() };
  const registry = parseRegistry(current);
  return { names: registry.names, code: registry.paths };
}

// The registry's text, or null when there is no registry yet.
export function readRegistryText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

export function writeRegistry(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
}

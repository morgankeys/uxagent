// Reads and writes the component registry's inventory table. Only the table changes:
// every other line of the file (headings, comments, notes, other tables) is kept as it is,
// including the file's line endings. Node built-ins only.
import fs from 'node:fs';
import path from 'node:path';

export const FIGMA_PLACEHOLDER = '`<Figma node link>`';

const HEADER = ['Component', 'Figma', 'Code', 'Story', 'Code Connect', 'Notes'];

const cellsOf = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
const isRow = (line) => line.trim().startsWith('|');
const isDivider = (cells) => cells.every((c) => /^:?-{3,}:?$/.test(c));
const unquote = (c) => c.replace(/`/g, '').trim();

// Per line: true when it is not inside, or the start of, an HTML comment.
function visibleLines(lines) {
  let open = false;
  return lines.map((line) => {
    const visible = !open && !line.trim().startsWith('<!--');
    const opened = line.lastIndexOf('<!--');
    const closed = line.lastIndexOf('-->');
    if (opened > closed) open = true;
    else if (closed >= 0) open = false;
    return visible;
  });
}

// The inventory table: the first table outside comments with a `Component` and a `Code`
// column. { columns: [lowercase names], last, rows: [{ line, cells }] }.
export function findInventory(lines) {
  const visible = visibleLines(lines);
  for (let i = 0; i < lines.length - 1; i++) {
    if (!visible[i] || !isRow(lines[i]) || !isRow(lines[i + 1]) || !isDivider(cellsOf(lines[i + 1]))) continue;
    const columns = cellsOf(lines[i]).map((c) => c.toLowerCase());
    if (!columns.includes('component') || !columns.includes('code')) continue;
    const rows = [];
    let last = i + 1;
    for (let j = i + 2; j < lines.length && visible[j] && isRow(lines[j]); j++) {
      rows.push({ line: j, cells: cellsOf(lines[j]) });
      last = j;
    }
    return { columns, last, rows };
  }
  return null;
}

// What the registry already lists: component names (lowercase) and code paths.
function listed(inventory) {
  const names = new Set();
  const code = new Set();
  const nameAt = inventory.columns.indexOf('component');
  const codeAt = inventory.columns.indexOf('code');
  for (const { cells } of inventory.rows) {
    const name = unquote(cells[nameAt] ?? '');
    if (name && !name.includes('<')) names.add(name.toLowerCase());
    for (const p of unquote(cells[codeAt] ?? '').split(/[\s,]+/)) if (p && !p.includes('<')) code.add(p);
  }
  return { names, code };
}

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

// Adds a row for each component not yet listed (by name or by code path), and removes the
// template's placeholder row (`<Name>`) once a real row is there. Returns
// { added, skipped, text, created, problem }. `text` is the file's new content, or null
// when nothing changes. `problem` explains a registry it cannot edit.
// `current` is the file's text, or null when there is no registry yet.
export function addRows(current, components) {
  if (current === null) {
    const columns = HEADER.map((c) => c.toLowerCase());
    return { added: components, skipped: [], text: newFile(components.map((c) => rowFor(columns, c))), created: true };
  }
  const eol = current.includes('\r\n') ? '\r\n' : '\n';
  const lines = current.split(/\r?\n/);
  const inventory = findInventory(lines);
  if (!inventory) {
    return { added: [], skipped: [], text: null, problem: 'it has no inventory table (a table with a Component and a Code column), so there is nowhere to add rows.' };
  }
  const have = listed(inventory);
  const added = [];
  const skipped = [];
  for (const c of components) {
    if (have.names.has(c.name.toLowerCase()) || have.code.has(c.file)) skipped.push(c);
    else {
      added.push(c);
      have.names.add(c.name.toLowerCase());
    }
  }
  if (!added.length) return { added, skipped, text: null };
  const nameAt = inventory.columns.indexOf('component');
  const placeholders = new Set(inventory.rows.filter((r) => unquote(r.cells[nameAt] ?? '') === '<Name>').map((r) => r.line));
  const out = [];
  lines.forEach((line, i) => {
    if (!placeholders.has(i)) out.push(line);
    if (i === inventory.last) for (const c of added) out.push(rowFor(inventory.columns, c));
  });
  return { added, skipped, text: out.join(eol) };
}

// The names (lowercase) and code paths a registry's text already lists.
export function registered(current) {
  const inventory = current === null ? null : findInventory(current.split(/\r?\n/));
  return inventory ? listed(inventory) : { names: new Set(), code: new Set() };
}

export function readRegistry(file) {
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

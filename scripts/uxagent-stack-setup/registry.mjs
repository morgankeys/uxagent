// Keeps the component registry's Code column in step with the copies of a starter's
// components that `stack-setup` puts in a React prototype. Setup seeds the registry with a
// row per component and no code, because in a prototype workspace the code arrives with
// each prototype: this adds a copy's path to its component's row, and takes a prototype's
// paths out again when the prototype is removed.
//
// `uxagent/registry` reads the file (which rows, which column, which paths). This module
// edits only the Code cell of the rows it is sure of, and keeps every other character of
// the file as it is. A missing registry, or one with no row for a component, is left alone.
import fs from 'node:fs';
import { parseRegistry, visibleLines } from 'uxagent/registry';

const key = (s) => s.replace(/[^A-Za-z0-9]/g, '').toLowerCase();
const quoted = (p) => `\`${p}\``;
const unquote = (s) => s.replace(/`/g, '').trim();

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

// Where each cell of a table line is: [[start, end], …] in the line's text. Pipes are read
// as the registry reader reads them: `\|` is not a boundary, and `line` is the visible
// line, in which a comment is blanked.
function cellSpans(line) {
  const bars = [];
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '\\' && line[i + 1] === '|') i++;
    else if (line[i] === '|') bars.push(i);
  }
  const spans = bars.map((at, k) => [at + 1, bars[k + 1] ?? line.length]);
  if (spans.length && !line.slice(spans.at(-1)[0]).trim()) spans.pop(); // after the closing pipe
  return spans;
}

// The registry's text with some rows' Code cells rewritten. `change(row, cell)` gets a
// parsed row and the text of its Code cell (null when the row is too short to have one),
// and returns the cell's new text, or undefined to keep the row as it is.
function rewrite(text, change) {
  const registry = parseRegistry(text);
  const visible = visibleLines(text);
  const parts = text.split(/(\r?\n)/); // lines at the even indexes, their endings between
  let changed = 0;
  for (const row of registry.rows) {
    const at = (row.line - 1) * 2;
    const span = cellSpans(visible[row.line - 1])[registry.tables[row.table].columns.indexOf('code')];
    const next = change(row, span ? parts[at].slice(span[0], span[1]).trim() : null);
    if (next === undefined || !span) continue;
    parts[at] = `${parts[at].slice(0, span[0])} ${next ? `${next} ` : ''}${parts[at].slice(span[1])}`;
    changed++;
  }
  return { text: parts.join(''), changed };
}

// Adds each component's file to the Code cell of the row that names it. `components` is
// [{ name, file, copy }]: the component's name as the starter writes it (`alert-dialog`),
// its file from the project root, and that file within a prototype (`src/components/ui/
// alert-dialog.tsx`), which is how another prototype's copy is recognized.
//
// A row is changed only when it is plainly the starter's row for that component: the one
// row with that name (in any case, with or without spaces and dashes), whose Code cell is
// empty or holds only other prototypes' copies of the same file. A row the project pointed
// at something else, or wrote twice, is left as it is and named, so nothing the project
// wrote is overwritten on a guess.
// Returns { recorded, left }: how many rows got a path, and the names of the rows left.
export function recordCode(file, components) {
  const text = readText(file);
  if (text === null) return { recorded: 0, left: [] };
  const wanted = new Map(components.map((c) => [key(c.name), c]));
  const rowsNamed = new Map();
  for (const row of parseRegistry(text).rows) rowsNamed.set(key(row.name), (rowsNamed.get(key(row.name)) ?? 0) + 1);
  const left = [];
  const result = rewrite(text, (row, cell) => {
    const c = wanted.get(key(row.name));
    if (!c || row.code.includes(c.file)) return undefined;
    const copies = row.code.every((p) => p.endsWith(`/${c.copy}`));
    const sure = rowsNamed.get(key(row.name)) === 1 && cell !== null && copies && (row.code.length > 0 || cell === '');
    if (!sure) {
      left.push(row.name);
      return undefined;
    }
    return cell ? `${cell}, ${quoted(c.file)}` : quoted(c.file);
  });
  if (result.changed) fs.writeFileSync(file, result.text);
  return { recorded: result.changed, left };
}

// Takes `files` (paths from the project root) out of the Code cells that hold them. A cell
// is rewritten only when it is a plain list of paths; one written another way (a Markdown
// link) is left and named. With `write: false` nothing is written: the counts say what
// would happen. Returns { removed, left }: how many rows lost a path, and the rows left.
export function forgetCode(file, files, { write = true } = {}) {
  const text = readText(file);
  if (text === null) return { removed: 0, left: [] };
  const gone = new Set(files);
  const left = [];
  const result = rewrite(text, (row, cell) => {
    if (!row.code.some((p) => gone.has(p))) return undefined;
    const items = (cell ?? '').split(/[\s,]+/).filter(Boolean);
    if (cell === null || items.map(unquote).join('\n') !== row.code.join('\n')) {
      left.push(row.name);
      return undefined;
    }
    return items.filter((item) => !gone.has(unquote(item))).join(', ');
  });
  if (write && result.changed) fs.writeFileSync(file, result.text);
  return { removed: result.changed, left };
}

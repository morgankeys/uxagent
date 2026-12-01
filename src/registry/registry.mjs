// Reads the component registry (`design-system/guidelines/components.md` by default):
// the inventory table and the property mappings under it. Exported as `uxagent/registry`,
// so every script that reads the registry reads it the same way, from `scripts/<name>/`
// in the package and from `.uxagent/scripts/<name>/` in a project. It only reads; a script
// that edits the registry edits the file line by line itself.
//
// Plain text, no Markdown parser. What it follows of GitHub-flavoured Markdown:
// - HTML comments (`<!-- -->`, to the end of the file when never closed) and fenced code
//   blocks hide what is in them;
// - a table is a header row followed by a delimiter row (`| --- |`), and runs until the
//   first line that does not start with `|`;
// - `\|` in a cell is a pipe, not a cell boundary.
//
// An inventory table is a table whose header has a Component and a Code column. The
// registry has one; a registry split into several is read whole, and new rows go to the
// first. A property mapping is a table with a Figma property column under a `###` heading
// naming the component. A row whose Component cell is a template placeholder (`<Name>`)
// is not a component. A placeholder in another cell (`<Figma node link>`) reads as empty.
import fs from 'node:fs';

const unquote = (s) => s.replace(/`/g, '').trim();
const isPlaceholder = (s) => /<[^>]*>/.test(s);

// The cells of a table line, split on unescaped pipes; `\|` becomes `|`.
export function cellsOf(line) {
  const cells = [];
  let cell = '';
  const text = line.trim();
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\' && text[i + 1] === '|') {
      cell += '|';
      i++;
    } else if (text[i] === '|') {
      cells.push(cell.trim());
      cell = '';
    } else cell += text[i];
  }
  cells.push(cell.trim());
  if (text.startsWith('|')) cells.shift();
  if (text.endsWith('|') && !text.endsWith('\\|')) cells.pop();
  return cells;
}

const isTableLine = (line) => line.trim().startsWith('|');
const isDelimiter = (cells) => cells.length > 0 && cells.every((c) => /^:?-+:?$/.test(c));

// A cell's value: backticks dropped; each Markdown link `[text](target)` gives its target
// (or, with `text: true`, its text), and each autolink `<https://…>` its address.
function valueOf(cell, { text = false } = {}) {
  return unquote(cell)
    .replace(/\[([^\]]*)\]\(\s*<?([^)\s>]*)>?(?:\s+"[^"]*")?\s*\)/g, (_, label, target) => (text ? label : target).trim())
    .replace(/<([a-z][a-z0-9+.-]*:[^<>\s]*)>/gi, '$1')
    .trim();
}

const real = (s) => (s && !isPlaceholder(s) ? s : '');
const listOf = (cell) => unquote(cell).split(/\s*,\s*/).map((v) => v.trim()).filter(Boolean);

// The file's lines as the reader sees them: comments and fenced code blanked to spaces,
// so line numbers stay right.
export function visibleLines(text) {
  const lines = text.split(/\r?\n/);
  let comment = false;
  let fence = null;
  return lines.map((line) => {
    if (fence) {
      if (new RegExp(`^ {0,3}${fence[0] === '`' ? '`' : '~'}{${fence.length},}\\s*$`).test(line)) fence = null;
      return '';
    }
    let out = '';
    let i = 0;
    while (i < line.length) {
      if (comment) {
        const end = line.indexOf('-->', i);
        if (end < 0) {
          out += ' '.repeat(line.length - i);
          i = line.length;
        } else {
          out += ' '.repeat(end + 3 - i);
          i = end + 3;
          comment = false;
        }
      } else {
        const start = line.indexOf('<!--', i);
        if (start < 0) {
          out += line.slice(i);
          i = line.length;
        } else {
          out += line.slice(i, start);
          i = start;
          comment = true;
        }
      }
    }
    const open = /^ {0,3}(`{3,}|~{3,})/.exec(out);
    if (open && !comment) {
      fence = open[1];
      return '';
    }
    return out;
  });
}

// The parsed registry:
// {
//   tables:      the inventory tables, in file order: { header, delimiter, last, columns },
//                with 1-based line numbers (`last` is the last row, or the delimiter in an
//                empty table) and the header's column names in lowercase;
//   inventory:   tables[0], where new rows go, or null when there is no inventory table;
//   rows:        [{ name, figma, code: [paths], story, codeConnect, cells, line, table }],
//                every component row; `cells` holds each column's text by lowercase name,
//                `table` is the index in `tables`;
//   placeholders: [{ line, table, cells }], the rows whose Component cell is a placeholder;
//   mappings:    { <lowercase component name>: [{ figmaProperty, figmaValues, codeAttribute, codeValues }] };
//   names:       Set of the components' names in lowercase;
//   paths:       Set of every path in a Code cell.
// }
export function parseRegistry(text) {
  const lines = visibleLines(text);
  const model = { tables: [], inventory: null, rows: [], placeholders: [], mappings: {}, names: new Set(), paths: new Set() };
  let heading = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const h = /^###\s+(.+?)\s*$/.exec(line);
    if (h) heading = unquote(h[1]);
    else if (/^#{1,2}\s/.test(line)) heading = null;
    if (!isTableLine(line) || !isTableLine(lines[i + 1] ?? '') || !isDelimiter(cellsOf(lines[i + 1]))) continue;
    const columns = cellsOf(line).map((c) => c.toLowerCase());
    let last = i + 1;
    while (last + 1 < lines.length && isTableLine(lines[last + 1])) last++;
    const body = [];
    for (let j = i + 2; j <= last; j++) {
      const cells = cellsOf(lines[j]);
      if (!isDelimiter(cells)) body.push({ line: j + 1, cells: Object.fromEntries(columns.map((c, k) => [c, cells[k] ?? ''])) });
    }
    if (columns.includes('component') && columns.includes('code')) {
      const table = model.tables.length;
      model.tables.push({ header: i + 1, delimiter: i + 2, last: last + 1, columns });
      for (const { line: n, cells } of body) readRow(model, cells, n, table);
    } else if (columns.includes('figma property') && heading && !isPlaceholder(heading)) {
      for (const { cells } of body) readMapping(model, heading, cells);
    }
    i = last;
  }
  model.inventory = model.tables[0] ?? null;
  return model;
}

function readRow(model, cells, line, table) {
  const get = (key) => cells[key] ?? '';
  const name = valueOf(get('component'), { text: true });
  if (!name) return;
  if (isPlaceholder(name)) {
    model.placeholders.push({ line, table, cells });
    return;
  }
  const code = valueOf(get('code')).split(/[\s,]+/).filter((p) => p && !isPlaceholder(p));
  model.rows.push({
    name,
    figma: real(valueOf(get('figma'))),
    code,
    story: real(valueOf(get('story'))),
    codeConnect: unquote(get('code connect')),
    cells,
    line,
    table,
  });
  model.names.add(name.toLowerCase());
  for (const p of code) model.paths.add(p);
}

function readMapping(model, heading, cells) {
  const figmaProperty = unquote(cells['figma property'] ?? '');
  if (!figmaProperty || isPlaceholder(figmaProperty)) return;
  (model.mappings[heading.toLowerCase()] ??= []).push({
    figmaProperty,
    figmaValues: listOf(cells['figma values'] ?? ''),
    codeAttribute: unquote(cells['code attribute'] ?? ''),
    codeValues: listOf(cells['code values'] ?? ''),
  });
}

// The parsed registry at `file`, or null when there is no such file. Any other read error
// is thrown: a registry that exists but cannot be read is not a missing one.
export function readRegistry(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
  return parseRegistry(text);
}

// True when the registry lists the component: a row whose Component cell is its name (any
// case) or whose Code cell holds its path from the project root.
export const isRegistered = (registry, { name, file }) =>
  Boolean(registry && ((name && registry.names.has(name.toLowerCase())) || (file && registry.paths.has(file))));

// True for a link to a node in a Figma file: figma.com, with a node-id.
export const isFigmaNodeLink = (s) => /^https:\/\/(www\.)?figma\.com\/(design|file)\/[^\s]+[?&]node-id=[0-9]+[-:][0-9]+/.test(s);

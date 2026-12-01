// Reads the component registry (`design-system/guidelines/components.md`): the inventory
// table and the property mappings under it. Plain text, no Markdown parser. Rows that
// still hold a template placeholder (`<Name>`, `<Figma node link>`) are left out.
//
// The validator and `design-catalog` read the same file with their own copies of this
// logic, because a script may import only its own files (see the script contract).
import fs from 'node:fs';

const cellsOf = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
const isRule = (cells) => cells.every((c) => /^:?-{3,}:?$/.test(c));
const unquote = (s) => s.replace(/`/g, '').trim();
const placeholder = (s) => /<[^>]*>/.test(s);
const listOf = (cell) => unquote(cell).split(/\s*,\s*/).map((v) => v.trim()).filter(Boolean);

// { rows: [{ name, figma, code: [paths], story, codeConnect, line }],
//   mappings: { <lowercase name>: [{ figmaProperty, figmaValues, codeAttribute, codeValues }] } }
// or undefined when the file does not exist.
export function readRegistry(file) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
  return parseRegistry(text);
}

export function parseRegistry(text) {
  // Comments are blanked line by line, so line numbers stay right.
  const clean = text.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
  const rows = [];
  const mappings = {};
  let heading = null;
  let table = null; // { kind: 'inventory' | 'mapping', columns }
  clean.split('\n').forEach((line, i) => {
    const h = /^###\s+(.+?)\s*$/.exec(line);
    if (h) heading = unquote(h[1]);
    else if (/^#{1,2}\s/.test(line)) heading = null;
    if (!line.trim().startsWith('|')) {
      table = null;
      return;
    }
    const cells = cellsOf(line);
    if (isRule(cells)) return;
    if (!table) {
      const lower = cells.map((c) => c.toLowerCase());
      if (lower.includes('component')) {
        table = { kind: 'inventory', columns: Object.fromEntries(['component', 'figma', 'code', 'story', 'code connect'].map((k) => [k, lower.indexOf(k)])) };
      } else if (lower.includes('figma property') && heading) {
        table = { kind: 'mapping', name: heading, columns: Object.fromEntries(['figma property', 'figma values', 'code attribute', 'code values'].map((k) => [k, lower.indexOf(k)])) };
      } else table = { kind: 'other' };
      return;
    }
    const cell = (key) => (table.columns[key] >= 0 ? cells[table.columns[key]] ?? '' : '');
    if (table.kind === 'inventory') {
      const name = unquote(cell('component'));
      if (!name || placeholder(name)) return;
      const figma = unquote(cell('figma'));
      const code = unquote(cell('code'));
      const story = unquote(cell('story'));
      rows.push({
        name,
        figma: figma && !placeholder(figma) ? figma : '',
        code: code && !placeholder(code) ? code.split(/[\s,]+/).filter(Boolean) : [],
        story: story && !placeholder(story) ? story : '',
        codeConnect: unquote(cell('code connect')),
        line: i + 1,
      });
    } else if (table.kind === 'mapping') {
      const figmaProperty = unquote(cell('figma property'));
      if (!figmaProperty || placeholder(figmaProperty) || placeholder(table.name)) return;
      (mappings[table.name.toLowerCase()] ??= []).push({
        figmaProperty,
        figmaValues: listOf(cell('figma values')),
        codeAttribute: unquote(cell('code attribute')),
        codeValues: listOf(cell('code values')),
      });
    }
  });
  return { rows, mappings };
}

// True for a link to a node in a Figma file: figma.com, with a node-id.
export const isFigmaNodeLink = (s) => /^https:\/\/(www\.)?figma\.com\/(design|file)\/[^\s]+[?&]node-id=[0-9]+[-:][0-9]+/.test(s);

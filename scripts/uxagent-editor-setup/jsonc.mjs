// Edits a JSON file that may hold comments and trailing commas (the editors' own project
// files are written that way), by inserting text. Nothing already in the file is moved,
// reformatted, or removed: comments, order, and spacing stay as they are. Node built-ins only.
//
//   applyOps(text, [{ op: 'set', key, value }, { op: 'union', key, values }])
//     -> { text, changes: [line], notes: [line] }
//
// `set` adds a top-level property that is not there; one that is there is left as it is,
// unless the op has `force: true`, which replaces its value (for a value this command
// wrote itself on an earlier run).
// `union` adds the values a top-level array does not have; it never removes one.
// A file it cannot read as one JSON object throws a JsoncError, and the caller leaves it alone.

export class JsoncError extends Error {}

function parse(text) {
  let i = 0;
  const fail = (what) => {
    throw new JsoncError(`${what} (at character ${i})`);
  };
  const skip = () => {
    for (;;) {
      const c = text[i];
      if (c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '﻿') i++;
      else if (c === '/' && text[i + 1] === '/') while (i < text.length && text[i] !== '\n') i++;
      else if (c === '/' && text[i + 1] === '*') {
        const end = text.indexOf('*/', i + 2);
        if (end < 0) fail('a comment is never closed');
        i = end + 2;
      } else return;
    }
  };
  const string = () => {
    const start = i++;
    while (i < text.length && text[i] !== '"') {
      if (text[i] === '\\') i++;
      if (text[i] === '\n') fail('a string runs past the end of its line');
      i++;
    }
    if (i >= text.length) fail('a string is never closed');
    i++;
    // Its quotes close, but JSON also refuses a raw tab or a made-up escape (`\x`) inside
    // them. Checked here, so that reading a key or a value later cannot fail.
    try {
      JSON.parse(text.slice(start, i));
    } catch {
      i = start;
      fail('a string holds a character or an escape that JSON does not allow');
    }
    return { type: 'string', start, end: i };
  };
  const value = () => {
    skip();
    const c = text[i];
    if (c === '"') return string();
    if (c === '{') {
      const node = { type: 'object', start: i, members: [] };
      i++;
      for (;;) {
        skip();
        if (text[i] === '}') break;
        if (text[i] !== '"') fail('a property name is not in quotes');
        const key = string();
        skip();
        if (text[i] !== ':') fail('a property has no colon');
        i++;
        node.members.push({ key: JSON.parse(text.slice(key.start, key.end)), keyStart: key.start, value: value() });
        skip();
        if (text[i] === ',') i++;
        else if (text[i] !== '}') fail('expected a comma or a closing brace');
      }
      node.end = ++i;
      return node;
    }
    if (c === '[') {
      const node = { type: 'array', start: i, elements: [] };
      i++;
      for (;;) {
        skip();
        if (text[i] === ']') break;
        node.elements.push(value());
        skip();
        if (text[i] === ',') i++;
        else if (text[i] !== ']') fail('expected a comma or a closing bracket');
      }
      node.end = ++i;
      return node;
    }
    const start = i;
    while (i < text.length && !/[\s,\]}/]/.test(text[i])) i++;
    if (i === start) fail('a value is missing');
    try {
      JSON.parse(text.slice(start, i));
    } catch {
      fail(`\`${text.slice(start, i)}\` is not a JSON value`);
    }
    return { type: 'literal', start, end: i };
  };
  skip();
  if (text[i] !== '{') fail('the file is not one JSON object');
  const root = value();
  skip();
  if (i < text.length) fail('there is more after the closing brace');
  return root;
}

const valueOf = (text, node) => {
  if (node.type === 'object') return Object.fromEntries(node.members.map((m) => [m.key, valueOf(text, m.value)]));
  if (node.type === 'array') return node.elements.map((e) => valueOf(text, e));
  return JSON.parse(text.slice(node.start, node.end));
};

const render = (value) => (Array.isArray(value) ? `[${value.map((v) => JSON.stringify(v)).join(', ')}]` : JSON.stringify(value));
const indentAt = (text, pos) => /^[ \t]*/.exec(text.slice(text.lastIndexOf('\n', pos - 1) + 1))[0];
const hasNewline = (text, from, to) => text.slice(from, to).includes('\n');
const eolOf = (text) => (text.includes('\r\n') ? '\r\n' : '\n');

// The position of the comma after the item that ends at `end`, or -1.
function commaAfter(text, end) {
  let i = end;
  for (;;) {
    const c = text[i];
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') i++;
    else if (c === '/' && text[i + 1] === '/') while (i < text.length && text[i] !== '\n') i++;
    else if (c === '/' && text[i + 1] === '*') i = text.indexOf('*/', i + 2) + 2;
    else return c === ',' ? i : -1;
  }
}

// The end of the rest of the line after `pos` when only spaces and a `//` comment follow.
const lineEnd = (text, pos) => pos + /^[ \t]*(\/\/[^\r\n]*)?/.exec(text.slice(pos))[0].length;

// New text for a list of items (properties or elements) after the last one: the edits to
// make, as [{ pos, text }].
function afterLast(text, last, line) {
  const comma = commaAfter(text, last.end);
  if (comma >= 0) return [{ pos: lineEnd(text, comma + 1), text: line }];
  return [{ pos: last.end, text: ',' }, { pos: lineEnd(text, last.end), text: line }];
}

function apply(text, edits) {
  let out = text;
  // Later positions first so earlier ones stay valid; at one position the later edit goes first.
  for (const e of edits.map((e, n) => ({ ...e, n })).sort((a, b) => b.pos - a.pos || b.n - a.n)) out = out.slice(0, e.pos) + e.text + out.slice(e.pos);
  return out;
}

function addProperty(text, root, key, value) {
  const eol = eolOf(text);
  const member = `${JSON.stringify(key)}: ${render(value)}`;
  const base = indentAt(text, root.start);
  if (root.members.length) {
    const first = root.members[0];
    const last = root.members.at(-1).value;
    if (!hasNewline(text, root.start, first.keyStart)) return apply(text, [{ pos: last.end, text: `, ${member}` }]);
    return apply(text, afterLast(text, last, `${eol}${indentAt(text, first.keyStart)}${member}`));
  }
  const inner = text.slice(root.start + 1, root.end - 1);
  if (!inner.trim()) return `${text.slice(0, root.start + 1)}${eol}${base}  ${member}${eol}${base}${text.slice(root.end - 1)}`;
  return apply(text, [{ pos: root.start + 1, text: `${eol}${base}  ${member}` }]);
}

function addElement(text, array, item) {
  const eol = eolOf(text);
  if (!array.elements.length) {
    const inner = text.slice(array.start + 1, array.end - 1);
    return inner.trim() ? apply(text, [{ pos: array.start + 1, text: render(item) }]) : `${text.slice(0, array.start + 1)}${render(item)}${text.slice(array.end - 1)}`;
  }
  const first = array.elements[0];
  const last = array.elements.at(-1);
  if (!hasNewline(text, array.start, first.start)) return apply(text, [{ pos: last.end, text: `, ${render(item)}` }]);
  return apply(text, afterLast(text, last, `${eol}${indentAt(text, first.start)}${render(item)}`));
}

export function applyOps(source, ops) {
  let text = source.trim() ? source : '{}\n';
  const changes = [];
  const notes = [];
  for (const op of ops) {
    const root = parse(text);
    const found = root.members.find((m) => m.key === op.key);
    if (op.op === 'set') {
      if (found && JSON.stringify(valueOf(text, found.value)) === JSON.stringify(op.value)) continue;
      if (found && op.force) {
        const was = render(valueOf(text, found.value));
        text = `${text.slice(0, found.value.start)}${render(op.value)}${text.slice(found.value.end)}`;
        changes.push(`${op.key}: ${render(op.value)} (was ${was})`);
      } else if (found) {
        notes.push(`\`${op.key}\` is already set (${render(valueOf(text, found.value))}); left as it is.`);
      } else {
        text = addProperty(text, root, op.key, op.value);
        changes.push(`${op.key}: ${render(op.value)}`);
      }
      continue;
    }
    if (!found) {
      text = addProperty(text, root, op.key, op.values);
      changes.push(`${op.key}: ${render(op.values)}`);
      continue;
    }
    if (found.value.type !== 'array') {
      notes.push(`\`${op.key}\` is not a list in this file; left as it is.`);
      continue;
    }
    for (const item of op.values) {
      const now = parse(text).members.find((m) => m.key === op.key).value;
      if (now.elements.some((e) => valueOf(text, e) === item)) continue;
      text = addElement(text, now, item);
      changes.push(`${op.key}: add ${JSON.stringify(item)}`);
    }
  }
  parse(text);
  return { text, changes, notes };
}

// The top-level value of a property, or undefined.
export function readKey(source, key) {
  if (!source.trim()) return undefined;
  const root = parse(source);
  const found = root.members.find((m) => m.key === key);
  return found ? valueOf(source, found.value) : undefined;
}

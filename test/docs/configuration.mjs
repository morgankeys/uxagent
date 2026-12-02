// The configuration reference names every option in the config schema, so the two cannot
// drift apart.
//   node test/docs/configuration.mjs
//
// Every property the schema defines, at any depth (inside `items`, `additionalProperties`,
// `oneOf`, and the shared definitions too), must appear in docs/configuration.md in
// inline code, on its own (`namespace`) or as a segment of a dotted name
// (`tokens.namespace`, `apps[].stack.framework`). Every top-level option also has its own
// row in a table, and every option the reference names in a table's first column is one
// the schema has.
import { read, report, tableRows } from './lib.mjs';

const schema = JSON.parse(read('schema/config.schema.json'));
const doc = read('docs/configuration.md');
const problems = [];

// Every property name in the schema, with the path it was found at.
const properties = new Map();
function walk(node, at) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) walk(item, at);
    return;
  }
  if (node.$ref) walk(node.$ref.replace('#/definitions/', '').split('/').reduce((n, key) => n?.[key], schema.definitions), at);
  for (const [name, child] of Object.entries(node.properties ?? {})) {
    const path = at ? `${at}.${name}` : name;
    if (!properties.has(name)) properties.set(name, path);
    walk(child, path);
  }
  walk(node.items, `${at}[]`);
  if (typeof node.additionalProperties === 'object') walk(node.additionalProperties, `${at}.<name>`);
  walk(node.oneOf, at);
  walk(node.anyOf, at);
}
walk(schema, '');

// Every name the reference writes in inline code, split into its segments.
const named = new Set();
for (const m of doc.replace(/^```[\s\S]*?^```/gm, '').matchAll(/`([^`\n]+)`/g)) {
  named.add(m[1]);
  for (const part of m[1].split(/[.[\]\s]+/)) if (part) named.add(part);
}
for (const [name, path] of properties) {
  if (!named.has(name)) problems.push(`docs/configuration.md does not name \`${name}\` (schema: ${path}).`);
}

// The option tables: a row per top-level option, and no row for an option the schema lacks.
const rows = doc.split('\n').filter((line) => /^## /.test(line)).flatMap((heading) => tableRows(doc, heading));
const options = rows.map(([cell]) => /^`([^`]+)`$/.exec(cell ?? '')?.[1]).filter(Boolean);
for (const top of Object.keys(schema.properties)) {
  if (!options.includes(top)) problems.push(`docs/configuration.md has no table row for the top-level option \`${top}\`.`);
}
const segments = (option) => option.replace(/\[\]/g, '').split('.').filter((part) => !/^<.+>$/.test(part));
for (const option of options) {
  const unknown = segments(option).find((part) => !properties.has(part) && part !== '$schema');
  if (unknown) problems.push(`docs/configuration.md has a row for \`${option}\`, but the schema has no \`${unknown}\`.`);
}

report(`configuration reference (${properties.size} options)`, problems);

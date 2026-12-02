// The component registry reader every script uses (`uxagent/registry`): the inventory
// table, the property mappings, and what it follows of Markdown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isFigmaNodeLink, isRegistered, parseRegistry, readRegistry } from 'uxagent/registry';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const LINK = 'https://www.figma.com/design/AbC123/Library?node-id=12-34';

const REGISTRY = `# Components

## Inventory

<!-- comment | with a pipe -->

| Component | Figma | Code | Story | Code Connect | Notes |
| --- | --- | --- | --- | --- | --- |
| <Name> | \`<Figma node link>\` | \`src/components/<Name>.<ext>\` | \`<story id>\` | | placeholder |
| Button | \`${LINK}\` | \`src/components/Button.svelte\` | \`button--primary\` | | |
| Card | \`${LINK.replace('12-34', '5-6')}\` | \`src/components/Card.svelte\` | | | |
| Badge | | \`src/components/Badge.svelte\` | | | not in Figma |
| Tooltip | \`${LINK.replace('12-34', '7-8')}\` | | | | Figma only |

## Property mappings

### <Name>

| Figma property | Figma values | Code attribute | Code values |
| --- | --- | --- | --- |
| \`<Size>\` | \`<Small>\`, \`<Medium>\` | \`data-size\` | \`<sm>\`, \`<md>\` |

### Button

| Figma property | Figma values | Code attribute | Code values |
| --- | --- | --- | --- |
| \`Size\` | \`Small\`, \`Medium\` | \`data-size\` | \`sm\`, \`md\` |
| \`Tone\` | \`Primary\`, \`Quiet\`, \`Danger\` | \`data-tone\` | \`primary\`, \`quiet\` |
`;

const HEAD = '| Component | Figma | Code | Story | Code Connect | Notes |\n| --- | --- | --- | --- | --- | --- |';

test('the registry parser skips placeholders and comments, and reads property mappings', () => {
  const r = parseRegistry(REGISTRY);
  assert.deepEqual(r.rows.map((x) => x.name), ['Button', 'Card', 'Badge', 'Tooltip']);
  assert.deepEqual(r.rows[0].code, ['src/components/Button.svelte']);
  assert.equal(r.rows[0].story, 'button--primary');
  assert.deepEqual(Object.keys(r.mappings), ['button']);
  assert.deepEqual(r.mappings.button[0], { figmaProperty: 'Size', figmaValues: ['Small', 'Medium'], codeAttribute: 'data-size', codeValues: ['sm', 'md'] });
});

test('it is exported as uxagent/registry', async () => {
  const byPath = await import('../../src/registry/registry.mjs');
  assert.equal(parseRegistry, byPath.parseRegistry);
  assert.equal(readRegistry, byPath.readRegistry);
});

test('the model: where the inventory table is, each row\'s line and named cells, names and paths', () => {
  const r = parseRegistry(REGISTRY);
  assert.deepEqual(r.inventory, { header: 7, delimiter: 8, last: 13, columns: ['component', 'figma', 'code', 'story', 'code connect', 'notes'] });
  assert.deepEqual(r.tables, [r.inventory]);
  assert.deepEqual(r.placeholders.map((p) => p.line), [9]);
  assert.deepEqual(r.rows.map((x) => x.line), [10, 11, 12, 13]);
  assert.equal(r.rows[2].cells.notes, 'not in Figma');
  assert.equal(r.rows[0].figma, LINK);
  assert.equal(r.rows[3].table, 0);
  assert.deepEqual([...r.names], ['button', 'card', 'badge', 'tooltip']);
  assert.ok(r.paths.has('src/components/Card.svelte'));
  assert.ok(isRegistered(r, { name: 'badge' }));
  assert.ok(isRegistered(r, { name: 'Other', file: 'src/components/Badge.svelte' }));
  assert.ok(!isRegistered(r, { name: 'Other', file: 'src/Other.tsx' }));
  assert.ok(!isRegistered(null, { name: 'Button' }));
  assert.ok(isFigmaNodeLink(r.rows[0].figma));
});

test('the seeded registry has an inventory table with only its placeholder row', () => {
  const r = readRegistry(path.join(PKG, 'templates/design-system/guidelines/components.md'));
  assert.equal(r.tables.length, 1);
  assert.deepEqual(r.rows, []);
  assert.equal(r.placeholders.length, 1);
  assert.equal(r.inventory.last, r.placeholders[0].line);
  assert.deepEqual(r.mappings, {});
});

test('an inventory table has a Component and a Code column and a delimiter row', () => {
  const text = [
    '| Component | Do | Don\'t |',
    '| --- | --- | --- |',
    '| Dialog | one action | two actions |',
    '',
    '| Component | Code |',
    '| Pretend | `src/Pretend.tsx` |',
    '',
    HEAD,
    '| Button | | `src/Button.tsx` | | | |',
  ].join('\n');
  const r = parseRegistry(text);
  assert.deepEqual(r.rows.map((x) => x.name), ['Button']);
  assert.equal(r.inventory.header, 8);
  assert.ok(!r.names.has('dialog'));
  assert.ok(!r.paths.has('src/Pretend.tsx'));
});

test('a registry split into several inventory tables is read whole; new rows go to the first', () => {
  const text = ['### Core', '', HEAD, '| Button | | `src/Button.tsx` | | | |', '', '### This project', '', HEAD, '| Hero | | `src/Hero.tsx` | | | |'].join('\n');
  const r = parseRegistry(text);
  assert.deepEqual(r.rows.map((x) => [x.name, x.table]), [['Button', 0], ['Hero', 1]]);
  assert.equal(r.inventory.last, 5);
});

test('tables in fenced code blocks and HTML comments are not read; line numbers stay right', () => {
  const text = [
    '```markdown',
    HEAD,
    '| Fenced | | `src/Fenced.tsx` | | | |',
    '```',
    '<!-- an example:',
    HEAD,
    '| Commented | | `src/Commented.tsx` | | | |',
    '-->',
    HEAD,
    '| Button <!-- was Btn --> | | `src/Button.tsx` | | | |',
    '~~~~',
    '| Card | | `src/Card.tsx` | | | |',
    '~~~~',
  ].join('\n');
  const r = parseRegistry(text);
  assert.deepEqual(r.rows.map((x) => [x.name, x.line]), [['Button', 13]]);
  const unclosed = parseRegistry(`${HEAD}\n| Button | | \`src/Button.tsx\` | | | |\n<!-- never closed\n\n${HEAD}\n| Card | | | | | |\n`);
  assert.deepEqual(unclosed.rows.map((x) => x.name), ['Button']);
});

test('an escaped pipe is part of its cell', () => {
  const r = parseRegistry(`${HEAD}\n| Select | | \`src/Select.tsx\` | | | Values: \`a \\| b\` |\n| Tabs | | \`src/Tabs.tsx\` | | | |`);
  assert.deepEqual(r.rows.map((x) => x.name), ['Select', 'Tabs']);
  assert.equal(r.rows[0].cells.notes, 'Values: `a | b`');
  assert.deepEqual(r.rows[1].code, ['src/Tabs.tsx']);
});

test('links in cells: a Figma autolink or Markdown link is the link, a code link its target, a name link its text', () => {
  const r = parseRegistry([
    HEAD,
    `| Button | <${LINK}> | [Button.tsx](src/Button.tsx) | | | |`,
    `| [Card](#card) | [Card in Figma](${LINK}) | \`src/Card.tsx\`, [Card.css](src/Card.css) | | | |`,
  ].join('\n'));
  assert.deepEqual(r.rows.map((x) => x.name), ['Button', 'Card']);
  assert.equal(r.rows[0].figma, LINK);
  assert.deepEqual(r.rows[0].code, ['src/Button.tsx']);
  assert.equal(r.rows[1].figma, LINK);
  assert.deepEqual(r.rows[1].code, ['src/Card.tsx', 'src/Card.css']);
});

test('a placeholder in one code path leaves the other paths of the cell', () => {
  const r = parseRegistry(`${HEAD}\n| Button | | \`src/Button.tsx\`, \`src/<Name>.css\` | | | |`);
  assert.deepEqual(r.rows[0].code, ['src/Button.tsx']);
});

test('a one-dash delimiter row is a delimiter, and CRLF reads the same as LF', () => {
  const lf = `# C\n\n| Component | Code |\n| - | :-: |\n| Button | \`src/Button.tsx\` |\n\n### Button\n\n| Figma property | Figma values | Code attribute | Code values |\n| --- | --- | --- | --- |\n| Size | Small | data-size | sm |\n`;
  const a = parseRegistry(lf);
  assert.deepEqual(a.rows.map((x) => x.name), ['Button']);
  assert.deepEqual(parseRegistry(lf.replace(/\n/g, '\r\n')), a);
});

test('readRegistry: null for a missing file, an error for one it cannot read', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'uxagent-registry-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  assert.equal(readRegistry(path.join(root, 'components.md')), null);
  fs.mkdirSync(path.join(root, 'dir.md'));
  assert.throws(() => readRegistry(path.join(root, 'dir.md')), { code: 'EISDIR' });
});

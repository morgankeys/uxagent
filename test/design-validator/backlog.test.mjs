// The backlog's readers and the rationale carry-forward (contract: "The backlog and its
// rationale contract" in design-in-code.md in agents/reference/).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { SENTINEL, readEntries, readRationale, renderBacklog } from '../../scripts/design-validator/backlog.mjs';
import { makeProject } from './helpers.mjs';

const crlf = (text) => text.replace(/\r?\n/g, '\r\n');
const entryLines = (text) => text.split('\n').filter((l) => /^- \*\*L|^ {2}- Rationale:|^ {4}\S/.test(l));

test('a backlog checked out with CRLF line ends keeps its rationale, and is not rewritten for the line ends alone', async () => {
  const proj = makeProject({ 'src/a.module.css': '.a { margin: 4px; color: red }\n' });
  await proj.run();
  const written = proj.backlog().replace(new RegExp(`(4px.*\\n  - Rationale: )${SENTINEL}`), '$1Legacy spacing, tracked in DS-1.\n    It goes with the old grid.');
  assert.match(written, /Legacy spacing/);
  fs.writeFileSync(proj.backlogPath, crlf(written));

  const r = await proj.run();
  assert.equal(r.changed, false, 'the same content with other line ends is not a change');
  assert.equal(proj.backlog(), crlf(written));

  // A real change rewrites the file, and the rationale is carried forward.
  proj.write('src/a.module.css', '\n.a { margin: 4px; color: red; padding: 2px }\n');
  assert.equal((await proj.run()).changed, true);
  assert.match(proj.backlog(), /L2 · raw-spacing\*\* — `margin: 4px` uses a raw length\.\r?\n {2}- Rationale: Legacy spacing, tracked in DS-1\.\r?\n {4}It goes with the old grid\./);
  assert.match(proj.backlog(), /`padding: 2px` uses a raw length\.\r?\n {2}- Rationale: Unknown — needs review/);
});

test('--app keeps the other apps\' entries and rationale in a backlog with CRLF line ends', async () => {
  const proj = makeProject(
    { 'a/x.module.css': '.a { margin: 4px }\n', 'b/y.module.css': '.b { margin: 6px }\n' },
    { config: { include: null }, root: { apps: [{ name: 'a', path: 'a' }, { name: 'b', path: 'b' }] } },
  );
  await proj.run();
  fs.writeFileSync(proj.backlogPath, crlf(proj.backlog().replace(new RegExp(`(6px.*\\n  - Rationale: )${SENTINEL}`), '$1The b app keeps its gutter.')));
  proj.write('a/x.module.css', '.a { margin: 5px }\n');
  await proj.run({ app: 'a' });
  const text = proj.backlog();
  assert.match(text, /### `a\/x\.module\.css`/);
  assert.match(text, /`margin: 5px` uses a raw length\./);
  assert.match(text, /### `b\/y\.module\.css`/);
  assert.match(text, /`margin: 6px` uses a raw length\.\r?\n {2}- Rationale: The b app keeps its gutter\./);
});

test('readEntries and readRationale read CRLF text as they read LF text', () => {
  const text = renderBacklog(
    [{ file: 'src/a.css', line: 3, rule: 'raw-spacing', detail: '`margin: 4px` uses a raw length.' }],
    readRationale('### `src/a.css`\n\n- **L3 · raw-spacing** — `margin: 4px` uses a raw length.\n  - Rationale: Why not.\n'),
  );
  assert.deepEqual(readEntries(crlf(text)), readEntries(text));
  assert.deepEqual(readRationale(crlf(text)), readRationale(text));
  assert.equal(readEntries(crlf(text))[0].detail, '`margin: 4px` uses a raw length.');
});

const dev = (line) => ({ file: 'src/a.css', line, rule: 'raw-spacing', detail: '`margin: 4px` uses a raw length.' });
const previous = (...entries) => readRationale(
  ['### `src/a.css`', '', ...entries.flatMap(([line, why]) => [`- **L${line} · raw-spacing** — \`margin: 4px\` uses a raw length.`, `  - Rationale: ${why}`]), ''].join('\n'),
);
const rationales = (text) => text.split('\n').filter((l) => l.startsWith('  - Rationale: ')).map((l) => l.slice('  - Rationale: '.length));

test('entries with the same file, rule and detail: each rationale is used once, on the entry nearest its old line', () => {
  // One more entry than before: the new one gets the sentinel, never a copy.
  assert.deepEqual(rationales(renderBacklog([dev(10), dev(20), dev(40)], previous([10, 'one'], [20, 'two']))), ['one', 'two', SENTINEL]);
  assert.deepEqual(rationales(renderBacklog([dev(2), dev(10), dev(20)], previous([10, 'one'], [20, 'two']))), [SENTINEL, 'one', 'two']);
  assert.deepEqual(rationales(renderBacklog([dev(10), dev(15), dev(20)], previous([10, 'one'], [20, 'two']))), ['one', SENTINEL, 'two']);
  // One fewer: the entry that is left keeps the rationale nearest its line.
  assert.deepEqual(rationales(renderBacklog([dev(21)], previous([10, 'one'], [20, 'two']))), ['two']);
  assert.deepEqual(rationales(renderBacklog([dev(9)], previous([10, 'one'], [20, 'two']))), ['one']);
  // The same number, moved together: paired in order, whatever the distance.
  assert.deepEqual(rationales(renderBacklog([dev(19), dev(29)], previous([10, 'one'], [20, 'two']))), ['one', 'two']);
  // A single old rationale is never copied onto a second entry.
  assert.deepEqual(rationales(renderBacklog([dev(10), dev(11)], previous([10, 'one']))), ['one', SENTINEL]);
});

test('a duplicate added to a file does not get a copy of another entry\'s rationale', async () => {
  const proj = makeProject({ 'src/a.module.css': '.a { margin: 4px }\n\n\n.b { margin: 4px }\n' });
  await proj.run();
  let n = 0;
  fs.writeFileSync(proj.backlogPath, proj.backlog().replace(new RegExp(`Rationale: ${SENTINEL}`, 'g'), () => `Rationale: reason ${++n}`));
  proj.write('src/a.module.css', '.a { margin: 4px }\n\n\n.b { margin: 4px }\n\n\n\n\n.c { margin: 4px }\n');
  await proj.run();
  assert.deepEqual(entryLines(proj.backlog()), [
    '- **L1 · raw-spacing** — `margin: 4px` uses a raw length.',
    '  - Rationale: reason 1',
    '- **L4 · raw-spacing** — `margin: 4px` uses a raw length.',
    '  - Rationale: reason 2',
    '- **L9 · raw-spacing** — `margin: 4px` uses a raw length.',
    `  - Rationale: ${SENTINEL}`,
  ]);
});

test('a rationale\'s continuation lines are kept with any indent of two spaces or more', () => {
  const read = (...lines) => [...readRationale(['### `src/a.css`', '', '- **L1 · raw-spacing** — x', ...lines, ''].join('\n')).values()][0].map((r) => r.text);
  assert.deepEqual(read('  - Rationale: line one', '  two spaces', '      six spaces', '\ta tab'), ['line one\ntwo spaces\nsix spaces\na tab']);
  // After a blank line, only text indented into the rationale's own item belongs to it.
  assert.deepEqual(read('  - Rationale: line one', '', '    a second paragraph'), ['line one\na second paragraph']);
  assert.deepEqual(read('  - Rationale: line one', '', '  text of the entry, not of the rationale'), ['line one']);
  assert.deepEqual(read('  - Rationale: line one', '', 'Text at the margin.'), ['line one']);
  // Another list item is not a continuation.
  assert.deepEqual(read('  - Rationale: line one', '  - Rationale: a second one', '  - Note: something else'), ['line one']);
});

test('a continuation line indented by two spaces survives a run', async () => {
  const proj = makeProject({ 'src/a.module.css': '.a { margin: 4px }\n' });
  await proj.run();
  fs.writeFileSync(proj.backlogPath, proj.backlog().replace(`Rationale: ${SENTINEL}`, 'Rationale: line one\n  line two with two spaces'));
  await proj.run();
  assert.match(proj.backlog(), / {2}- Rationale: line one\n {4}line two with two spaces\n/);
});

// The asking helper every command uses (`uxagent/ask`): on a terminal it asks; anywhere
// else it reports the question with the flag that answers it, and the command exits 3.
import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import { test } from 'node:test';
import { AnswerError, EXIT_NEEDS_ANSWER, createAsker } from '../../src/cli/ask.mjs';

const MODE = {
  id: 'mode',
  question: 'What is this folder for?',
  flag: '--mode',
  choices: [{ value: 'prototype', label: 'A prototype workspace.' }, { value: 'production', label: 'A codebase.' }],
};

// An asker on a pretend terminal: `typed` is what the person types, one line each.
function terminal(typed, options = {}) {
  const input = new PassThrough();
  const output = new PassThrough();
  let shown = '';
  output.on('data', (chunk) => { shown += chunk; });
  input.end(typed.map((line) => `${line}\n`).join(''));
  const asker = createAsker({ command: 'npx uxagent thing', input, output, interactive: true, ...options });
  return { asker, shown: () => shown };
}

const piped = (options = {}) => createAsker({ command: 'npx uxagent thing', input: new PassThrough(), output: new PassThrough(), ...options });

test('it is exported as uxagent/ask, and the exit code for "a decision is needed" is 3', async () => {
  const byName = await import('uxagent/ask');
  assert.equal(byName.createAsker, createAsker);
  assert.equal(EXIT_NEEDS_ANSWER, 3);
});

test('with no terminal, a question stays open and is reported with its flag', async () => {
  const asker = piped({ args: ['--out', 'dist'] });
  assert.equal(asker.interactive, false, 'a stream that is not a terminal is never prompted');
  assert.equal(await asker.ask(MODE), undefined);
  assert.equal(await asker.ask({ id: 'go', question: 'Overwrite 2 files?', detail: ['a.md', 'b.md'], flag: '--yes', confirm: true }), undefined);
  assert.equal(await asker.ask({ id: 'dir', question: 'Which folder?', flag: '--dir', placeholder: '<folder>' }), undefined);
  assert.deepEqual(asker.pending.map((q) => q.id), ['mode', 'go', 'dir']);

  const lines = [];
  asker.report((line) => lines.push(line));
  assert.deepEqual(lines, [
    'uxagent thing: 3 answers are needed before it can go on. Nothing was changed.',
    '',
    'Question: What is this folder for?',
    '  prototype   A prototype workspace.',
    '  production  A codebase.',
    '  Answer with: --mode <prototype|production>',
    '',
    'Question: Overwrite 2 files?',
    '  a.md',
    '  b.md',
    '  Answer with: --yes (to go ahead; leave it off to change nothing)',
    '',
    'Question: Which folder?',
    '  Answer with: --dir <folder>',
    '',
    'Then run it again with the answers:',
    '  npx uxagent thing --out dist --mode <prototype|production> --yes --dir <folder>',
    'If you are an agent, ask the user each question in plain words. Do not answer for them.',
  ]);
});

test('a label names the command in the report\'s first line, when it is not the command to run again', async () => {
  const asker = piped({ command: 'npx uxagent wrapper my-idea', label: 'uxagent wrapper', args: ['--packages', 'add'] });
  await asker.ask(MODE);
  const lines = [];
  asker.report((line) => lines.push(line));
  assert.equal(lines[0], 'uxagent wrapper: one answer is needed before it can go on. Nothing was changed.');
  assert.equal(lines.at(-2), '  npx uxagent wrapper my-idea --packages add --mode <prototype|production>');
});

test('a flag answers its question, with or without a terminal, and is checked', async () => {
  for (const asker of [piped(), terminal([]).asker]) {
    assert.equal(await asker.ask({ ...MODE, answer: 'production' }), 'production');
    assert.equal(await asker.ask({ ...MODE, answer: 'Prototype' }), 'prototype');
    assert.equal(await asker.ask({ id: 'go', question: 'Sure?', flag: '--yes', confirm: true, answer: true }), true);
    assert.equal(await asker.ask({ id: 'dir', question: 'Where?', flag: '--dir', answer: ' docs/ds ' }), 'docs/ds');
    assert.deepEqual(asker.pending, []);
    await assert.rejects(() => asker.ask({ ...MODE, answer: 'staging' }), (err) => err instanceof AnswerError && /`--mode` takes `prototype` or `production`, not `staging`\./.test(err.message));
    await assert.rejects(() => asker.ask({ id: 'dir', question: 'Where?', flag: '--dir', answer: '/etc', check: (v) => (v.startsWith('/') ? 'Not there.' : null) }), /Not there\./);
  }
});

test('on a terminal a choice is asked until it is one of the choices', async () => {
  const { asker, shown } = terminal(['', 'neither', '2']);
  assert.equal(await asker.ask(MODE), 'production');
  assert.deepEqual(asker.pending, []);
  assert.match(shown(), /What is this folder for\?\n {2}1\. prototype {3}A prototype workspace\.\n {2}2\. production {2}A codebase\.\n/);
  assert.match(shown(), /Type a number or a name: /);
  assert.equal(shown().match(/That is not one of the choices: prototype, production\./g).length, 2);
  asker.close();

  const byName = terminal(['prototype']);
  assert.equal(await byName.asker.ask(MODE), 'prototype');
  // Enter takes the fallback, when the question has one.
  const enter = terminal(['']);
  assert.equal(await enter.asker.ask({ ...MODE, fallback: 'production' }), 'production');
  assert.match(enter.shown(), /\(Enter for production\)/);
});

test('on a terminal a confirmation takes only a clear yes', async () => {
  for (const [typed, expected] of [['y', true], ['YES', true], ['n', false], ['', false], ['maybe', false]]) {
    const { asker, shown } = terminal([typed]);
    assert.equal(await asker.ask({ id: 'go', question: 'Replace 2 files?', detail: ['a.md', 'b.md'], flag: '--yes', confirm: true }), expected, typed);
    assert.match(shown(), /Replace 2 files\?\n {2}a\.md\n {2}b\.md\nGo ahead\? \[y\/N\] /);
  }
});

test('on a terminal free text is asked again until it passes the check', async () => {
  const { asker, shown } = terminal(['/abs', 'docs/ds']);
  const check = (value) => (value.startsWith('/') ? 'It must be inside the project.' : null);
  assert.equal(await asker.ask({ id: 'dir', question: 'Which folder?', flag: '--dir', placeholder: '<folder>', check }), 'docs/ds');
  assert.match(shown(), /It must be inside the project\./);
});

test('several questions in a row read one line each, and input that ends leaves the rest open', async () => {
  const { asker } = terminal(['1', 'y']);
  assert.equal(await asker.ask(MODE), 'prototype');
  assert.equal(await asker.ask({ id: 'go', question: 'Sure?', flag: '--yes', confirm: true }), true);
  // Nothing left to read: the question is reported instead of hanging.
  assert.equal(await asker.ask({ id: 'dir', question: 'Where?', flag: '--dir' }), undefined);
  assert.deepEqual(asker.pending.map((q) => q.id), ['dir']);
  asker.close();
});

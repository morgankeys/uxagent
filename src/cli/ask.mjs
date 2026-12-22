// How a uxagent command asks for a decision. Exported as `uxagent/ask`, so a script uses
// the same file from `scripts/<name>/` in the package and from a project's customized
// version of it.
//
// A command never blocks an agent on a prompt. On a terminal it asks. Anywhere else it
// prints each question with the flag that answers it, and the command exits with code 3
// (EXIT_NEEDS_ANSWER); whoever ran it asks the user and runs it again with the flags.
//
//   const asker = createAsker({ command: 'npx uxagent setup', args: argv });
//   const mode = await asker.ask({
//     id: 'mode',
//     question: 'What is this folder for?',
//     flag: '--mode',
//     choices: [{ value: 'prototype', label: '…' }, { value: 'production', label: '…' }],
//     answer: options.mode,           // the flag's value when it was given, else undefined
//   });
//   // …ask everything the run needs, before changing anything…
//   if (asker.pending.length) { asker.report(); return EXIT_NEEDS_ANSWER; }
//   asker.close();
//
// `ask()` returns the answer, or undefined when it could not be had (the question is then
// in `asker.pending`). A question is one of three kinds:
//   choices: [{ value, label }]   one of a few named answers        --flag <a|b>
//   confirm: true                 yes or no; returns true or false   --flag
//   neither                       free text, checked by `check`      --flag <placeholder>
// `label` is optional: how the report's first line names the command, when that is not
// `command` without its `npx` (a command that is run again with more words than its name).
// Node built-ins only.
import readline from 'node:readline';

export const EXIT_NEEDS_ANSWER = 3;

// An answer given with a flag that the question does not accept.
export class AnswerError extends Error {}

const usage = (q) => {
  if (q.confirm) return q.flag;
  if (q.choices) return `${q.flag} <${q.choices.map((c) => c.value).join('|')}>`;
  return `${q.flag} ${q.placeholder}`;
};

export function createAsker({ command, label = null, args = [], input = process.stdin, output = process.stdout, interactive } = {}) {
  const live = interactive ?? Boolean(input.isTTY && output.isTTY);
  const pending = [];
  let rl = null;
  let lines = null;
  let closed = false;

  // One line typed by the user, or null when the input has ended. Once the input ends,
  // readline closes, and from Node 24 on `rl.prompt()` then throws; lines it already read
  // are still waiting in the iterator, so the prompt is written by hand instead.
  const readLine = async (prompt) => {
    if (!rl) {
      rl = readline.createInterface({ input, output, terminal: Boolean(input.isTTY && output.isTTY) });
      rl.once('close', () => { closed = true; });
      lines = rl[Symbol.asyncIterator]();
    }
    if (closed) {
      output.write(prompt);
    } else {
      rl.setPrompt(prompt);
      rl.prompt();
    }
    const { value, done } = await lines.next();
    return done ? null : value.trim();
  };

  // The value an answer stands for, or an AnswerError saying what the flag takes.
  const accept = (q, given) => {
    if (q.confirm) return given === true || /^(y|yes|true)$/i.test(String(given));
    const value = String(given).trim();
    if (q.choices) {
      const choice = q.choices.find((c) => c.value === value.toLowerCase());
      if (!choice) throw new AnswerError(`\`${q.flag}\` takes ${q.choices.map((c) => `\`${c.value}\``).join(' or ')}, not \`${value}\`.`);
      return choice.value;
    }
    const problem = value ? q.check?.(value) : `\`${q.flag}\` needs a value.`;
    if (problem) throw new AnswerError(problem);
    return value;
  };

  const prompt = async (q) => {
    output.write(`\n${q.question}\n`);
    for (const line of q.detail) output.write(`  ${line}\n`);
    if (q.confirm) {
      const typed = await readLine('Go ahead? [y/N] ');
      return typed === null ? undefined : /^(y|yes)$/i.test(typed);
    }
    if (q.choices) {
      const width = Math.max(...q.choices.map((c) => c.value.length));
      q.choices.forEach((c, i) => output.write(`  ${i + 1}. ${c.value.padEnd(width)}  ${c.label ?? ''}\n`));
    }
    for (;;) {
      const hint = q.choices ? `Type a number or a name${q.fallback ? ` (Enter for ${q.fallback})` : ''}: ` : `${q.placeholder}: `;
      const typed = await readLine(hint);
      if (typed === null) return undefined;
      const value = q.choices && /^\d+$/.test(typed) ? q.choices[Number(typed) - 1]?.value ?? typed : typed || (q.choices ? q.fallback : '') || '';
      try {
        return accept(q, value);
      } catch (err) {
        if (!(err instanceof AnswerError)) throw err;
        output.write(`${q.choices ? `That is not one of the choices: ${q.choices.map((c) => c.value).join(', ')}.` : err.message}\n`);
      }
    }
  };

  // `fallback` is the choice Enter picks on a terminal. It is never taken silently: with
  // no terminal and no flag the question stays pending.
  async function ask({ id, question, detail = [], flag, choices = null, confirm = false, placeholder = '<value>', answer, fallback = null, check = null }) {
    const q = { id, question, detail, flag, choices, confirm, placeholder, fallback, check };
    if (answer !== undefined && answer !== null && answer !== false) return accept(q, answer);
    if (live) {
      const value = await prompt(q);
      if (value !== undefined) return value;
    }
    pending.push(q);
    return undefined;
  }

  // The non-terminal form: every open question, the flag that answers each, and the
  // command to run again. A skill reads the `Question:` and `Answer with:` lines.
  function report(log = console.log) {
    const n = pending.length;
    log(`${label ?? command.replace(/^npx /, '')}: ${n === 1 ? 'one answer is' : `${n} answers are`} needed before it can go on. Nothing was changed.`);
    for (const q of pending) {
      log('');
      log(`Question: ${q.question}`);
      for (const line of q.detail) log(`  ${line}`);
      if (q.choices) {
        const width = Math.max(...q.choices.map((c) => c.value.length));
        for (const c of q.choices) log(`  ${c.value.padEnd(width)}  ${c.label ?? ''}`.trimEnd());
      }
      log(`  Answer with: ${usage(q)}${q.confirm ? ' (to go ahead; leave it off to change nothing)' : ''}`);
    }
    log('');
    log('Then run it again with the answers:');
    log(`  ${[command, ...args, ...pending.map(usage)].join(' ')}`);
    log('If you are an agent, ask the user each question in plain words. Do not answer for them.');
  }

  return { ask, pending, report, interactive: live, close: () => rl?.close() };
}

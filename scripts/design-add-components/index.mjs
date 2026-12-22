// `npx uxagent design-add-components`: brings a project's existing components into the
// design-system workflow. It proposes a registry row for each component of the project's
// own that has none, and an allowlist entry for each package whose components the code
// renders, and writes only what the user accepts.
//
// The finding is the validator's: this script runs `design-validator --components-json`
// and reads its report, so there is one scan, in one place.
//
// Script contract: exports `cli(argv, io)` and returns an exit code. Imports only `node:`
// built-ins, files in this folder, `uxagent/config`, `uxagent/ask`, and `uxagent/registry`.
//   0  done, or nothing to add
//   2  the command could not run (no project, the validator failed, a name that matches
//      nothing, a registry with no table)
//   3  a decision is needed: the proposals and the flags that accept them are printed
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { AnswerError, EXIT_NEEDS_ANSWER, createAsker } from 'uxagent/ask';
import { findRoot, updateConfig } from 'uxagent/config';
import { addRows, readRegistryText, registered, writeRegistry } from './registry.mjs';

const COMMAND = 'npx uxagent design-add-components';

const HELP = `Usage: npx uxagent design-add-components [options]

Brings the project's existing components into the design-system workflow. It finds
  - the project's own components that have no row in the component registry, and
  - the packages whose components the code renders but that are not on
    \`validate.components.allow\`,
shows what it would add, and writes only what you accept. Nothing is added without a yes.

  --components <all|none|Name,Name>
                      Add registry rows for these components (a name or a file path).
  --packages <all|none|name,name>
                      Add these packages to \`validate.components.allow\`. A package family
                      such as \`@radix-ui/*\` can be named as shown, or one package of it.
  --all               The same as \`--components all --packages all\`.
  --app <name>        Look at one app only (default: every app).
  --dry-run           Show what would be written, and write nothing.
  -h, --help          Show this help.

With no terminal, the command prints the proposals and the flags that accept them, and
exits with code 3. Run it again with the flags.
`;

const PAGE_FOLDERS = /(^|\/)(routes|pages|app|views|screens|layouts)\//;

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const list = (items) => items.map((i) => `\`${i}\``).join(', ');

// The validator's report: { registry: { path, found }, allow, unregistered, packages }.
function readReport(root, app) {
  const launcher = path.join(path.dirname(fileURLToPath(import.meta.resolve('uxagent/package.json'))), 'bin', 'uxagent.mjs');
  const args = [launcher, 'design-validator', '--components-json', ...(app ? ['--app', app] : [])];
  const run = spawnSync(process.execPath, args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (run.status !== 0) return { failed: `${run.stdout}${run.stderr}`.trim() || 'it did not run' };
  try {
    return { report: JSON.parse(run.stdout) };
  } catch {
    return { failed: `its report could not be read:\n${run.stdout}${run.stderr}`.trim() };
  }
}

// Packages as allowlist entries. Two or more packages of one scope become the scope's
// family (`@radix-ui/*`); the rest are named one by one.
export function groupPackages(packages) {
  const byScope = new Map();
  for (const p of packages) {
    const scope = p.package.startsWith('@') ? p.package.split('/')[0] : null;
    if (scope) byScope.set(scope, [...(byScope.get(scope) ?? []), p]);
  }
  const entries = new Map();
  for (const p of packages) {
    const scope = p.package.startsWith('@') ? p.package.split('/')[0] : null;
    const members = scope ? byScope.get(scope) : null;
    const entry = members && members.length > 1 ? `${scope}/*` : p.package;
    const found = entries.get(entry) ?? { entry, packages: [] };
    found.packages.push(p);
    entries.set(entry, found);
  }
  return [...entries.values()].sort((a, b) => a.entry.localeCompare(b.entry));
}

// True when an allowlist entry is the word, or is a family (`@scope/*`) that holds it.
const covered = (word, allow) => allow.some((entry) => entry === word || (entry.endsWith('/*') && (word === entry || word.startsWith(entry.slice(0, -1)))));

const tokens = (value) => String(value).split(/[\s,]+/).filter(Boolean);

// The components a `--components` answer names, or { problem }.
// A name the registry already lists is not an error: running again with the same answers
// is safe, and what is already there is left alone. `known` is { names, code } of the registry.
export function pickComponents(value, proposals, known = { names: new Set(), code: new Set() }) {
  const words = tokens(value);
  if (words.length === 1 && words[0].toLowerCase() === 'all') return { picked: proposals };
  if (words.length === 1 && words[0].toLowerCase() === 'none') return { picked: [] };
  const picked = new Set();
  const unknown = [];
  for (const word of words) {
    const hits = proposals.filter((c) => c.name.toLowerCase() === word.toLowerCase() || c.file === word);
    if (hits.length) hits.forEach((h) => picked.add(h));
    else if (!known.names.has(word.toLowerCase()) && !known.code.has(word)) unknown.push(word);
  }
  if (unknown.length) {
    return { problem: `${list(unknown)} ${unknown.length === 1 ? 'is' : 'are'} not in the proposed components. They are: ${list([...new Set(proposals.map((c) => c.name))])}.` };
  }
  return { picked: proposals.filter((c) => picked.has(c)) };
}

// The allowlist entries a `--packages` answer names, or { problem }.
// `allow` is the allowlist now: a package it covers is not an error either.
export function pickPackages(value, groups, allow = []) {
  const words = tokens(value);
  if (words.length === 1 && words[0].toLowerCase() === 'all') return { picked: groups.map((g) => g.entry) };
  if (words.length === 1 && words[0].toLowerCase() === 'none') return { picked: [] };
  const picked = new Set();
  const unknown = [];
  for (const word of words) {
    const group = groups.find((g) => g.entry === word);
    const member = groups.flatMap((g) => g.packages).find((p) => p.package === word);
    if (group) picked.add(group.entry);
    else if (member) picked.add(member.package);
    else if (!covered(word, allow)) unknown.push(word);
  }
  if (unknown.length) {
    const known = [...groups.map((g) => g.entry), ...groups.filter((g) => g.entry.endsWith('/*')).flatMap((g) => g.packages.map((p) => p.package))];
    return { problem: `${list(unknown)} ${unknown.length === 1 ? 'is' : 'are'} not in the proposed packages. They are: ${list(known)}.` };
  }
  return { picked: [...picked] };
}

function printProposals(report, groups, say) {
  const { unregistered } = report;
  if (unregistered.length) {
    say(`${plural(unregistered.length, 'component')} of this project ${unregistered.length === 1 ? 'has' : 'have'} no row in ${report.registry.path}${report.registry.found ? '' : ' (there is no registry yet; it would be created)'}:`);
    const width = Math.max(...unregistered.map((c) => c.name.length));
    for (const c of unregistered) {
      say(`  ${c.name.padEnd(width)}  ${c.file}${PAGE_FOLDERS.test(c.file) ? '   (in a pages or routes folder: a page, or a component?)' : ''}`);
    }
    const dupes = [...new Set(unregistered.map((c) => c.name))].filter((n) => unregistered.filter((c) => c.name === n).length > 1);
    if (dupes.length) say(`  ${list(dupes)} ${dupes.length === 1 ? 'is' : 'are'} the name of more than one file; name the file to pick one.`);
  }
  if (groups.length) {
    say(`${unregistered.length ? '\n' : ''}${plural(report.packages.length, 'package')} render${report.packages.length === 1 ? 's' : ''} components and ${report.packages.length === 1 ? 'is' : 'are'} not on validate.components.allow:`);
    for (const g of groups) {
      const detail = (p) => `${p.components.join(', ')}  (${plural(p.files.length, 'file')})`;
      if (!g.entry.endsWith('/*')) {
        say(`  ${g.entry}: ${detail(g.packages[0])}`);
        continue;
      }
      say(`  ${g.entry}  (a family)`);
      for (const p of g.packages) say(`      ${p.package}: ${detail(p)}`);
    }
  }
}

// `io` is for tests: { cwd, out(line), err(line), interactive, input, output }.
export async function cli(argv = [], io = {}) {
  const say = io.out ?? ((s) => console.log(s));
  const warn = io.err ?? ((s) => console.error(s));
  let args;
  try {
    args = parseArgs({
      args: argv,
      options: {
        components: { type: 'string' },
        packages: { type: 'string' },
        all: { type: 'boolean' },
        app: { type: 'string' },
        'dry-run': { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (err) {
    warn(`design-add-components: ${err.message}\nRun \`npx uxagent design-add-components --help\` for the options.`);
    return 2;
  }
  const v = args.values;
  if (v.help) {
    say(HELP);
    return 0;
  }

  const cwd = path.resolve(io.cwd ?? process.cwd());
  const root = findRoot(cwd);
  if (!root) {
    warn('design-add-components: No .uxagent/config.json found here or in a parent folder. Run `npx uxagent setup` first.');
    return 2;
  }
  const found = readReport(root, v.app);
  if (found.failed) {
    warn(`design-add-components: the validator's component scan failed:\n${found.failed}`);
    return 2;
  }
  const { report } = found;
  const groups = groupPackages(report.packages);
  const registryFile = path.join(root, report.registry.path);
  const known = registered(readRegistryText(registryFile));

  if (!report.unregistered.length && !groups.length) {
    say(`design-add-components: nothing to add. Every component of this project has a row in ${report.registry.path}, and no package renders components that are not on validate.components.allow.`);
    return 0;
  }
  printProposals(report, groups, say);

  // Ask everything before writing anything.
  const asker = createAsker({
    command: COMMAND,
    args: argv.filter((a) => a !== '--dry-run'),
    input: io.input,
    output: io.output,
    interactive: io.interactive,
  });
  let components = [];
  let entries = [];
  try {
    if (report.unregistered.length) {
      const answer = await asker.ask({
        id: 'components',
        question: 'Which of these components get a registry row?',
        detail: ['Say `all`, `none`, or the names (or file paths) to add, separated by commas.'],
        flag: '--components',
        placeholder: '<all|none|Name,Name>',
        answer: v.components ?? (v.all ? 'all' : undefined),
        check: (value) => pickComponents(value, report.unregistered, known).problem,
      });
      if (answer !== undefined) components = pickComponents(answer, report.unregistered, known).picked;
    }
    if (groups.length) {
      const answer = await asker.ask({
        id: 'packages',
        question: 'Which of these packages do you mean to keep using (added to validate.components.allow)?',
        detail: ['Say `all`, `none`, or the entries to add, separated by commas. Leave out a package you would rather replace with a component of this project.'],
        flag: '--packages',
        placeholder: '<all|none|name,name>',
        answer: v.packages ?? (v.all ? 'all' : undefined),
        check: (value) => pickPackages(value, groups, report.allow).problem,
      });
      if (answer !== undefined) entries = pickPackages(answer, groups, report.allow).picked;
    }
  } catch (err) {
    if (!(err instanceof AnswerError)) throw err;
    warn(`design-add-components: ${err.message}`);
    return 2;
  } finally {
    // Also after a bad answer: a prompt that was answered leaves the terminal open, and
    // the command would never end.
    asker.close();
  }
  if (asker.pending.length) {
    asker.report(say);
    return EXIT_NEEDS_ANSWER;
  }

  const dry = Boolean(v['dry-run']);
  const would = dry ? 'Would add' : 'Added';
  let wrote = false;

  if (components.length) {
    const result = addRows(readRegistryText(registryFile), components);
    if (result.problem) {
      warn(`design-add-components: ${report.registry.path} was left alone: ${result.problem}`);
      return 2;
    }
    if (result.text !== null) {
      if (!dry) writeRegistry(registryFile, result.text);
      wrote = true;
      say(`${result.created ? (dry ? 'Would create' : 'Created') : would} ${plural(result.added.length, 'row')} in ${report.registry.path}: ${result.added.map((c) => c.name).join(', ')}.`);
      say('  Each row has the name and the code path. The Figma column holds the registry\'s placeholder until a node link is known.');
    }
    if (result.skipped.length) say(`Already in the registry, left as they are: ${result.skipped.map((c) => c.name).join(', ')}.`);
    // The registry lists a component by its name, so two files with one name share a row.
    for (const c of result.sameName) say(`More than one file is named ${c.name}. The row is for ${c.kept}; ${c.file} ${dry ? 'would get' : 'got'} no row.`);
    if (result.sameName.length) say('  If they are one component, add the other path to the row\'s Code cell. If they are two, give one of them another name.');
  }

  if (entries.length) {
    const fresh = entries.filter((e) => !report.allow.includes(e));
    if (fresh.length) {
      if (!dry) {
        updateConfig(root, (raw) => {
          raw.validate ??= {};
          raw.validate.components ??= {};
          const now = raw.validate.components.allow;
          const allow = Array.isArray(now) ? now : now ? [now] : [];
          for (const e of fresh) if (!allow.includes(e)) allow.push(e);
          raw.validate.components.allow = allow;
        });
      }
      wrote = true;
      say(`${would} to validate.components.allow in .uxagent/config.json: ${fresh.join(', ')}.`);
    }
  }

  if (dry) {
    say(wrote ? 'This was a dry run. Nothing was written.' : 'Nothing would change.');
    return 0;
  }
  if (!wrote) {
    say('Nothing was added.');
    if (report.unregistered.length || groups.length) say('What you left out is still reported by `npx uxagent design-validator`.');
    return 0;
  }
  say('Next: run `npx uxagent design-validator`. Components that now have a row, and packages now on the allowlist, are no longer reported.');
  return 0;
}

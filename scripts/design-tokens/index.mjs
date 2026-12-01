// `npx uxagent design-tokens`: turns Figma variable exports into CSS custom properties and
// a token manifest, with no agent involved. `design-tokens review` lists the token
// references that changed since a git ref.
//
// Script contract: exports `cli(argv)` and returns an exit code. Imports only `node:`
// built-ins and files in this folder.
//   0  done
//   1  the build failed: the export has problems, or the alpha guard caught a token
//   2  the command could not run: bad options, missing inputs, a file it will not overwrite
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { PipelineError, run } from './build.mjs';
import { review } from './review.mjs';
import { ZipError } from './zip.mjs';

// TODO(WP3): take these from loadConfig() (`uxagent/config`) once config v2 lands:
// paths.designSystem for the folders, validate.manifest for the manifest,
// validate.tokenFiles for the CSS, and the usage map's namespace. Options still win.
export const DEFAULTS = {
  tokens: 'design-system/tokens',
  out: 'design-system/tokens/tokens.css',
  manifest: 'design-system/tokens/manifest.json',
  usageMap: 'design-system/token-usage.json',
  guidelines: 'design-system/guidelines',
  since: 'main',
};

const HELP = `Usage: uxagent design-tokens [options]
       uxagent design-tokens review [--since <ref>] [--json] [options]

Turns the Figma variable exports in the tokens folder into CSS custom properties and a
token manifest.

  1. Unpacks each .zip into unpacked/<collection>/ (one folder per collection).
  2. Writes every variable as --<namespace>-<name>. Each collection's default mode goes
     under :root; its other modes go under [data-<namespace>-<collection>="<mode>"].
  3. Writes the token manifest the design validator reads.
  4. Checks that every translucent colour kept its alpha, and fails if one did not.

Options:
  --tokens <dir>        Folder with the export zips (default: ${DEFAULTS.tokens})
  --out <file>          Generated CSS (default: ${DEFAULTS.out})
  --manifest <file>     Token manifest (default: ${DEFAULTS.manifest})
  --namespace <name>    Token prefix, without dashes (default: \`namespace\` in
                        ${DEFAULTS.usageMap})
  --default-mode <collection>=<mode>
                        Which mode goes under :root for a collection with several
                        modes. Repeatable. Without it: Default, Mode 1, Light, Baseline,
                        or Base, else the first mode alphabetically.
  -h, --help            Show this help.

review lists the token references to re-check after a change: references in rule
blocks the change touched, and every reference to a token whose value, scopes,
description, alias, usage-map group, or guideline changed.
  --since <ref>         Compare with this branch, tag, or commit (default: ${DEFAULTS.since}).
                        Uncommitted changes are included.
  --json                Print the result as JSON.
`;

function parse(argv) {
  return parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      tokens: { type: 'string' },
      out: { type: 'string' },
      manifest: { type: 'string' },
      namespace: { type: 'string' },
      'default-mode': { type: 'string', multiple: true },
      since: { type: 'string' },
      json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
}

function resolveNamespace(given, usageMapPath, rel) {
  if (given !== undefined) {
    const ns = given.replace(/^-+|-+$/g, '');
    if (!/^[A-Za-z][A-Za-z0-9-]*$/.test(ns)) throw new PipelineError(`--namespace ${given} is not a usable CSS name. Use letters, digits, and dashes, e.g. ds.`, 2);
    return ns;
  }
  let ns;
  try {
    ns = JSON.parse(fs.readFileSync(usageMapPath, 'utf8')).namespace;
  } catch {
    ns = undefined;
  }
  if (!ns || String(ns).includes('<')) {
    throw new PipelineError(
      `No token namespace. Pass --namespace <name> (the prefix every variable gets, e.g. ds for --ds-color-primary), or record it as \`namespace\` in ${rel(usageMapPath)}.`,
      2,
    );
  }
  return resolveNamespace(String(ns), usageMapPath, rel);
}

// `io` is for tests: { cwd, out(line), err(line), formatColorFn }.
export async function cli(argv = [], io = {}) {
  const root = path.resolve(io.cwd ?? process.cwd());
  const say = io.out ?? ((s) => console.log(s));
  const warn = io.err ?? ((s) => console.error(s));
  const rel = (p) => path.relative(root, p).split(path.sep).join('/') || '.';

  let args;
  try {
    args = parse(argv);
  } catch (err) {
    warn(`design-tokens: ${err.message}\nRun \`npx uxagent design-tokens --help\` for the options.`);
    return 2;
  }
  const { values: v, positionals } = args;
  if (v.help) {
    say(HELP);
    return 0;
  }
  const sub = positionals[0];
  if (positionals.length > 1 || (sub && sub !== 'review')) {
    warn(`design-tokens: unknown argument \`${positionals.join(' ')}\`. The only subcommand is \`review\`.`);
    return 2;
  }

  const abs = (p) => path.resolve(root, p);
  const opts = {
    root,
    tokens: abs(v.tokens ?? DEFAULTS.tokens),
    out: abs(v.out ?? DEFAULTS.out),
    manifest: abs(v.manifest ?? DEFAULTS.manifest),
  };

  try {
    opts.namespace = resolveNamespace(v.namespace, abs(DEFAULTS.usageMap), rel);
    if (sub === 'review') return doReview(opts, v, { say, rel, abs });

    const defaultModes = {};
    for (const pair of v['default-mode'] ?? []) {
      const i = pair.indexOf('=');
      if (i < 1) throw new PipelineError(`--default-mode ${pair} should look like <collection>=<mode>, e.g. Color=Light.`, 2);
      defaultModes[pair.slice(0, i)] = pair.slice(i + 1);
    }
    const report = run({ ...opts, defaultModes, formatColorFn: io.formatColorFn });
    return printBuild(report, { say, warn });
  } catch (err) {
    if (err instanceof PipelineError || err instanceof ZipError) {
      warn(`design-tokens: ${err.message}`);
      for (const p of err.problems ?? []) warn(`  - ${p}`);
      if (err.problems) warn('\nFix these in the Figma library, export again, and rerun.');
      // A damaged zip is a problem with the export, like any other: exit 1.
      return err instanceof ZipError ? 1 : err.code;
    }
    throw err;
  }
}

function printBuild(r, { say, warn }) {
  for (const u of r.unpacked) say(`Unpacked ${u.zip} into ${u.folder}/ (${u.files.length} mode file${u.files.length === 1 ? '' : 's'}).`);
  if (!r.unpacked.length) say(`No zips in ${r.tokensDir}/; building from ${r.tokensDir}/unpacked/ as it is.`);
  for (const c of r.collections) {
    const others = c.others.map((o) => `${o.mode} under ${o.selector}`).join(', ');
    say(`  ${c.collection}: ${c.modes.length === 1 ? `one mode (${c.default})` : `${c.default} under :root; ${others}`}`);
  }
  say(`Wrote ${r.out}: ${r.variables} variables.`);
  say(`Wrote ${r.manifest}: type, collection, scopes, description, and alias for each variable.`);
  if (r.skipped.length) {
    const types = [...new Set(r.skipped.map((s) => s.type))].join(', ');
    say(`Skipped ${r.skipped.length} variable${r.skipped.length === 1 ? '' : 's'} of a type CSS does not use (${types}), e.g. ${r.skipped[0].name}.`);
  }

  if (r.alphaFailures.length) {
    warn(`\nAlpha check FAILED: ${r.alphaFailures.length} translucent colour${r.alphaFailures.length === 1 ? '' : 's'} lost the alpha channel in ${r.out}:`);
    for (const f of r.alphaFailures) warn(`  - ${f.name} (${f.collection}, ${f.mode}): alpha ${f.expected} in the export, written as ${f.found}`);
    warn('\nThe colour transform is dropping alpha (see "the alpha gotcha" in the design-tokens skill).');
    warn(`Do not commit ${r.out}. Fix the transform so these come out as rgb(r g b / a), then run this again.`);
    return 1;
  }
  say(`Alpha check passed: all ${r.translucent} translucent colours keep their alpha.`);
  say('');
  say('Next:');
  say(`  1. Read the token changes: git diff -- ${r.tokensDir}/unpacked/`);
  say('     Look for removed or renamed tokens, changed values, and changed scopes or descriptions.');
  say('  2. List the token uses to re-check: npx uxagent design-tokens review');
  say('  3. Run the project build, then: npx uxagent design-validator');
  say('  4. Commit the regeneration on its own branch (tokens/<slug>).');
  return 0;
}

function doReview(opts, v, { say, rel, abs }) {
  const r = review({
    root: opts.root,
    tokens: opts.tokens,
    namespace: opts.namespace,
    since: v.since ?? DEFAULTS.since,
    usageMap: abs(DEFAULTS.usageMap),
    guidelines: abs(DEFAULTS.guidelines),
    exclude: [opts.out, opts.manifest],
  });
  if (v.json) {
    say(JSON.stringify(r, null, 2));
    return 0;
  }
  const changed = Object.entries(r.changes);
  say(`Token review scope: changes since ${r.since} (${r.base.slice(0, 7)}), uncommitted changes included.`);
  say(`Scanned ${r.filesScanned} source files with ${r.totalReferences} token references.`);
  if (!changed.length && !r.changedUses.length) {
    say('\nNo token, usage-map, guideline, or token-use changes in scope. Nothing to review.');
    return 0;
  }
  if (changed.length) {
    say(`\nTokens whose meaning changed (${changed.length}):`);
    for (const [name, why] of changed.sort(([a], [b]) => a.localeCompare(b))) say(`  ${name}: ${why.join('; ')}`);
  }
  if (r.removedButUsed.length) {
    say(`\nRemoved tokens still in use (these break): ${r.removedButUsed.join(', ')}`);
  }
  if (r.changedTokenUses.length) {
    say(`\nUses of those tokens (${r.changedTokenUses.length}):`);
    for (const u of r.changedTokenUses) say(`  ${u.file}:${u.line}  ${u.token}`);
  }
  if (r.changedUses.length) {
    say(`\nToken uses in changed rule blocks and markup (${r.changedUses.length}):`);
    for (const u of r.changedUses) say(`  ${u.file}:${u.line}  ${u.token}`);
  }
  say('\nNext: check each use against what the token is for (the token usage review skill does this),');
  say('fix clear misuse, and record the rest in design-system/token-usage-review.md.');
  return 0;
}

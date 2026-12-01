// `npx uxagent design-tokens`: turns Figma variable exports into CSS custom properties and
// a token manifest, with no agent involved. `design-tokens review` lists the token
// references that changed since a git ref. `design-tokens rename-namespace` carries a
// change of namespace through the code.
//
// Script contract: exports `cli(argv)` and returns an exit code. Imports only `node:`
// built-ins and files in this folder.
//   0  done
//   1  the build failed: the export has problems, or the alpha guard caught a token
//   2  the command could not run: bad options or settings, missing inputs, a file it
//      will not overwrite
import path from 'node:path';
import { parseArgs } from 'node:util';
import { run } from './build.mjs';
import { PipelineError } from './errors.mjs';
import { review } from './review.mjs';
import { renameNamespace } from './rename.mjs';
import { checkNamespace, normalizeSettings, readSettings } from './settings.mjs';
import { DEFAULT_NAMESPACE } from './tokens.mjs';
import { ZipError } from './zip.mjs';

// TODO(WP3): take these from loadConfig() (`uxagent/config`) once config v2 lands:
// paths.designSystem for the folders, validate.manifest for the manifest,
// validate.tokenFiles for the CSS. Options still win.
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
       uxagent design-tokens rename-namespace --from <old> --to <new> [--dry-run] <folder>...

Turns the Figma variable exports in the tokens folder into CSS custom properties and a
token manifest.

  1. Unpacks each .zip into unpacked/<collection>/ (one folder per collection).
  2. Writes every variable as --<namespace>-<name>. A variable's web name from Figma (its
     code syntax) is used when it has one, with the export's own prefix replaced by the
     namespace; other names come from the variable's path. Each collection's default mode
     goes under :root; its other modes go under [data-<namespace>-<collection>="<mode>"],
     or where the settings put them.
  3. Writes the token manifest the design validator reads.
  4. Checks that every translucent colour kept its alpha, and fails if one did not.

Options:
  --tokens <dir>        Folder with the export zips (default: ${DEFAULTS.tokens})
  --out <file>          Generated CSS (default: ${DEFAULTS.out})
  --manifest <file>     Token manifest (default: ${DEFAULTS.manifest})
  --namespace <name>    Token prefix, without dashes (default: \`namespace\` in the
                        settings, else ${DEFAULT_NAMESPACE})
  --settings <file>     JSON settings: namespace, web names, and per collection a
                        prefix, groups to drop, variables to exclude, the default mode,
                        and where each mode goes (a selector or a media query).
  --default-mode <collection>=<mode>
                        Which mode goes under :root for a collection with several
                        modes. Repeatable; wins over the settings. Without either:
                        Default, Mode 1, Light, Baseline, or Base, else the first mode
                        alphabetically.
  -h, --help            Show this help.

review lists the token references to re-check after a change: references in rule
blocks the change touched, and every reference to a token whose value, scopes,
description, alias, usage-map group, or guideline changed.
  --since <ref>         Compare with this branch, tag, or commit (default: ${DEFAULTS.since}).
                        Uncommitted changes are included.
  --json                Print the result as JSON.

rename-namespace rewrites --<old>- to --<new>- in every text file under the folders
given, for use after changing the namespace. Only whole custom-property names with
exactly that prefix change. Generated token files are skipped: rerun the build for those.
  --from <old>  --to <new>
  --dry-run             List what would change, and change nothing.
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
      settings: { type: 'string' },
      'default-mode': { type: 'string', multiple: true },
      since: { type: 'string' },
      json: { type: 'boolean' },
      from: { type: 'string' },
      to: { type: 'string' },
      'dry-run': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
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
  const [sub, ...rest] = positionals;
  const known = ['review', 'rename-namespace'];
  if ((sub && !known.includes(sub)) || (sub === 'review' && rest.length)) {
    warn(`design-tokens: unknown argument \`${positionals.join(' ')}\`. The subcommands are ${known.join(' and ')}.`);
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
    if (sub === 'rename-namespace') return doRename(opts, v, rest, { say, abs });

    // TODO(WP3): the settings come from the config's `tokens` key; --settings stays as
    // the way to try other settings by hand.
    const settings = v.settings ? readSettings(abs(v.settings), rel) : normalizeSettings({});
    opts.settings = settings;
    opts.namespace = v.namespace !== undefined ? checkNamespace(v.namespace) : settings.namespace ?? DEFAULT_NAMESPACE;
    if (sub === 'review') return doReview(opts, v, { say, abs });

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
      if (err.problems) warn('\nFix these in the Figma library (or in the settings), export again, and rerun.');
      // A damaged zip is a problem with the export, like any other: exit 1.
      return err instanceof ZipError ? 1 : err.code;
    }
    throw err;
  }
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function printBuild(r, { say, warn }) {
  for (const u of r.unpacked) say(`Unpacked ${u.zip} into ${u.folder}/ (${plural(u.files.length, 'mode file')}).`);
  if (!r.unpacked.length) say(`No zips in ${r.tokensDir}/; building from ${r.tokensDir}/unpacked/ as it is.`);
  for (const c of r.collections) {
    const also = c.alsoDefault.length ? ` and ${c.alsoDefault.join(', ')}` : '';
    const others = c.others.map((o) => (o.where.length ? `${o.mode} under ${o.where.join(', ')}` : `${o.mode} not written`)).join('; ');
    say(`  ${c.collection}: ${c.modes.length === 1 ? `one mode (${c.default})${also ? `, under :root${also}` : ''}` : `${c.default} under :root${also}; ${others}`}`);
  }
  say(`Wrote ${r.out}: ${r.variables} variables, each starting --${r.namespace}-.`);
  if (r.named.web) {
    const swap = r.webPrefix.prefix === r.namespace ? '' : r.webPrefix.prefix ? `, with the export's prefix \`${r.webPrefix.prefix}\` replaced by \`${r.namespace}\`${r.webPrefix.how === 'found' ? ' (found from the names; set webNamePrefix in the settings if that is wrong)' : ''}` : '';
    say(`  ${r.named.web} named from the web name Figma declares${swap}; ${r.named.derived} from their path.`);
  }
  if (r.aliases.reference || r.aliases.aliasData) say(`  ${r.aliases.reference + r.aliases.aliasData} written as var() aliases (${r.aliases.reference} by reference, ${r.aliases.aliasData} from Figma's alias data).`);
  if (r.aliases.literal.length) {
    const targets = [...new Set(r.aliases.literal.map((a) => a.target.split('/')[0]))].join(', ');
    say(`  ${r.aliases.literal.length} alias the collection${targets.includes(',') ? 's' : ''} ${targets}, which ${targets.includes(',') ? 'are' : 'is'} not in the export; written as their values. Export ${targets.includes(',') ? 'those' : 'it'} too to keep the link.`);
  }
  if (r.hidden) say(`  ${r.hidden} hidden from publishing in Figma: written, and marked hidden in the manifest.`);
  if (r.excluded.length) say(`  ${r.excluded.length} left out by the settings, e.g. ${r.excluded[0].collection}/${r.excluded[0].name}.`);
  for (const n of r.notes) say(`  Note: ${n}`);
  say(`Wrote ${r.manifest}: type, collection, scopes, description, and alias for each variable.`);
  if (r.skipped.length) {
    const types = [...new Set(r.skipped.map((s) => s.type))].join(', ');
    say(`Skipped ${plural(r.skipped.length, 'variable')} of a type CSS does not use (${types}), e.g. ${r.skipped[0].name}.`);
  }

  if (r.alphaFailures.length) {
    warn(`\nAlpha check FAILED: ${plural(r.alphaFailures.length, 'translucent colour')} lost the alpha channel in ${r.out}:`);
    for (const f of r.alphaFailures) warn(`  - ${f.name} (${f.collection}, ${f.mode}) under ${f.where}: alpha ${f.expected} in the export, written as ${f.found}`);
    warn('\nThe colour transform is dropping alpha (see "the alpha gotcha" in the design-tokens skill).');
    warn(`Do not commit ${r.out}. Fix the transform so these come out as rgb(r g b / a), then run this again.`);
    return 1;
  }
  say(`Alpha check passed: all ${r.translucent} translucent colours keep their alpha.`);
  if (r.previousNamespace) {
    warn(`\nThe namespace changed: ${r.out} was written with --${r.previousNamespace}-, and is now written with --${r.namespace}-.`);
    warn(`Code that uses var(--${r.previousNamespace}-...) is now broken. To carry the change through, run:`);
    warn(`  npx uxagent design-tokens rename-namespace --from ${r.previousNamespace} --to ${r.namespace} --dry-run <source folders>`);
    warn(`then again without --dry-run, and set \`namespace\` in ${DEFAULTS.usageMap} to ${r.namespace}.`);
  }
  say('');
  say('Next:');
  say(`  1. Read the token changes: git diff -- ${r.tokensDir}/unpacked/`);
  say('     Look for removed or renamed tokens, changed values, and changed scopes or descriptions.');
  say('  2. List the token uses to re-check: npx uxagent design-tokens review');
  say('  3. Run the project build, then: npx uxagent design-validator');
  say('  4. Commit the regeneration on its own branch (tokens/<slug>).');
  return 0;
}

function doRename(opts, v, folders, { say, abs }) {
  if (!v.from || !v.to) throw new PipelineError('rename-namespace needs --from <old> and --to <new>.', 2);
  const from = checkNamespace(v.from, '--from');
  const to = checkNamespace(v.to, '--to');
  // TODO(WP3): default the folders to the source folders loadConfig() lists.
  const r = renameNamespace({ root: opts.root, from, to, folders: folders.map(abs), skip: [opts.out, opts.manifest], dryRun: Boolean(v['dry-run']) });
  const verb = v['dry-run'] ? 'Would change' : 'Changed';
  for (const c of r.changed) say(`  ${c.file}: ${c.count}`);
  say(`${verb} ${plural(r.total, 'name')} from --${from}- to --${to}- in ${plural(r.changed.length, 'file')} (${r.scanned} scanned).`);
  if (v['dry-run']) say('Nothing was written. Run again without --dry-run to make these changes.');
  else if (r.total) {
    say('');
    say('Next:');
    say(`  1. Rebuild the tokens with the namespace ${to}: npx uxagent design-tokens --namespace ${to}`);
    say(`  2. Set \`namespace\` in ${DEFAULTS.usageMap} to ${to}, then run npx uxagent design-validator.`);
    say('  3. Review the diff and commit it with the regeneration.');
  }
  return 0;
}

function doReview(opts, v, { say, abs }) {
  const r = review({
    root: opts.root,
    tokens: opts.tokens,
    namespace: opts.namespace,
    settings: opts.settings,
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

// `npx uxagent design-tokens`: turns Figma variable exports into CSS custom properties and
// a token manifest, with no agent involved. `design-tokens review` lists the token
// references that changed since a git ref. `design-tokens rename-namespace` carries a
// change of namespace through the code.
//
// Script contract: exports `cli(argv)` and returns an exit code. Imports only `node:`
// built-ins, files in this folder, and `uxagent/config`.
//   0  done
//   1  the build failed: the export has problems, or the alpha guard caught a token
//   2  the command could not run: bad options or settings, missing inputs, a file it
//      will not overwrite
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ConfigError, findRoot, loadConfig } from 'uxagent/config';
import { check, run } from './build.mjs';
import { PipelineError } from './errors.mjs';
import { LARGE, mark, readLog, review, serializeLog } from './review.mjs';
import { renameNamespace } from './rename.mjs';
import { checkNamespace, normalizeSettings, readSettings } from './settings.mjs';
import { readStyles } from './styles.mjs';
import { DEFAULT_NAMESPACE } from './tokens.mjs';
import { ZipError } from './zip.mjs';

// What the script uses outside a project (no `.uxagent/config.json`), so it still works
// from options alone. In a project every one of these comes from the config instead:
// `paths.tokens`, `tokens.css`, `validate.manifest`, `paths.usageMap`, `paths.guidelines`.
// Options win over both.
export const DEFAULTS = {
  tokens: 'design-system/tokens',
  out: 'design-system/tokens/tokens.css',
  manifest: 'design-system/tokens/manifest.json',
  styles: 'design-system/tokens/styles.json',
  usageMap: 'design-system/token-usage.json',
  guidelines: 'design-system/guidelines',
  reviewLog: '.uxagent/token-review-log.json',
};

const HELP = `Usage: npx uxagent design-tokens [options]
           npx uxagent design-tokens review [files or folders...] [--since <ref> | --full | --unchecked]
                                            [--mark] [--status] [--json]
           npx uxagent design-tokens rename-namespace --from <old> --to <new> [--dry-run] <folder>...

Turns the Figma variable exports in the tokens folder into CSS custom properties and a
token manifest.

  1. Unpacks each .zip into unpacked/<collection>/ (one folder per collection).
  2. Writes every variable as --<namespace>-<name>. A variable's web name from Figma (its
     code syntax) is used when it has one, with the export's own prefix replaced by the
     namespace; other names come from the variable's path. Each collection's default mode
     goes under :root; its other modes go under [data-<namespace>-<collection>="<mode>"],
     or where the settings put them.
  3. Writes the token manifest the design validator reads.
  4. Writes a utility class per compound style in tokens/styles.json (if there is one),
     .<namespace>-<style>, setting each of the style's properties from its token.
  5. Checks that every translucent colour kept its alpha, and fails if one did not.

With \`tokens.engine\` "tailwind" (the shadcn starter), the file is theme.css, and:
  - The collection named Tailwind mirrors Tailwind's own theme. It is not written, and a
    variable that aliases it is written as a literal value, so updating Tailwind never
    changes the theme: shadcn's own value where the variable still has it, otherwise
    Tailwind's from the mapping that ships with uxagent (Tailwind/color/blue/600 is
    oklch(54.6% 0.245 262.881), spacing/4 is 1rem). A value that differs in Figma from
    the mapping's is reported; an installed tailwindcss that differs is only noted.
  - Every variable is written under the namespace, and a bridge in @theme inline gives
    Tailwind's names to the ones in its theme, for utilities:
    --color-primary: var(--<namespace>-color-primary). Nothing gets a bare name:
    shadcn's own (--primary, --radius) are not written.
  - Compound styles become Tailwind utilities (@utility).

Options:
Every default below comes from .uxagent/config.json when the project has one (the
folder from \`paths\`, \`tokens.css\`, \`validate.manifest\`, \`tokens.namespace\`, and the
other keys under \`tokens\`). An option wins over the config. The values shown are what
is used without a config.

  --tokens <dir>        Folder with the export zips (default: ${DEFAULTS.tokens})
  --out <file>          Generated CSS (default: ${DEFAULTS.out})
  --manifest <file>     Token manifest (default: ${DEFAULTS.manifest})
  --namespace <name>    Token prefix, without dashes (default: \`tokens.namespace\`,
                        else ${DEFAULT_NAMESPACE}). Set it in the config so the validator agrees.
  --settings <file>     JSON settings in place of the ones under \`tokens\` in the
                        config: namespace, web names, and per collection a prefix,
                        groups to drop, variables to exclude, the default mode, and
                        where each mode goes (a selector or a media query).
  --default-mode <collection>=<mode>
                        Which mode goes under :root for a collection with several
                        modes. Repeatable; wins over the settings. Without either:
                        Default, Mode 1, Light, Baseline, or Base, else the first mode
                        alphabetically.
  --check               Build in memory and write nothing: say whether the CSS file is
                        what the export makes, and, with the Tailwind engine, whether
                        each Tailwind variable the design system points to has the same
                        value in Figma as in uxagent's mapping of Tailwind. Exits 1
                        when not. An installed tailwindcss whose values differ from
                        the mapping's is noted, and passes. The design validator
                        runs it.
  --json                With --check: print the result as JSON.
  --tailwind-dir <dir> Look for tailwindcss from this folder instead of the project
                        root, e.g. an app's folder in a monorepo.
  -h, --help            Show this help.

review lists the token references to check, for the token usage review to judge, and
keeps the log of what has been checked. With no options it covers the uncommitted
changes, or the last commit when there are none: references in the rule blocks the
change touched, and every reference to a token whose value, scopes, description, alias,
usage-map group, or guideline changed. For a file the log knows, it lists what changed
since that file's last check.
  <files or folders>    Keep to these. With --full, every reference in them.
  --since <ref>         Changes since this branch, tag, or commit, uncommitted changes
                        included.
  --full                Every token reference, changed or not.
  --unchecked           What the log says is owed: files never checked, files changed
                        since their last check, and files that use a token whose
                        meaning changed since.
  --mark                Record the files this run covers as checked, as they stand now.
                        Run it with the same options, after the review. A file listed
                        only in part and never checked in full is not recorded.
  --status              Show the log and list nothing: which files are checked, changed
                        since, or never checked.
  --json                Print the result as JSON.
The log is ${DEFAULTS.reviewLog}. Commit it, so everyone shares it.

rename-namespace rewrites --<old>- to --<new>- in every text file under the folders
given, for use after changing the namespace. With no folders it covers each app's folder
and the design-system and UX folders, so guidelines, the deviations backlog, and review
findings follow the code. Only whole custom-property names with exactly that prefix
change. The token folder and the export folder are skipped: rebuild the tokens and
export again for those. The rebuild also renames the mode attributes
(data-<old>-<collection>) and the style classes (<old>-<style>); uses of those are
listed, not rewritten, for you to change by hand.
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
      full: { type: 'boolean' },
      unchecked: { type: 'boolean' },
      mark: { type: 'boolean' },
      status: { type: 'boolean' },
      json: { type: 'boolean' },
      from: { type: 'string' },
      to: { type: 'string' },
      'dry-run': { type: 'boolean' },
      check: { type: 'boolean' },
      'tailwind-dir': { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });
}

// `io` is for tests: { cwd, out(line), err(line), formatColorFn }.
export async function cli(argv = [], io = {}) {
  const say = io.out ?? ((s) => console.log(s));
  const warn = io.err ?? ((s) => console.error(s));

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
  if (sub && !known.includes(sub)) {
    warn(`design-tokens: unknown argument \`${positionals.join(' ')}\`. The subcommands are ${known.join(' and ')}.`);
    return 2;
  }

  // The project is the nearest folder with .uxagent/config.json. Without one the script
  // works from options and the DEFAULTS alone.
  const cwd = path.resolve(io.cwd ?? process.cwd());
  let config = null;
  try {
    const found = findRoot(cwd);
    if (found) config = loadConfig({ root: found });
  } catch (err) {
    if (!(err instanceof ConfigError)) throw err;
    warn(`design-tokens: ${err.message}`);
    return 2;
  }
  const root = config?.root ?? cwd;
  const rel = (p) => path.relative(root, p).split(path.sep).join('/') || '.';
  // Option paths are relative to where the command runs; config paths to the project root.
  const abs = (p) => path.resolve(cwd, p);
  const fromConfig = (configured, fallback) => (config ? config.abs(configured) : path.resolve(root, fallback));
  const opts = {
    root,
    tokens: v.tokens ? abs(v.tokens) : fromConfig(config?.paths.tokens, DEFAULTS.tokens),
    out: v.out ? abs(v.out) : fromConfig(config?.tokens.css, DEFAULTS.out),
    manifest: v.manifest ? abs(v.manifest) : fromConfig(config?.validate.manifest, DEFAULTS.manifest),
    styles: fromConfig(config?.paths.styles, DEFAULTS.styles),
  };

  try {
    if (v.check && sub) throw new PipelineError(`--check builds the tokens in memory; it does not go with ${sub}.`, 2);
    if (sub === 'rename-namespace') return doRename(opts, v, rest, { say, abs, config });

    // Settings: `--settings <file>` replaces the ones under `tokens` in the config. The
    // namespace is the config's unless the settings file or --namespace names one.
    const settings = v.settings
      ? readSettings(abs(v.settings), rel)
      : normalizeSettings(config?.tokens.settings ?? {}, '`tokens` in .uxagent/config.json');
    opts.settings = settings;
    opts.namespace = v.namespace !== undefined
      ? checkNamespace(v.namespace)
      : settings.namespace ?? config?.tokens.namespace ?? DEFAULT_NAMESPACE;
    if (sub === 'review') return doReview(opts, v, rest, { say, abs, rel, config });

    const defaultModes = {};
    for (const pair of v['default-mode'] ?? []) {
      const i = pair.indexOf('=');
      if (i < 1) throw new PipelineError(`--default-mode ${pair} should look like <collection>=<mode>, e.g. Color=Light.`, 2);
      defaultModes[pair.slice(0, i)] = pair.slice(i + 1);
    }
    if (v['tailwind-dir']) opts.tailwindFrom = abs(v['tailwind-dir']);
    if (v.check) return printCheck(check({ ...opts, defaultModes, formatColorFn: io.formatColorFn }), { say, json: v.json });
    const report = run({ ...opts, defaultModes, formatColorFn: io.formatColorFn });
    return printBuild(report, { say, warn, config });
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

// For a Tailwind that has moved on from uxagent's mapping. Information only: the theme
// keeps its literal values.
const changedNote = (n, version, mappingVersion) =>
  `For your information: ${plural(n, 'Tailwind variable')} the design system points to ${n === 1 ? 'has' : 'have'} another value in tailwindcss ${version ?? ''} than in Tailwind ${mappingVersion}, which uxagent's mapping is for. The theme keeps its values, so nothing on screen changes; Tailwind's own utilities for ${n === 1 ? 'it' : 'them'} no longer match the theme`.replace('  ', ' ');

// `--check`: exit 1 when the build would stop, the CSS file is not what the export makes,
// or a Tailwind variable the design system points to has another value in Figma. A
// Tailwind that has moved on from uxagent's mapping is only reported: the theme holds
// literal values, so it doesn't change.
function printCheck(r, { say, json }) {
  const differ = (r.tailwind?.targets ?? []).filter((t) => t.differs);
  const changed = (r.tailwind?.targets ?? []).filter((t) => t.tailwindChanged);
  const code = r.problems.length || !r.theme?.upToDate || differ.length ? 1 : 0;
  if (json) {
    say(JSON.stringify(r, null, 2));
    return code;
  }
  if (r.problems.length) {
    say(`The export has ${plural(r.problems.length, 'problem')}, so the build would stop:`);
    for (const p of r.problems) say(`  - ${p}`);
  } else if (!r.theme.exists) {
    say(`${r.theme.file} does not exist yet. Run \`npx uxagent design-tokens\` to build it.`);
  } else if (r.theme.differences.length) {
    say(`${r.theme.file} is not what the export makes: ${plural(r.theme.differences.length, 'declaration')} differ${r.theme.differences.length === 1 ? 's' : ''}, e.g. ${r.theme.differences[0].name} under ${r.theme.differences[0].where}. Run \`npx uxagent design-tokens\` to build it; if it was edited by hand, make the change in Figma instead.`);
  } else {
    say(`${r.theme.file} is up to date with the export.`);
  }
  if (r.tailwind && !r.tailwind.file) say('tailwindcss is not installed here, so the aliases to Tailwind were not checked against it.');
  if (differ.length) {
    say(`${plural(differ.length, 'Tailwind variable')} the design system points to ${differ.length === 1 ? 'has' : 'have'} a different value in Figma than in Tailwind:`);
    for (const t of differ) say(`  ${t.figma} (${t.variable}): ${t.difference}`);
  }
  if (changed.length) {
    say(`${changedNote(changed.length, r.tailwind.version, r.tailwind.mappingVersion)}:`);
    for (const t of changed) say(`  ${t.figma} (${t.variable}): ${t.tailwindValue}, was ${t.mappingTailwind}`);
  }
  return code;
}

function printBuild(r, { say, warn, config }) {
  for (const u of r.unpacked) say(`Unpacked ${u.zip} into ${u.folder}/ (${plural(u.files.length, 'mode file')}).`);
  if (!r.unpacked.length) say(`No zips in ${r.tokensDir}/; building from ${r.tokensDir}/unpacked/ as it is.`);
  for (const l of r.leftover) say(`Note: ${l.folder}/ has no zip (there is no ${l.collection}.zip), so it was not unpacked again, and it is still built as the collection ${l.collection}. If that collection was renamed or removed in Figma, delete the folder to remove it.`);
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
  if (r.tailwind) {
    const tw = r.tailwind;
    if (tw.implicit.length) say(`  ${tw.implicit.join(', ')}: Tailwind's own theme, not written.`);
    if (tw.aliases) say(`  ${tw.aliases} point to Tailwind's theme, written as literal values: shadcn's where a variable still has shadcn's value, else from uxagent's mapping of Tailwind ${tw.mappingVersion}${tw.literal.export ? `, else from the export (${tw.literal.export})` : ''}.`);
    say(`  Bridge: ${tw.bridge.theme} names in @theme inline.`);
    if (tw.theme) say(`  Checked against tailwindcss ${tw.theme.version ?? ''} (${tw.theme.file}).`.replace('  (', ' ('));
    else warn('  Note: tailwindcss is not installed here, so the aliases to Tailwind were not checked against it. Install it and run this again.');
    if (tw.differ.length) {
      warn(`  ${plural(tw.differ.length, 'Tailwind variable')} the design system points to ${tw.differ.length === 1 ? 'has' : 'have'} a different value in Figma than in Tailwind. The CSS uses Tailwind's; to use Figma's, give the variable its own value in Figma.`);
      for (const d of tw.differ) warn(`    ${d.path} (${d.variable}): ${d.diff}`);
    }
    if (tw.changed?.length) {
      say(`  ${changedNote(tw.changed.length, tw.theme?.version, tw.mappingVersion)}.`);
      for (const t of tw.changed) say(`    ${t.figma} (${t.variable}): ${t.tailwindValue}, was ${t.mappingTailwind}`);
    }
  }
  if (r.aliases.reference || r.aliases.aliasData) say(`  ${r.aliases.reference + r.aliases.aliasData} written as var() aliases (${r.aliases.reference} by reference, ${r.aliases.aliasData} from Figma's alias data).`);
  if (r.aliases.literal.length) {
    const targets = [...new Set(r.aliases.literal.map((a) => a.target.split('/')[0]))].join(', ');
    say(`  ${r.aliases.literal.length} alias the collection${targets.includes(',') ? 's' : ''} ${targets}, which ${targets.includes(',') ? 'are' : 'is'} not in the export; written as their values. Export ${targets.includes(',') ? 'those' : 'it'} too to keep the link.`);
  }
  if (r.hidden) say(`  ${r.hidden} hidden from publishing in Figma: written, and marked hidden in the manifest.`);
  if (r.excluded.length) say(`  ${r.excluded.length} left out by the settings, e.g. ${r.excluded[0].collection}/${r.excluded[0].name}.`);
  for (const n of r.notes) say(`  Note: ${n}`);
  if (r.styles.shadows.length) {
    say(`  ${r.styles.shadows.length} shadow${r.styles.shadows.length === 1 ? '' : 's'} from ${r.styles.file}: ${r.styles.shadows.join(', ')}${r.engine === 'tailwind' ? ', bridged to Tailwind\'s --shadow-*' : ''}.`);
  }
  if (r.styles.classes.length) {
    say(`  ${r.styles.classes.length} style class${r.styles.classes.length === 1 ? '' : 'es'} from ${r.styles.file}: ${r.styles.classes.join(', ')}.`);
    for (const u of r.styles.unbound) say(`  Note: the style ${u.style} sets ${u.prop} to ${u.value} in Figma without a variable, so its class leaves ${u.prop} out.`);
  }
  say(`Wrote ${r.manifest}: type, collection, scopes, description, and alias for each variable.`);
  if (r.skipped.length) {
    const types = [...new Set(r.skipped.map((s) => s.type))].join(', ');
    say(`Skipped ${plural(r.skipped.length, 'variable')} of a type CSS does not use (${types}), e.g. ${r.skipped[0].name}.`);
  }

  if (r.alphaFailures.length) {
    warn(`\nAlpha check FAILED: ${plural(r.alphaFailures.length, 'translucent colour')} lost the alpha channel in ${r.out}:`);
    for (const f of r.alphaFailures) warn(`  - ${f.name} (${f.collection}, ${f.mode}) under ${f.where}: alpha ${f.expected} in the export, written as ${f.found}`);
    warn('\nThe colour conversion dropped alpha. This script writes translucent colours as rgb(r g b / a);');
    warn('if the script was customized for this project, a change to `formatColor` in tokens.mjs broke that (see "the alpha gotcha" in the design-tokens skill).');
    warn(`Do not commit ${r.out}. Restore the alpha handling, then run this again.`);
    return 1;
  }
  say(`Alpha check passed: all ${r.translucent} translucent colours keep their alpha.`);
  if (r.previousNamespace) {
    warn(`\nThe namespace changed: ${r.out} was written with --${r.previousNamespace}-, and is now written with --${r.namespace}-.`);
    warn(`Code that uses var(--${r.previousNamespace}-...) is now broken. To carry the change through, run:`);
    warn(`  npx uxagent design-tokens rename-namespace --from ${r.previousNamespace} --to ${r.namespace} --dry-run${config ? '' : ' <source folders>'}`);
    warn('then again without --dry-run.');
  }
  if (!config) {
    say(`\nNote: no .uxagent/config.json was found here or above, so the defaults were used (${r.tokensDir}/, ${r.out}, ${r.manifest}) and the namespace is ${r.namespace}. The validator needs the project's config: run \`npx uxagent setup\`, and put \`tokens.namespace\` there.`);
  } else if (r.namespace !== config.tokens.namespace) {
    warn(`\nNote: this run used the namespace ${r.namespace}, but \`tokens.namespace\` in .uxagent/config.json is ${config.tokens.namespace}. The validator reads the config, so it will not find these tokens. Set \`tokens.namespace\` to ${r.namespace}.`);
  } else if (config.raw.tokens?.namespace == null) {
    say(`\nNote: \`tokens.namespace\` in .uxagent/config.json is not set, so the default ${r.namespace} was used. Write it down there to settle the prefix.`);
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

function doRename(opts, v, named, { say, abs, config }) {
  if (!v.from || !v.to) throw new PipelineError('rename-namespace needs --from <old> and --to <new>.', 2);
  const from = checkNamespace(v.from, '--from');
  const to = checkNamespace(v.to, '--to');
  // No folders named: everywhere a person or an agent writes a token name. That is each
  // app's folder, and the design-system and UX folders, whose guidelines, backlog, and
  // review findings name tokens too. A prefix change that left those behind would leave
  // the docs describing tokens that no longer exist.
  const written = config ? [...config.sourceFolders(), config.paths.designSystem, config.paths.ux].map((f) => config.abs(f)).filter((f) => fs.existsSync(f)) : [];
  const folders = named.length ? named.map(abs) : written;
  if (!folders.length && config) {
    throw new PipelineError('Name the folders to rewrite: `apps` in .uxagent/config.json lists no app yet, and there is no design-system or UX folder, so there are none to default to.', 2);
  }
  // Never rewritten: the token folder (the export is Figma's, and the CSS and manifest are
  // rebuilt) and the export folder (DESIGN.md and the platform packages are regenerated).
  const generated = config ? [config.paths.export].map((f) => config.abs(f)) : [];
  // The style classes the build makes are named in the styles file. One the build would
  // refuse names none here: the build says what is wrong with it.
  let styles = [];
  try {
    styles = readStyles(opts.styles, '').map((s) => s.name);
  } catch (err) {
    if (!(err instanceof PipelineError)) throw err;
  }
  const r = renameNamespace({ root: opts.root, from, to, folders, skip: [opts.tokens, opts.out, opts.manifest, ...generated], styles, dryRun: Boolean(v['dry-run']) });
  const verb = v['dry-run'] ? 'Would change' : 'Changed';
  for (const c of r.changed) say(`  ${c.file}: ${c.count}`);
  say(`${verb} ${plural(r.total, 'name')} from --${from}- to --${to}- in ${plural(r.changed.length, 'file')} (${r.scanned} scanned).`);
  if (r.byHand.length) {
    const uses = r.byHand.reduce((n, h) => n + h.attributes + h.classes, 0);
    say('');
    say(`Not rewritten: ${plural(uses, 'use')} of the old prefix that ${uses === 1 ? 'is not a variable name' : 'are not variable names'}, in ${plural(r.byHand.length, 'file')}. The rebuild renames the attribute a mode goes under (data-${from}-<collection> becomes data-${to}-<collection>) and each style's class (${from}-<style> becomes ${to}-<style>), so these stop matching until they are changed by hand:`);
    for (const h of r.byHand) say(`  ${h.file}: ${[h.attributes && count(h.attributes, 'mode attribute'), h.classes && count(h.classes, 'style class', 'style classes')].filter(Boolean).join(', ')}`);
  }
  if (v['dry-run']) say(`${r.byHand.length ? '\n' : ''}Nothing was written. Run again without --dry-run to make these changes.`);
  else if (r.total || r.byHand.length) {
    const steps = [
      config && config.tokens.namespace === to
        ? `\`tokens.namespace\` in .uxagent/config.json is already ${to}.`
        : `Set \`tokens.namespace\` in .uxagent/config.json to ${to}${config ? '' : ' (this folder has no config yet: run `npx uxagent setup`)'}.`,
      ...(r.byHand.length ? [`Change the mode attributes and style classes listed above by hand: data-${from}- to data-${to}-, and ${from}-<style> to ${to}-<style>.`] : []),
      `Rebuild the tokens: npx uxagent design-tokens${config ? '' : ` --namespace ${to}`}`,
      'Run npx uxagent design-validator, review the diff, and commit it with the regeneration.',
      'If the design system was exported, export it again: npx uxagent design-export',
    ];
    say('');
    say('Next:');
    steps.forEach((step, i) => say(`  ${i + 1}. ${step}`));
  }
  return 0;
}

const count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const OWED = {
  changed: (n) => `${n} changed since ${n === 1 ? 'its' : 'their'} last check`,
  'tokens-changed': (n) => `${n} ${n === 1 ? 'uses' : 'use'} a token whose meaning changed since`,
  unchecked: (n) => `${n} never checked`,
};
const owedLine = (owed) => Object.keys(OWED)
  .map((state) => [state, owed.filter((o) => o.state === state).length])
  .filter(([, n]) => n)
  .map(([state, n]) => OWED[state](n))
  .join(', ');

function doReview(opts, v, paths, { say, abs, rel, config }) {
  const picked = ['since', 'full', 'unchecked'].filter((name) => v[name] !== undefined && v[name] !== false);
  if (picked.length > 1) throw new PipelineError(`Use one of --since, --full, and --unchecked, not ${picked.map((name) => `--${name}`).join(' with ')}.`, 2);
  const files = paths.map((p) => abs(p));
  for (const file of files) {
    if (!fs.existsSync(file)) throw new PipelineError(`${rel(file)} does not exist. Name files or folders in this project.`, 2);
    if (path.relative(opts.root, file).startsWith('..')) throw new PipelineError(`${file} is outside this project.`, 2);
  }
  const logFile = config ? path.join(path.dirname(config.configPath), path.basename(DEFAULTS.reviewLog)) : path.resolve(opts.root, DEFAULTS.reviewLog);
  const log = readLog(logFile);
  const r = review({
    root: opts.root,
    tokens: opts.tokens,
    namespace: opts.namespace,
    settings: opts.settings,
    since: v.since,
    full: Boolean(v.full),
    unchecked: Boolean(v.unchecked),
    files,
    log,
    logFile,
    usageMap: config ? config.abs(config.paths.usageMap) : path.resolve(opts.root, DEFAULTS.usageMap),
    guidelines: config ? config.abs(config.paths.guidelines) : path.resolve(opts.root, DEFAULTS.guidelines),
    exclude: [opts.out, opts.manifest],
  });
  const { meaningOf, prefix, ...data } = r;
  const logRel = rel(logFile);
  const same = [...paths, ...(v.since !== undefined ? ['--since', v.since] : []), ...(v.full ? ['--full'] : []), ...(v.unchecked ? ['--unchecked'] : [])].join(' ');
  const again = `npx uxagent design-tokens review${same ? ` ${same}` : ''}`;

  if (v.status) {
    const all = Object.entries(r.files).map(([file, i]) => ({ file, state: i.state, checked: i.checked }));
    if (v.json) {
      say(JSON.stringify({ log: logRel, files: all }, null, 2));
      return 0;
    }
    say(`Token review log (${logRel}): ${count(all.length, 'source file')} with token references.`);
    say(`  Checked, and unchanged since: ${all.filter((f) => f.state === 'checked').length}`);
    const group = (state, title) => {
      const list = all.filter((f) => f.state === state);
      if (!list.length) return;
      say(`  ${title} (${list.length}):`);
      for (const f of list) say(`    ${f.file}${f.checked ? `  (checked ${f.checked})` : ''}`);
    };
    group('changed', 'Changed since their last check');
    group('tokens-changed', 'Use a token whose meaning changed since their last check');
    group('unchecked', 'Never checked');
    if (all.some((f) => f.state !== 'checked')) say('\nList what to check in them: npx uxagent design-tokens review --unchecked');
    return 0;
  }

  if (v.mark) {
    const m = mark(r, log, { root: opts.root });
    const text = serializeLog(m.log);
    const before = fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : null;
    if (text !== before && (m.recorded.length || before !== null)) {
      fs.mkdirSync(path.dirname(logFile), { recursive: true });
      fs.writeFileSync(logFile, text);
    }
    const owed = r.owed.filter((o) => !m.recorded.includes(o.file));
    if (v.json) {
      say(JSON.stringify({ log: logRel, recorded: m.recorded, skipped: m.skipped, owed }, null, 2));
      return 0;
    }
    if (m.recorded.length) {
      say(`Recorded ${count(m.recorded.length, 'file')} as checked in ${logRel}:`);
      for (const f of m.recorded) say(`  ${f}`);
    } else say('Nothing to record: no file in this scope is owed a check.');
    if (m.skipped.length) {
      say(`\nNot recorded (${m.skipped.length}): only the changed parts of these were listed, and they have never been checked in full.`);
      for (const f of m.skipped) say(`  ${f}`);
      say(`  To check one in full: npx uxagent design-tokens review --full <file>`);
    }
    if (owed.length) say(`\nStill owed a check: ${count(owed.length, 'file')} (${owedLine(owed)}). List them: npx uxagent design-tokens review --unchecked`);
    if (m.recorded.length) say(`\nCommit ${logRel} with the work it covers.`);
    return 0;
  }

  if (v.json) {
    say(JSON.stringify(data, null, 2));
    return 0;
  }
  const sha = (id) => id.slice(0, 7);
  const where = paths.length ? `, in ${paths.join(', ')}` : '';
  const scopeLine = {
    since: () => `changes since ${r.scope.since} (${sha(r.scope.base)}), uncommitted changes included`,
    uncommitted: () => `uncommitted changes${r.scope.base.startsWith('4b825dc') ? '' : ` (compared with the last commit, ${sha(r.scope.base)})`}`,
    'last-commit': () => (r.scope.commit ? `the last commit (${sha(r.scope.commit)}); there are no uncommitted changes` : 'nothing is committed yet'),
    full: () => 'every token reference',
    unchecked: () => 'what the review log says is owed a check',
  }[r.scope.kind]();
  say(`Token review scope: ${scopeLine}${where}.`);
  say(`Scanned ${r.filesScanned} source files with ${r.totalReferences} token references.`);
  const changed = Object.entries(r.changes);
  const owedNote = () => {
    if (r.owed.length) say(`\nNot in this run: ${count(r.owed.length, 'file is', 'files are')} owed a check (${owedLine(r.owed)}).\n  List them: npx uxagent design-tokens review --unchecked`);
  };
  if (!r.toCheck.length) {
    say(r.scope.kind === 'unchecked' || r.scope.kind === 'full'
      ? '\nNothing to review: every file that uses tokens is checked and unchanged.'
      : '\nNo token, usage-map, guideline, or token-use changes in scope. Nothing to review.');
    owedNote();
    return 0;
  }
  if (changed.length) {
    say(`\nTokens whose meaning changed (${changed.length}):`);
    for (const [name, why] of changed.sort(([a], [b]) => a.localeCompare(b))) say(`  ${name}: ${why.join('; ')}`);
  }
  if (r.removedButUsed.length) {
    say(`\nRemoved tokens still in use (these break): ${r.removedButUsed.join(', ')}`);
  }
  say(`\nTo check: ${count(r.size.references, 'reference')} in ${count(r.size.files, 'file')}.`);
  let file = null;
  for (const u of r.toCheck) {
    if (u.file !== file) say(`  ${(file = u.file)}${r.files[file].covered ? '' : '  (in part: never checked in full)'}`);
    say(`    ${String(u.line).padStart(4)}  ${u.token}  ${u.why.map((w) => (r.changes[u.token]?.includes(w) ? 'its token changed' : w)).filter((w, i, a) => a.indexOf(w) === i).join('; ')}`);
  }
  if (r.size.large) {
    say(`\nThis is a large review (over ${LARGE.references} references or ${LARGE.files} files). An agent should tell the user its size before starting, and offer a smaller one: name files or folders, or use the default scope.`);
  }
  owedNote();
  say('\nNext: check each use against what the token is for (the token usage review skill does this),');
  say('fix clear misuse, and record the rest in design-system/token-usage-review.md.');
  say(`Then record the check: ${again} --mark`);
  return 0;
}

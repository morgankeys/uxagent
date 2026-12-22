// `design-validator`: design-system validation. Rewrites the deviations backlog, prints a
// summary, and exits 0 with deviations present, 1 on any scoping error (or, with
// --strict, any deviation), 2 when it could not run. Contract: "Exit codes and CI" in
// design-in-code.md (agents/reference/). Run as
// `npx uxagent design-validator [--strict] [--app <name>]`. It checks every app in the
// config; `--app` checks one and leaves the other apps' backlog entries as they are.
// The style rules run on Stylelint (plugin.mjs), on stylesheets and style blocks, and on
// the inline styles of JSX files as inline-styles.mjs writes them out; the component checks
// read imports (components.mjs). All feed the same backlog.
import fs from 'node:fs';
import path from 'node:path';
import stylelint from 'stylelint';
import { writeBacklog } from './backlog.mjs';
import { componentReport, scanComponents } from './components.mjs';
import { checkClasses } from './classes.mjs';
import { checkInlineStyles } from './inline-styles.mjs';
import { tailwindApps } from './lib/tailwind.mjs';
import { checkTheme } from './theme.mjs';
import { designSystemConfig, unreadStyleBlocks } from './stylelint-config.mjs';
import { ConfigError, GATE_RULES, THEME_RULES, inScope, loadSettings } from './settings.mjs';
import { findRoot } from 'uxagent/config';

const RULE_SUFFIX = / \(ds\/[a-z0-9-]+\)$/;
const CONTRACT = "the validator contract (design-in-code.md in uxagent's reference docs)";
const CONFIG = '.uxagent/config.json';

// `root` is the project root; when omitted it is found from `cwd` (default: the current folder).
// `app` names one app to check; without it every app is checked.
export async function validate({ root, cwd = process.cwd(), strict = false, app, log = console.log } = {}) {
  let settings;
  let config;
  try {
    const projectRoot = root ?? findRoot(cwd);
    if (!projectRoot) throw new ConfigError('No .uxagent/config.json found here or in a parent folder. Run `npx uxagent setup` first.');
    settings = loadSettings(projectRoot);
    if (app !== undefined) settings = settings.forApp(app);
    config = designSystemConfig({ root: settings.root });
  } catch (err) {
    if (err instanceof ConfigError) {
      log(`design-validator: ${err.message}`);
      return { code: 2 };
    }
    throw err;
  }

  const result = await stylelint.lint({
    files: settings.include,
    ignorePattern: [...settings.ignore, ...settings.tokenFiles],
    cwd: settings.root,
    config,
    configBasedir: settings.root,
    allowEmptyInput: true,
  });

  const rel = (file) => path.relative(settings.root, file).split(path.sep).join('/');
  const seen = new Set();
  const deviations = [];
  const scopingErrors = [];
  const broken = [];
  // One finding per file, line, rule, and detail, wherever it came from.
  const add = (file, w) => {
    if (!w.rule?.startsWith('ds/')) return;
    const finding = { file, line: w.line, rule: w.rule.slice(3), detail: w.text.replace(RULE_SUFFIX, '') };
    const k = `${finding.file}|${finding.line}|${finding.rule}|${finding.detail}`;
    if (seen.has(k)) return;
    seen.add(k);
    (GATE_RULES.includes(finding.rule) ? scopingErrors : deviations).push(finding);
  };
  for (const r of result.results) {
    if (!r.source || !inScope(settings, rel(r.source))) continue;
    for (const w of r.warnings) {
      if (w.rule === 'CssSyntaxError') broken.push(`${rel(r.source)}:${w.line}  ${w.text}`);
      else add(rel(r.source), w);
    }
    // A selector the rules could not parse (plugin.mjs reports it as Stylelint does).
    for (const e of r.parseErrors ?? []) broken.push(`${rel(r.source)}:${e.line}  ${e.text}`);
    for (const w of r.invalidOptionWarnings ?? []) broken.push(`${rel(r.source)}  ${w.text}`);
  }

  if (broken.length) {
    log('design-validator: some styles could not be parsed. Fix them (run `lint`), then run it again:');
    for (const b of broken) log(`  ${b}`);
    return { code: 2, deviations, scopingErrors };
  }

  // <style> blocks in a language the rules cannot read (`lang="scss"`): named, never silent.
  const styleBlocks = await styleBlocksUnchecked(settings, result.results.map((r) => r.source).filter(Boolean), rel);

  // Inline styles in JSX: the same rules, on the entries written out as literals.
  const inline = await checkInlineStyles(settings);
  for (const w of inline.warnings) add(w.file, w);

  const components = scanComponents(settings);
  deviations.push(...components.deviations);

  // Tailwind: the class rules in every app that uses it, and the theme rules with the engine.
  const classes = settings.tailwind.classes ? await checkClasses(settings) : { deviations: [], unchecked: [], notes: [], apps: [] };
  if (classes.error) {
    log(`design-validator: ${classes.error}`);
    return { code: 2, deviations, scopingErrors };
  }
  deviations.push(...classes.deviations);
  const theme = checkTheme(settings);
  deviations.push(...theme.deviations);

  // A run on one app replaces that app's entries and keeps every other file's.
  const changed = writeBacklog(settings.backlogPath, deviations, settings.scope ? { keep: (file) => !inScope(settings, file) } : {});

  const counts = {};
  for (const d of deviations) counts[d.rule] = (counts[d.rule] ?? 0) + 1;
  const where = settings.scope ? ` in the app \`${settings.scope.app}\`` : '';
  const themeFindings = deviations.filter((d) => THEME_RULES.includes(d.rule));
  if (themeFindings.length) {
    log(`design-validator: ${themeFindings.length} theme finding${themeFindings.length === 1 ? '' : 's'}. Their fix is in Figma or a rebuild, not in code (see "Tailwind projects" in ${CONTRACT}):`);
    for (const d of themeFindings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)) log(`  ${d.file}:${d.line}  ${d.rule}  ${d.detail}`);
  }
  for (const line of theme.explain) log(line);
  log(`design-validator: ${deviations.length} deviation${deviations.length === 1 ? '' : 's'}${where}.`);
  for (const [rule, n] of Object.entries(counts).sort()) log(`  ${rule}: ${n}`);
  log(`  Backlog ${changed ? 'updated' : 'unchanged'}: ${rel(settings.backlogPath)}`);
  if (settings.scope) log('  Entries for files outside that app were kept as they were.');
  if (!settings.sourceFolders.length) {
    log(settings.mode === 'prototype'
      ? '  This workspace has no prototype yet, so there was no code to check. Create one with `npx uxagent stack-setup`.'
      : `  No app is recorded in \`apps\` in ${CONFIG} yet, so there was no code to check.`);
  }
  if (components.deviations.length) {
    log(`  For each third-party-component, check whether a component in this codebase does the job; see "Working a deviation" in ${CONTRACT}.`);
  }

  if (inline.unchecked.length) {
    const values = inline.unchecked.reduce((sum, f) => sum + f.count, 0);
    const files = inline.unchecked.length;
    log(
      `  ${values} inline style value${values === 1 ? '' : 's'} in ${files} file${files === 1 ? '' : 's'} ${values === 1 ? 'was' : 'were'} not checked, because ${values === 1 ? 'it is' : 'they are'} computed (a variable, an expression, a spread). Check ${values === 1 ? 'it' : 'them'} by hand; see "Inline styles in JSX" in ${CONTRACT}.`,
    );
  }

  for (const { file, count, languages } of styleBlocks) {
    log(
      `  ${file}: ${count} \`<style>\` block${count === 1 ? '' : 's'} written in ${languages.join(' and ')} ${count === 1 ? 'was' : 'were'} not checked, because the validator reads CSS only. Check ${count === 1 ? 'it' : 'them'} by hand; see ${CONTRACT}.`,
    );
  }

  if (classes.unchecked.length) {
    const n = classes.unchecked.reduce((sum, f) => sum + f.count, 0);
    const files = classes.unchecked.length;
    log(
      `  ${n} class list${n === 1 ? '' : 's'} in ${files} file${files === 1 ? '' : 's'} ${n === 1 ? 'was' : 'were'} not checked, because ${n === 1 ? 'it is' : 'they are'} built at run time (a variable, \`\${…}\`). Check ${n === 1 ? 'it' : 'them'} by hand; see "Tailwind projects" in ${CONTRACT}.`,
    );
  }
  for (const note of [...classes.notes, ...theme.notes]) log(`  ${note}`);
  if (!settings.tailwind.classes) {
    for (const a of tailwindApps(settings).filter((x) => x.entries.length && (!settings.scope || x.name === settings.scope.app))) {
      log(`  The app \`${a.name}\` uses Tailwind, but its classes aren't checked. To check them, set \`validate.tailwind.classes\` to true in ${CONFIG}. The first run lists every class that uses Tailwind's defaults where a design system would use its own theme (colour, radius, shadow): the backlog of what to move into the theme.`);
    }
  }
  if (settings.engine === 'tailwind' && settings.manifest && !settings.bridgeKnown) {
    // The theme has no bare names (`--primary`): a bridge name is Tailwind's name for a
    // token (`--color-primary: var(--ds-color-primary)` in `@theme inline`).
    log(
      `warning: the token manifest records no bridge names, so Tailwind's names for the tokens (\`var(--color-primary)\`) are read as Tailwind primitives, not as the tokens they stand for. Run \`npx uxagent design-tokens\` again to record them.`,
    );
  }

  for (const file of inline.unreadable) log(`warning: ${file} is nested too deeply to read, so its inline styles were not checked.`);
  for (const w of usageMapWarnings(settings)) log(`warning: ${w}`);
  logUnregistered(settings, components, log, rel);

  if (scopingErrors.length) {
    log(`design-validator: ${scopingErrors.length} scoping error${scopingErrors.length === 1 ? '' : 's'}. Move each style to its home`);
    log(`  (see "Scoping: global or component" in ${CONTRACT}):`);
    for (const e of scopingErrors.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line)) {
      log(`  ${e.file}:${e.line}  ${e.rule}  ${e.detail}`);
    }
  }

  const code = scopingErrors.length || (strict && deviations.length) ? 1 : 0;
  return {
    code,
    deviations,
    scopingErrors,
    changed,
    unregistered: components.unregistered,
    inlineUnchecked: inline.unchecked,
    classesUnchecked: classes.unchecked,
    styleBlocksUnchecked: styleBlocks,
  };
}

// The component files Stylelint read (`sources`, absolute) that have <style> blocks it could
// not: [{ file, count, languages }], by file. Not findings: they never reach the backlog
// and never change the exit code.
async function styleBlocksUnchecked(settings, sources, rel) {
  const out = [];
  for (const source of sources) {
    const file = rel(source);
    if (!inScope(settings, file) || !settings.componentExtensions[path.extname(source).toLowerCase()]) continue;
    let text;
    try {
      text = fs.readFileSync(source, 'utf8');
    } catch {
      continue;
    }
    if (!/<style\b[^>]*\s(?:lang|type)\s*=/i.test(text)) continue;
    const languages = await unreadStyleBlocks(source, text);
    if (languages.length) out.push({ file, count: languages.length, languages: [...new Set(languages)].sort() });
  }
  return out.sort((a, b) => a.file.localeCompare(b.file));
}

// Local components with no registry row: input for the skill, never a failure.
function logUnregistered(settings, { unregistered, registryFound }, log, rel) {
  if (!unregistered.length) return;
  const registry = rel(settings.registryPath);
  const n = unregistered.length;
  log(`design-validator: ${n} local component${n === 1 ? ' is' : 's are'} not in the component registry (${registry}).`);
  if (!registryFound) log(`  There is no registry at ${registry} yet.`);
  log('  Add a row for each, as the registry\'s own rules say (this does not fail the run):');
  for (const u of unregistered) log(`  ${u.file}  ${u.name}`);
}

export function usageMapWarnings(settings) {
  if (!settings.manifest) {
    const manifest = path.relative(settings.root, settings.manifestPath).split(path.sep).join('/');
    return [`No token manifest at ${manifest}, so Figma scope checks are off. \`npx uxagent design-tokens\` writes it; \`validate.manifest\` in ${CONFIG} says where it is.`];
  }
  const names = Object.keys(settings.manifest).filter((n) => n.startsWith(settings.prefix));
  const out = [];
  for (const g of settings.usage.groups) {
    const hit = names.some((n) => (!g.collection || settings.manifest[n]?.collection === g.collection) && g.match(n.slice(settings.prefix.length)));
    if (!hit) out.push(`usage-map group \`${g.id}\` matches no token in the manifest.`);
  }
  return out;
}

const USAGE = 'Usage: npx uxagent design-validator [--strict] [--app <name>] [--components-json]';

const HELP = `${USAGE}

Checks every app's styles and components against the design system: the style rules
run on Stylelint, and the component checks read imports. The style rules read
stylesheets, style blocks, and inline styles written as style={{ ... }} in .jsx and
.tsx files. Writes the deviations backlog (design-system/deviations-backlog.md) and
prints a summary. Settings are under \`validate\` in ${CONFIG}; the token prefix is
\`tokens.namespace\`.

In an app that uses Tailwind 4, it also checks class names: a class that reads a
Tailwind default where the design system has its own, a bracketed value, spacing off
the scale, a dark: colour, and a class that generates no CSS. These checks are on with
\`tokens.engine\` "tailwind", and with \`validate.tailwind.classes\` otherwise. With
the engine it also checks the theme: that theme.css is what the token export builds,
that the Tailwind values in Figma are Tailwind's, and that the global stylesheet
declares no variables of its own.

  --strict            Exit 1 on any deviation, not only on scoping errors.
  --app <name>        Check one app. The other apps' backlog entries are kept as they are.
  --components-json   Run only the component checks and print them as JSON. Writes nothing.
  -h, --help          Show this help.

Exit codes: 0 no scoping errors (deviations are in the backlog). 1 a scoping error, or
any deviation with --strict. 2 it could not run: a bad option, no config,
a setting it cannot use, an app name that is not in the config, or styles it cannot
parse.`;

// `--components-json`: the component checks alone, as JSON on stdout (see componentReport).
// Reads the source and writes nothing, not even the backlog.
export function componentsJson({ root, cwd = process.cwd(), app, log = console.log } = {}) {
  try {
    const projectRoot = root ?? findRoot(cwd);
    if (!projectRoot) throw new ConfigError('No .uxagent/config.json found here or in a parent folder. Run `npx uxagent setup` first.');
    let settings = loadSettings(projectRoot);
    if (app !== undefined) settings = settings.forApp(app);
    log(JSON.stringify(componentReport(settings), null, 2));
    return 0;
  } catch (err) {
    if (!(err instanceof ConfigError)) throw err;
    console.error(`design-validator: ${err.message}`);
    return 2;
  }
}

// `npx uxagent design-validator [--strict] [--app <name>]`. Returns the exit code.
export async function cli(argv = [], { cwd = process.cwd(), log = console.log } = {}) {
  let strict = false;
  let json = false;
  let app;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') {
      log(HELP);
      return 0;
    }
    if (arg === '--strict') strict = true;
    else if (arg === '--components-json') json = true;
    else if (arg === '--app' || arg.startsWith('--app=')) {
      app = arg === '--app' ? argv[++i] : arg.slice('--app='.length);
      if (!app || app.startsWith('--')) {
        log(`design-validator: --app needs the name of an app from \`apps\` in ${CONFIG}. ${USAGE}`);
        return 2;
      }
    } else {
      log(`design-validator: unknown option \`${arg}\`. ${USAGE}`);
      return 2;
    }
  }
  if (json) return componentsJson({ cwd, app, log });
  const { code } = await validate({ cwd, strict, app, log });
  return code;
}

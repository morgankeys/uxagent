// `npx uxagent editor-setup`: the mechanical part of the uxagent-editor-setup skill. It
// finds the file types and linters in the apps' folders and writes the committed project
// files VS Code, Cursor, and Antigravity read (`.vscode/extensions.json` and
// `.vscode/settings.json`):
// the extensions to recommend, and the settings that make the Stylelint extension check
// every file type `lint` checks, with the validator's design-system rules.
//
// It merges into the files that are there and never removes or changes a recommendation or
// a setting the project already has. Comments in those files stay. A file it cannot read is
// left untouched, with the reason. It installs nothing: that stays a person's step.
//
// Script contract: exports `cli(argv, io)` and returns an exit code. Imports only `node:`
// built-ins, files in this folder, and `uxagent/config`.
//   0  done, or nothing to do
//   1  a file was left untouched because it could not be read as JSON (the reason is printed)
//   2  the command could not run
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { ConfigError, findRoot, loadConfig } from 'uxagent/config';
import { detect } from './detect.mjs';
import { JsoncError, applyOps, readKey } from './jsonc.mjs';

const HELP = `Usage: npx uxagent editor-setup [options]

Looks at the apps' folders for the file types and linters in use, and writes the editor
files that belong in the repo:

  .vscode/extensions.json   the extensions to recommend
  .vscode/settings.json     the Stylelint settings: which file types it checks, and the
                            design-system rules from the validator

VS Code, Cursor, and Antigravity read the same files. Files that exist are merged into:
nothing the project already has is removed or changed, and comments stay. A file that
cannot be read as JSON is left alone and the reason is printed. Nothing is installed: the
editor offers to install the recommended extensions when the project's root folder is
opened.

  --editor <vscode|cursor|antigravity>
                    Which editor the files are for (default: vscode). All three read
                    the same files; the answer only changes the last line printed,
                    which says how to install the extensions.
  --dry-run         Show what would change, and write nothing.
  -h, --help        Show this help.
`;

// Extension ids, as confirmed on the Visual Studio Marketplace and Open VSX
// ("Editor" in agents/reference/tooling.md). Add one only after confirming it there.
const LANGUAGE = {
  '.svelte': { id: 'svelte.svelte-vscode', why: 'Svelte files' },
  '.vue': { id: 'Vue.volar', why: 'Vue files' },
  '.astro': { id: 'astro-build.astro-vscode', why: 'Astro files' },
  '.mdx': { id: 'unifiedjs.vscode-mdx', why: 'MDX files' },
};
const TAILWIND = { id: 'bradlc.vscode-tailwindcss', why: 'Tailwind CSS is a dependency' };
const TOOLS = {
  stylelint: { id: 'stylelint.vscode-stylelint', why: 'Stylelint problems as underlines' },
  eslint: { id: 'dbaeumer.vscode-eslint', why: 'ESLint problems as underlines' },
  prettier: { id: 'esbenp.prettier-vscode', why: 'Prettier is the formatter' },
};

// The language ids Stylelint's extension checks, by the file extension they come from.
const STYLE_LANGUAGES = [['.scss', 'scss'], ['.less', 'less'], ['.svelte', 'svelte'], ['.vue', 'vue'], ['.astro', 'astro'], ['.html', 'html']];

// The validator's rules for the editor, inside its script folder. The editor loads the
// file from the installed uxagent package, or from the project's customized validator.
const EDITOR_CONFIG = 'scripts/design-validator/editor-config.mjs';
const OWN_STYLELINT_CONFIG = 'stylelint.editor.config.mjs';
const EXTENDABLE = /\.(mjs|cjs|js|json|ya?ml)$|\/?\.stylelintrc$/;

// The editors this command covers. All are built on VS Code and read the same project files.
// `command` is the editor's own command for installing an extension by id. Antigravity has
// none here: Google's docs name no such command for it, so the message points at the editor
// instead. It installs extensions from Open VSX, where every id above is confirmed.
const EDITORS = {
  vscode: { name: 'VS Code', command: 'code' },
  cursor: { name: 'Cursor', command: 'cursor' },
  antigravity: { name: 'Antigravity', command: null },
};

const EXTENSIONS_FILE = '.vscode/extensions.json';
const SETTINGS_FILE = '.vscode/settings.json';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Where the editor finds that file, relative to the project root: in the project's
// customized validator when it has one, or in the uxagent the project has installed
// (`node_modules/uxagent` here or in a folder above, as in a monorepo). Null when uxagent
// is not installed.
function editorConfigPath(root, customizations) {
  const custom = `${customizations}/${EDITOR_CONFIG}`;
  if (fs.existsSync(path.join(root, custom))) return custom;
  for (let dir = root; ; dir = path.dirname(dir)) {
    const file = path.join(dir, 'node_modules/uxagent', EDITOR_CONFIG);
    if (fs.existsSync(file)) return path.relative(root, file).split(path.sep).join('/');
    if (path.dirname(dir) === dir) return null;
  }
}
// A `stylelint.configFile` value that names that file, wherever it was when it was set.
const namesEditorConfig = (value) => typeof value === 'string' && (value === EDITOR_CONFIG || value.endsWith(`/${EDITOR_CONFIG}`));
const IMPORT = /(from\s+['"])[^'"]*editor-config\.mjs(['"])/;

const editorConfigFile = (extend, target) => `// For the editor only. The Stylelint extension loads this file (see \`stylelint.configFile\`
// in .vscode/settings.json) so design-system findings show next to the CSS errors that
// \`lint\` finds. \`lint\` never loads it, and the validator builds the same rules itself.
// Written by \`npx uxagent editor-setup\`.
import { designSystemConfig } from './${target}';

// \`root\` is this file's folder, the project root, so the rules find the project
// whatever folder the editor starts Stylelint in.
export default designSystemConfig({ root: import.meta.dirname, extends: ['./${extend}'] });
`;

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

// What to recommend, and why: [{ id, why }].
function recommendations(found, stylelintActive) {
  const out = [];
  for (const [ext, rec] of Object.entries(LANGUAGE)) if (found.extensions[ext]) out.push(rec);
  if (found.packages.has('tailwindcss')) out.push(TAILWIND);
  const used = (name) => found.tools[name].installed || found.tools[name].configs.length || found.tools[name].inPackageJson;
  if (stylelintActive) out.push(TOOLS.stylelint);
  if (used('eslint')) out.push(TOOLS.eslint);
  if (used('prettier')) out.push(TOOLS.prettier);
  return out;
}

// `io` is for tests: { cwd, out(line), err(line) }.
export async function cli(argv = [], io = {}) {
  const say = io.out ?? ((s) => console.log(s));
  const warn = io.err ?? ((s) => console.error(s));
  let args;
  try {
    args = parseArgs({ args: argv, options: { editor: { type: 'string' }, 'dry-run': { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
  } catch (err) {
    warn(`editor-setup: ${err.message}\nRun \`npx uxagent editor-setup --help\` for the options.`);
    return 2;
  }
  const v = args.values;
  if (v.help) {
    say(HELP);
    return 0;
  }
  const editor = (v.editor ?? 'vscode').toLowerCase();
  if (!(editor in EDITORS)) {
    warn(`editor-setup: this command writes the files VS Code, Cursor, and Antigravity read, and \`${v.editor}\` is none of them. For another editor, follow "Editor" in .uxagent/.library/reference/tooling.md.`);
    return 2;
  }

  const cwd = path.resolve(io.cwd ?? process.cwd());
  let config;
  try {
    const root = findRoot(cwd);
    if (!root) throw new ConfigError('No .uxagent/config.json found here or in a parent folder. Run `npx uxagent setup` first.');
    config = loadConfig({ root });
  } catch (err) {
    if (!(err instanceof ConfigError)) throw err;
    warn(`editor-setup: ${err.message}`);
    return 2;
  }
  const { root } = config;
  const dry = Boolean(v['dry-run']);

  if (!config.apps.length) {
    say(config.mode === 'prototype'
      ? 'editor-setup: this workspace has no prototype yet, and the editor setup depends on the stack. Create one with `npx uxagent stack-setup`, then run this again. Nothing was written.'
      : 'editor-setup: no app is recorded in `apps` in .uxagent/config.json yet, and the editor setup depends on the stack. Choose one first (`/uxagent-setup`), then run this again. Nothing was written.');
    return 0;
  }

  const found = detect(root, config.apps);
  for (const app of found.apps) {
    const types = Object.entries(app.extensions).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 8).map(([e, n]) => `${e} ${n}`).join(', ');
    say(`${app.name} (${app.path}): ${app.exists ? types || 'no files yet' : 'the folder does not exist yet'}`);
  }
  const names = { stylelint: 'Stylelint', eslint: 'ESLint', prettier: 'Prettier' };
  const tools = Object.entries(found.tools)
    .filter(([, t]) => t.installed || t.configs.length || t.inPackageJson)
    .map(([name, t]) => `${names[name]}${t.configs[0] ? ` (${t.configs[0]})` : t.inPackageJson ? ' (in package.json)' : ''}`);
  say(`Linters and formatter: ${tools.join(', ') || 'none found'}.`);

  const stylelintActive = found.tools.stylelint.installed || found.tools.stylelint.configs.length > 0 || found.tools.stylelint.inPackageJson;
  const notes = [];
  const problems = [];
  const report = [];

  // Settings.
  const settingsText = readText(path.join(root, SETTINGS_FILE));
  const ops = [];
  const extraFiles = [];
  const editorConfig = editorConfigPath(root, config.paths.customizations);
  if (stylelintActive) {
    const languages = ['css', 'postcss', ...STYLE_LANGUAGES.filter(([ext]) => found.extensions[ext]).map(([, id]) => id)];
    ops.push({ op: 'union', key: 'stylelint.validate', values: languages });
    for (const key of ['css.validate', 'less.validate', 'scss.validate']) ops.push({ op: 'set', key, value: false });
    if (!config.modules.validator) {
      notes.push('The validator module is off, so Stylelint is not pointed at the design-system rules.');
    } else if (!editorConfig) {
      notes.push('uxagent is not installed in this project (no `node_modules/uxagent`), so there is no editor config to point Stylelint at, and it is not pointed at the design-system rules. Run `npx uxagent setup --packages add`, then this again.');
    } else {
      let own;
      try {
        own = settingsText === null ? undefined : readKey(settingsText, 'stylelint.configFile');
      } catch {
        own = undefined; // the file is reported below
      }
      const rootConfig = found.tools.stylelint.configs.find((c) => !c.includes('/'));
      const existing = readText(path.join(root, OWN_STYLELINT_CONFIG));
      if (own === OWN_STYLELINT_CONFIG && existing !== null) {
        // Ours from an earlier run. The validator's config may have moved since: the
        // project customized the validator, or went back to uxagent's.
        const updated = existing.replace(IMPORT, `$1./${editorConfig}$2`);
        if (updated !== existing) extraFiles.push({ file: OWN_STYLELINT_CONFIG, text: updated, change: `imports ${editorConfig}` });
      } else if (namesEditorConfig(own) || own === OWN_STYLELINT_CONFIG) {
        // Ours from an earlier run too, pointing where the config was then.
        if (own !== editorConfig) ops.push({ op: 'set', key: 'stylelint.configFile', value: editorConfig, force: true });
      } else if (own !== undefined) {
        notes.push(`\`stylelint.configFile\` is already set (${JSON.stringify(own)}); left as it is. To show the design-system rules, that file can import ${editorConfig}.`);
      } else {
        let target = editorConfig;
        if (rootConfig && EXTENDABLE.test(rootConfig)) {
          target = OWN_STYLELINT_CONFIG;
          if (existing === null) extraFiles.push({ file: target, text: editorConfigFile(rootConfig, editorConfig), created: true, change: `imports ${editorConfig} and extends ${rootConfig}` });
          else if (!existing.includes('editor-config.mjs')) {
            notes.push(`${target} already exists and does not use ${editorConfig}; it was not changed, and \`stylelint.configFile\` was not set.`);
            target = null;
          }
        } else if (found.tools.stylelint.configs.length || found.tools.stylelint.inPackageJson) {
          notes.push(`This project's Stylelint settings are not in a file at the project root that can be extended (${found.tools.stylelint.configs[0] ?? 'package.json'}), so the editor shows the design-system rules but not \`lint\`'s own. To show both, add a Stylelint config file at the root and run this again.`);
        }
        if (target) ops.push({ op: 'set', key: 'stylelint.configFile', value: target });
      }
    }
  } else if (config.modules.validator) {
    notes.push('Stylelint is not installed in this project, so there are no lint underlines to set up for CSS. `npx uxagent setup` adds the validator\'s packages, Stylelint among them.');
  }
  const eslintRoot = found.tools.eslint.configs.some((c) => !c.includes('/'));
  const eslintSub = [...new Set(found.tools.eslint.configs.filter((c) => c.includes('/')).map((c) => `./${path.posix.dirname(c)}`))];
  if (!eslintRoot && eslintSub.length) ops.push({ op: 'union', key: 'eslint.workingDirectories', values: eslintSub });

  const files = [
    { file: EXTENSIONS_FILE, text: readText(path.join(root, EXTENSIONS_FILE)), recs: recommendations(found, stylelintActive) },
    { file: SETTINGS_FILE, text: settingsText, ops },
  ];
  const writes = [];
  for (const f of files) {
    let ops_ = f.ops ?? [];
    let skippedRecs = [];
    if (f.recs) {
      let unwanted = [];
      try {
        unwanted = f.text === null ? [] : readKey(f.text, 'unwantedRecommendations') ?? [];
      } catch {
        unwanted = [];
      }
      skippedRecs = f.recs.filter((r) => unwanted.includes(r.id));
      const wanted = f.recs.filter((r) => !unwanted.includes(r.id));
      ops_ = wanted.length ? [{ op: 'union', key: 'recommendations', values: wanted.map((r) => r.id) }] : [];
      for (const r of skippedRecs) notes.push(`${r.id} is under \`unwantedRecommendations\` in ${f.file}, so it was not recommended.`);
    }
    if (!ops_.length) continue;
    try {
      const result = applyOps(f.text ?? '', ops_);
      for (const n of result.notes) notes.push(`${f.file}: ${n}`);
      if (result.changes.length) {
        report.push({ file: f.file, created: f.text === null, changes: result.changes });
        writes.push({ file: f.file, text: result.text });
      }
    } catch (err) {
      if (!(err instanceof JsoncError)) throw err;
      problems.push(`${f.file} was left untouched: it could not be read as JSON (${err.message}). Fix it, or add this by hand: ${ops_.map((o) => `${JSON.stringify(o.key)}: ${JSON.stringify(o.values ?? o.value)}`).join('; ')}`);
      // The extra Stylelint file is only useful with the setting that points at it.
      if (f.file === SETTINGS_FILE) extraFiles.length = 0;
    }
  }
  for (const extra of extraFiles) report.push({ file: extra.file, created: Boolean(extra.created), changes: [extra.change] });

  if (!report.length && !problems.length) {
    say('editor-setup: the editor files already have everything this project needs. Nothing to change.');
    for (const n of notes) say(`  ${n}`);
    return 0;
  }
  say('');
  for (const r of report) {
    say(`${dry ? 'Would ' : ''}${r.created ? (dry ? 'create' : 'Created') : (dry ? 'change' : 'Changed')} ${r.file}:`);
    for (const c of r.changes) say(`  + ${c}`);
  }
  for (const n of notes) say(`Note: ${n}`);
  for (const p of problems) warn(`editor-setup: ${p}`);

  if (!dry) {
    for (const w of writes) {
      fs.mkdirSync(path.dirname(path.join(root, w.file)), { recursive: true });
      fs.writeFileSync(path.join(root, w.file), w.text);
    }
    for (const e of extraFiles) fs.writeFileSync(path.join(root, e.file), e.text);
  }

  say('');
  if (dry) say('This was a dry run. Nothing was written.');
  else if (report.length) {
    const ids = recommendations(found, stylelintActive).map((r) => r.id);
    const { name, command } = EDITORS[editor];
    const other = !ids.length ? '' : command
      ? `, or run: ${ids.map((id) => `${command} --install-extension ${id}`).join(' && ')}`
      : `, or search for each in its Extensions panel: ${ids.join(', ')}`;
    say(`Nothing was installed. Open this project's root folder in ${name} and accept the offer to install the recommended extensions${other}.`);
    say(`Commit ${plural(report.length, 'file')} with the rest of the change, so the setup travels with the repo.`);
  }
  return problems.length ? 1 : 0;
}

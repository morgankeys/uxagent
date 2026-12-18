// The theme rules (contract: "Tailwind projects" in design-in-code.md in agents/reference/):
// `primitive-drift` and `theme-drift`, with `tokens.engine` "tailwind". They compare the
// theme with the Figma export and with Tailwind, through `npx uxagent design-tokens --check
// --json`: the validator never reads the export itself, so it and the token build can never
// disagree. The command runs once per installed Tailwind (usually one).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { isExempt } from './settings.mjs';
import { tailwindApps } from './lib/tailwind.mjs';

const code = (s) => `\`${s}\``;
const uxagentBin = () => path.join(path.dirname(fileURLToPath(import.meta.resolve('uxagent/package.json'))), 'bin/uxagent.mjs');

// Runs the token check. Returns the parsed report, or { off: reason } when the command can't
// give one (a customized design-tokens without `--check`, no export).
export function tokensCheck(root, tailwindDir, run = spawnSync) {
  const args = [uxagentBin(), 'design-tokens', '--check', '--json'];
  if (tailwindDir && tailwindDir !== '.') args.push('--tailwind-dir', tailwindDir);
  const res = run(process.execPath, args, { cwd: root, encoding: 'utf8' });
  const outText = String(res.stdout ?? '').trim();
  try {
    return JSON.parse(outText);
  } catch {
    const said = `${outText}\n${String(res.stderr ?? '')}`.trim().split('\n').find(Boolean) ?? '';
    if (/unknown option|--check/i.test(said)) return { off: 'this project\'s design-tokens is customized and has no `--check`. Make it your own again from this release (`npx uxagent customize design-tokens`) to turn them on.' };
    return { off: `\`npx uxagent design-tokens --check --json\` gave no report${said ? `: ${said}` : ''}.` };
  }
}

// The folder of each distinct installed Tailwind, one app folder each.
function tailwindDirs(settings) {
  const dirs = new Map();
  for (const app of tailwindApps(settings)) {
    let key;
    try {
      key = createRequire(path.join(app.dir, 'package.json')).resolve(`${'tailwindcss'}/package.json`);
    } catch {
      key = `missing:${app.folder}`;
    }
    if (!dirs.has(key)) dirs.set(key, app.folder);
  }
  return dirs.size ? [...dirs.values()] : ['.'];
}

// The line of the first alias to a Figma variable in the unpacked mode file, so a finding
// points where the export uses it.
function aliasLine(settings, alias, figmaName) {
  if (!alias) return undefined;
  const rel = `${settings.tokensDir}/unpacked/${alias.collection}/${alias.mode}.tokens.json`;
  let text;
  try {
    text = fs.readFileSync(path.join(settings.root, rel), 'utf8');
  } catch {
    return undefined;
  }
  const short = figmaName.replace(/^[^/]+\//, '');
  const idx = text.split('\n').findIndex((l) => l.includes(`"targetVariableName": "${short}"`) || l.includes(`"targetVariableName":"${short}"`));
  return idx < 0 ? undefined : { file: rel, line: idx + 1 };
}

// Runs both rules. Returns { deviations, explain: [line], notes: [line] }.
export function checkTheme(settings, run = spawnSync) {
  const out = { deviations: [], explain: [], notes: [] };
  if (settings.engine !== 'tailwind') return out;
  if (settings.scope) return out; // The theme is the project's, not an app's: a run on one app leaves it out.
  const themeRel = settings.tokensCss;
  const themeName = path.basename(themeRel);
  const seen = new Set();
  const add = (file, line, rule, detail) => {
    if (isExempt(settings, file, rule)) return;
    const k = `${file}|${line}|${rule}|${detail}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.deviations.push({ file, line, rule, detail });
  };

  const drifted = [];
  let themeDone = false;
  for (const dir of tailwindDirs(settings)) {
    const report = tokensCheck(settings.root, dir, run);
    if (report.off) {
      out.notes.push(`primitive-drift and theme-drift are off: ${report.off}`);
      return out;
    }
    if (!themeDone) {
      themeDone = true;
      for (const p of report.problems ?? []) add(themeRel, 1, 'theme-drift', `The theme can't be built from the export: ${p}`);
      const theme = report.theme;
      if (theme && !theme.exists) add(themeRel, 1, 'theme-drift', `${themeName} doesn't exist yet; the export has a theme to build.`);
      else if (theme) {
        for (const d of theme.differences) {
          const where = code(d.where);
          let detail;
          if (d.actual === null) detail = `${code(d.name)} under ${where} is missing from ${themeName}; the export has it.`;
          else if (d.expected === null) detail = `${code(d.name)} under ${where} is in ${themeName}, but not in the export.`;
          else detail = `${code(d.name)} under ${where} is ${code(d.actual)} in ${themeName}, and the export makes it ${code(d.expected)}.`;
          add(theme.file, d.line ?? 1, 'theme-drift', detail);
        }
      }
    }
    const tw = report.tailwind;
    for (const t of tw?.targets ?? []) {
      const alias = (report.aliases ?? []).find((a) => a.figma === t.figma);
      const at = aliasLine(settings, alias, t.figma) ?? { file: themeRel, line: 1 };
      if (t.differs) {
        const expected = t.expected ?? t.tailwindHex;
        add(at.file, at.line, 'primitive-drift', `${code(t.figma)} (${code(t.variable)}) is ${t.figmaValue} in Figma; Tailwind's value is ${expected}${t.tailwindValue && t.tailwindValue !== expected ? ` (${t.tailwindValue})` : ''}.`);
        drifted.push({ target: t, aliases: (report.aliases ?? []).filter((a) => a.figma === t.figma) });
      }
      // A Tailwind that has moved on from uxagent's mapping doesn't change the theme, which
      // holds literal values (UXA-33), so it is a note, not a deviation.
      if (t.tailwindChanged) out.notes.push(`${code(t.variable)} is ${t.tailwindValue} in the installed Tailwind ${tw.version}; uxagent's mapping, which the theme uses, is for Tailwind ${tw.mappingVersion} (${t.mappingTailwind}). The theme is unchanged.`);
    }
    if (out.deviations.some((d) => d.rule === 'theme-drift') && !out.explain.length) {
      out.explain.push(`  ${themeName} is generated. If it was edited by hand, make the change in Figma instead. Then run \`npx uxagent design-tokens\`, which also builds any export not built yet.`);
    }
    if (drifted.length) out.explain.push(...explainDrift(drifted, tw));
  }
  return out;
}

// The explanation and the fixes for primitive-drift, simplest first, once for all of them.
function explainDrift(drifted, tw) {
  const n = drifted.length;
  const lines = [
    `design-validator: ${n} Tailwind value${n === 1 ? '' : 's'} in Figma differ${n === 1 ? 's' : ''} from Tailwind ${tw.version ?? ''}.`.replace(' .', '.'),
    '  The Tailwind collection in Figma mirrors uxagent\'s mapping of Tailwind, and the theme is',
    '  written with the mapping\'s value, so code shows it while Figma shows another. Fix it in',
    '  Figma, one of three ways:',
    `  1. Restore Tailwind's value. ${drifted.map(({ target: t }) => `Set ${code(t.figma)} to ${t.expected ?? t.tailwindHex}.`).join(' ')}`,
    '  2. Point the variables that use it at another Tailwind colour instead.',
  ];
  for (const { target: t, aliases } of drifted) {
    if (t.nearest) lines.push(`     Closest to ${t.figmaValue}: ${code(t.nearest.figma)} (${t.nearest.hex}).`);
    if (aliases.length) {
      lines.push(`     These use ${code(t.figma)}:`);
      lines.push(`       ${aliases.map((a) => `${code(a.figmaName ?? a.name)} (${a.collection}, ${a.mode})`).join(', ')}`);
    }
  }
  lines.push(
    '  3. If no Tailwind colour fits, make your own palette in its own collection, with names',
    '     Tailwind does not use (`color/brand/600`), and point those variables at it. Export that',
    '     collection too; the token build writes it.',
    '  Then export again and run `npx uxagent design-tokens`.',
  );
  return lines;
}

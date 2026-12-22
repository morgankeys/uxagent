// `npm run refresh-shadcn [-- --commit <sha>]`: refreshes the shadcn starter's pinned copy
// of shadcn/ui's components, for whoever releases uxagent. Not shipped.
//
// It fetches shadcn's repository from GitHub at one commit (by default the one in
// starters/shadcn/stacks/react/stack.json; `--commit main` takes the newest), and writes:
//
//   starters/shadcn/stacks/react/files/   every `registry:ui` item of the new-york-v4
//                                         registry, with lib/utils.ts and the hooks, as
//                                         `npx shadcn add` writes them with the default
//                                         aliases: unchanged but for the
//                                         `@/registry/new-york-v4/…` imports
//   starters/shadcn/stacks/react/stack.json   the commit, the components, and the npm
//                                         packages they import, each pinned to the
//                                         newest version on npm; `styling` names the
//                                         ones every prototype gets (Tailwind, fonts)
//   starters/shadcn/stacks/react/seeds/design-system/supplemental/shadcn.css
//                                         shadcn's own stylesheet (`shadcn/tailwind.css`):
//                                         the shimmer and scroll-fade classes its
//                                         components use, which don't come from Figma. A copy,
//                                         because the package is shadcn's whole CLI
//   scripts/design-tokens/shadcn-theme.json
//                                         shadcn's neutral theme (apps/v4/registry/themes.ts):
//                                         the value of each of its variables in light and
//                                         dark, which the token build writes for a theme
//                                         variable that still has shadcn's value
//   starters/shadcn/stacks/generic/design-system/components/
//                                         one Markdown file per component, read from its
//                                         code: parts, variants, states, and the tokens
//                                         each uses, for a project with no stack
//
// Then: run `npm test`, try a prototype (docs/architecture.md, "Trying the package in a
// real project"), and look at the diff of the copies before committing them.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REACT = path.join(PKG, 'starters/shadcn/stacks/react');
const GENERIC = path.join(PKG, 'starters/shadcn/stacks/generic');
const STACK_JSON = path.join(REACT, 'stack.json');
const SHADCN_THEME = path.join(PKG, 'scripts/design-tokens/shadcn-theme.json');
const THEMES = 'apps/v4/registry/themes.ts';
const THEME_NAME = 'neutral';
const STYLES = 'packages/shadcn/src/tailwind.css';
const SUPPLEMENTAL = path.join(REACT, 'seeds/design-system/supplemental/shadcn.css');
const REPO = 'https://github.com/shadcn-ui/ui';
const REGISTRY = 'apps/v4/registry/new-york-v4';

// Packages every default stack has, beside what the components import: Tailwind v4 and
// its Vite plugin, shadcn's animation utilities, and the fonts the Figma file uses.
const STACK_PACKAGES = ['tailwindcss', '@tailwindcss/vite', 'tw-animate-css', '@fontsource/geist', '@fontsource/geist-mono'];

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim();

// The CLI's default aliases: where `npx shadcn add` puts each kind of file.
const IMPORTS = [
  [`@/registry/new-york-v4/ui/`, '@/components/ui/'],
  [`@/registry/new-york-v4/hooks/`, '@/hooks/'],
  [`@/registry/new-york-v4/lib/`, '@/lib/'],
];
export const rewriteImports = (source) => IMPORTS.reduce((text, [from, to]) => text.replaceAll(`"${from}`, `"${to}`), source);

// uxagent's edits to the copies, so every value they use comes from the theme (UXA-29,
// decisions 2 and 6): each class on the left becomes the class on the right, with its
// variants kept; '' drops the class, when the theme's Dark mode already covers it. Applied
// on every refresh. A class shadcn no longer writes is reported, so the list stays true.
export const THEME_EDITS = [
  ['bg-black/50', 'bg-overlay'],
  ['text-white', 'text-destructive-foreground'],
  ['bg-white', 'bg-slider-thumb'],
  ['ring-[3px]', 'ring-focus'],
  ['ring-3', 'ring-focus'],
  ['rounded-[2px]', 'rounded-xs'],
  ['rounded-[4px]', 'rounded-checkbox'],
  ['rounded-[calc(var(--radius)-5px)]', 'rounded-kbd'],
  ['text-[0.8rem]', 'text-calendar-label'],
  ['border-[1.5px]', 'border-indicator'],
  ['p-[3px]', 'p-tabs-inset'],
  ['ml-[-0.35rem]', '-ml-kbd-offset'],
  ['mr-[-0.35rem]', '-mr-kbd-offset'],
  ['ml-[-0.45rem]', '-ml-button-offset'],
  ['mr-[-0.45rem]', '-mr-button-offset'],
  ['shadow-[0_0_0_1px_var(--sidebar-border)]', 'shadow-sidebar-outline'],
  ['shadow-[0_0_0_1px_var(--sidebar-accent)]', 'shadow-sidebar-outline-hover'],
  ['bg-[oklch(from_var(--primary)_0.93_calc(c*0.4)_h)]', 'bg-bubble-primary'],
  ['bg-[oklch(from_var(--primary)_0.88_calc(c*0.5)_h)]', 'bg-bubble-primary-hover'],
  ['bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]', 'bg-bubble-secondary-hover'],
  ['bg-[color-mix(in_oklch,var(--muted),var(--foreground)_5%)]', 'bg-bubble-muted-hover'],
  ['dark:*:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.3_calc(c*0.4)_h)]', ''],
  ['dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-[oklch(from_var(--primary)_0.35_calc(c*0.5)_h)]', ''],
];

// Files the starter keeps as its own, not shadcn's: lib/utils.ts configures cn() with the
// theme's names, so class merging keeps `ring-focus` beside `ring-ring/50`.
export const OWN_FILES = ['src/lib/utils.ts'];

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

// The copy with THEME_EDITS applied, and the edits that matched nothing. A class is
// matched whole: after a space, a quote, a backtick or a variant's colon, and before a
// space, a quote or a backtick. A class with variants is matched by its utility.
export function applyThemeEdits(source) {
  let text = source;
  const used = new Set();
  for (const [from, to] of THEME_EDITS) {
    const full = from.includes(':');
    const re = full
      ? new RegExp(`(^|[\\s"'\`])${escapeRe(from)}(?=[\\s"'\`])`, 'g')
      : new RegExp(`(^|[\\s"'\`:])${escapeRe(from)}(?=[\\s"'\`])`, 'g');
    text = text.replace(re, (_m, pre) => {
      used.add(from);
      return to ? `${pre}${to}` : pre === ' ' || pre === '' ? '' : pre;
    });
  }
  // A dropped class leaves a double space, or a space before the quote.
  text = text.replace(/"([^"\n]*)"/g, (m, inner) => (/ {2}|^ | $/.test(inner) && used.size ? `"${inner.replace(/ {2,}/g, ' ').trim()}"` : m));
  return { text, used };
}

// uxagent's edits to the variables the copies read by shadcn's bare names (UXA-33):
// everything reads the design system's theme, through its namespace, so the token build
// writes no bare names. `var(--popover)` becomes `var(--ds-color-popover)`, `var(--radius)`
// `var(--ds-radius)`. Applied on every refresh; `rename-namespace` carries them to another
// namespace in a project.
export const BARE_NAMES = [
  'background', 'foreground', 'card', 'card-foreground', 'popover', 'popover-foreground',
  'primary', 'primary-foreground', 'secondary', 'secondary-foreground', 'muted', 'muted-foreground',
  'accent', 'accent-foreground', 'destructive', 'destructive-foreground', 'border', 'input', 'ring',
  'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5',
  'sidebar', 'sidebar-foreground', 'sidebar-primary', 'sidebar-primary-foreground', 'sidebar-accent',
  'sidebar-accent-foreground', 'sidebar-border', 'sidebar-ring', 'radius',
];
export function applyNameEdits(source, namespace = 'ds') {
  let count = 0;
  const text = source.replace(/var\(--([a-z0-9-]+)\)/g, (m, name) => {
    if (!BARE_NAMES.includes(name)) return m;
    count++;
    return name === 'radius' ? `var(--${namespace}-radius)` : `var(--${namespace}-color-${name})`;
  });
  return { text, count };
}

// shadcn's theme `name` from themes.ts: { light: { primary: 'oklch(…)', … }, dark: { … } }.
export function readShadcnTheme(source, name = THEME_NAME) {
  const start = source.indexOf(`name: "${name}"`);
  if (start < 0) throw new Error(`${THEMES} has no theme named ${name}.`);
  const out = {};
  for (const mode of ['light', 'dark']) {
    const open = source.indexOf(`${mode}: {`, start);
    const close = source.indexOf('}', open);
    if (open < 0 || close < 0) throw new Error(`${THEMES}: the ${name} theme has no ${mode} values.`);
    out[mode] = {};
    for (const [, key, value] of source.slice(open, close).matchAll(/^\s*"?([a-z0-9-]+)"?:\s*"([^"]+)"/gm)) out[mode][key] = value;
  }
  return out;
}

// shadcn's stylesheet as the starter ships it: unchanged, under a line that says what it is.
export const supplementalCss = (css, sha) => `/* The styles shadcn/ui's components use that don't come from Figma: shimmer and
   scroll-fade, with the variants and keyframes shadcn ships beside them. Copied from
   shadcn/ui (MIT), ${STYLES} at ${sha.slice(0, 7)}. */

${css}`;

export function shadcnThemeJson(theme, sha) {
  return `${JSON.stringify({
    $comment: 'Written by `npm run refresh-shadcn` (tools/refresh-shadcn.mjs) from shadcn\'s themes.ts. Do not edit by hand.',
    source: { repository: REPO, commit: sha, file: THEMES, theme: THEME_NAME },
    ...theme,
  }, null, 2)}\n`;
}

// The npm packages a file imports: not relative, not an alias, not React itself.
export function packagesOf(source) {
  const names = new Set();
  for (const [, spec] of source.matchAll(/from\s+"([^"]+)"/g)) {
    if (spec.startsWith('.') || spec.startsWith('@/')) continue;
    const name = spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0];
    if (!['react', 'react-dom'].includes(name)) names.add(name);
  }
  return [...names];
}

function fetchRegistry(commit) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shadcn-'));
  run('git', ['init', '-q', dir]);
  run('git', ['-C', dir, 'remote', 'add', 'origin', REPO]);
  run('git', ['-C', dir, 'fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', commit], { timeout: 300000 });
  run('git', ['-C', dir, 'sparse-checkout', 'set', '--no-cone', `${REGISTRY}/ui`, `${REGISTRY}/lib`, `${REGISTRY}/hooks`, THEMES, STYLES]);
  run('git', ['-C', dir, 'checkout', '-q', 'FETCH_HEAD']);
  return { dir: path.join(dir, REGISTRY), themes: path.join(dir, THEMES), styles: path.join(dir, STYLES), sha: run('git', ['-C', dir, 'rev-parse', 'HEAD']) };
}

// ---- the generic description of a component, read from its code ------------------------

const STATE_PREFIXES = [
  ['hover', /^(?:\[a&\]:)?hover:/],
  ['focus-visible', /^focus-visible:/],
  ['focus', /^focus:/],
  ['active', /^active:/],
  ['disabled', /^(?:disabled|has-disabled|group-data-\[disabled=true\]|data-\[disabled\]|peer-disabled|aria-disabled):/],
  ['invalid', /^(?:aria-invalid|group-data-\[invalid\]|data-\[invalid\]):/],
  ['open', /^data-\[state=open\]:/],
  ['closed', /^data-\[state=closed\]:/],
  ['checked', /^data-\[state=checked\]:/],
  ['selected', /^(?:data-\[selected=true\]|aria-selected):/],
  ['dark', /^dark:/],
];

// The theme tokens a class uses: `bg-primary/90` is the colour `primary`, `rounded-md` the
// radius `md`.
const COLORS = ['background', 'foreground', 'card', 'card-foreground', 'popover', 'popover-foreground', 'primary', 'primary-foreground', 'secondary', 'secondary-foreground', 'muted', 'muted-foreground', 'accent', 'accent-foreground', 'destructive', 'border', 'input', 'ring', 'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'sidebar', 'sidebar-foreground', 'sidebar-primary', 'sidebar-primary-foreground', 'sidebar-accent', 'sidebar-accent-foreground', 'sidebar-border', 'sidebar-ring'];
function tokensOf(cls) {
  const bare = cls.split(':').at(-1).replace(/^!/, '');
  const color = /^(?:bg|text|border(?:-[trblxy])?|ring|ring-offset|outline|fill|stroke|from|to|via|divide|placeholder|caret|accent|shadow)-([a-z0-9-]+?)(?:\/\d+)?$/.exec(bare);
  if (color && COLORS.includes(color[1])) return [`colour \`${color[1]}\``];
  const radius = /^rounded(?:-[trbl]{1,2})?(?:-(xs|sm|md|lg|xl|2xl|3xl|4xl|full|none))?$/.exec(bare);
  if (radius) return [`radius \`${radius[1] ?? 'base'}\``];
  const shadow = /^shadow(?:-(2xs|xs|sm|md|lg|xl|2xl|none))?$/.exec(bare);
  if (shadow) return [`shadow \`${shadow[1] ?? 'sm'}\``];
  const text = /^text-(xs|sm|base|lg|xl|[2-9]xl)$/.exec(bare);
  if (text) return [`type size \`${text[1]}\``];
  const weight = /^font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black)$/.exec(bare);
  if (weight) return [`font weight \`${weight[1]}\``];
  if (/^font-(sans|mono)$/.test(bare)) return [`font \`${bare.slice(5)}\``];
  return [];
}

function stateOf(cls) {
  for (const [state, re] of STATE_PREFIXES) if (re.test(cls)) return state;
  return 'default';
}

// Every top-level `function Name(…)` and the text up to the next one.
function functionsOf(source) {
  const starts = [...source.matchAll(/^(?:export\s+)?function\s+([A-Z]\w*)\s*\(/gm)];
  return starts.map((m, i) => ({ name: m[1], body: source.slice(m.index, starts[i + 1]?.index ?? source.length) }));
}

// The strings of a `cva(…)` call: its base, and `{ variant: { value: classes } }`.
function cvasOf(source) {
  const out = [];
  for (const m of source.matchAll(/const\s+(\w+)\s*=\s*cva\(\s*"([^"]*)"/g)) {
    const rest = source.slice(m.index + m[0].length);
    const variants = {};
    const block = /variants:\s*\{([\s\S]*?)\n {4}\},?\n/.exec(rest);
    if (block) {
      for (const v of block[1].matchAll(/\n {6}([\w-]+|"[^"]+"):\s*\{([\s\S]*?)\n {6}\}/g)) {
        const values = {};
        for (const pair of v[2].matchAll(/([\w-]+|"[^"]+"):\s*\n?\s*"([^"]*)"/g)) values[pair[1].replaceAll('"', '')] = pair[2];
        variants[v[1].replaceAll('"', '')] = values;
      }
    }
    const defaults = {};
    const def = /defaultVariants:\s*\{([\s\S]*?)\}/.exec(rest);
    if (def) for (const d of def[1].matchAll(/([\w-]+):\s*"([^"]*)"/g)) defaults[d[1]] = d[2];
    out.push({ name: m[1], base: m[2], variants, defaults });
  }
  return out;
}

const classesIn = (text) => [...text.matchAll(/(?:className=|cn\(\s*|cva\(\s*)"([^"]*)"/g)].flatMap((m) => m[1].split(/\s+/).filter(Boolean));
const title = (name) => name.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

function byState(classes) {
  const states = new Map();
  for (const cls of classes) {
    const state = stateOf(cls);
    if (!states.has(state)) states.set(state, []);
    states.get(state).push(cls);
  }
  return states;
}

export function describeComponent(name, source) {
  const lines = [
    `# ${title(name)}`,
    '',
    `Written from shadcn/ui's \`${name}\` component (new-york-v4) by \`refresh-shadcn\`. It describes`,
    'the component without tying it to a framework, so it can be built in any stack. Class',
    'names are Tailwind\'s, as shadcn writes them; the tokens they use are listed in words.',
    '',
    '## Parts',
    '',
    '| Part | Slot | Element or primitive |',
    '| --- | --- | --- |',
  ];
  const parts = functionsOf(source).filter((f) => /data-slot="/.test(f.body));
  for (const part of parts) {
    const slot = /data-slot="([\w-]+)"/.exec(part.body)[1];
    const element = /React\.ComponentProps<\s*(?:typeof\s+)?([\w."]+)/.exec(part.body)?.[1]?.replaceAll('"', '') ?? '';
    lines.push(`| \`${part.name}\` | \`${slot}\` | ${element ? `\`${element}\`` : ''} |`);
  }
  const cvas = cvasOf(source);
  lines.push('', '## Variants', '');
  const withVariants = cvas.filter((c) => Object.keys(c.variants).length);
  if (!withVariants.length) lines.push('None.');
  for (const c of withVariants) {
    for (const [variant, values] of Object.entries(c.variants)) {
      lines.push(`\`${variant}\` (from \`${c.name}\`, default \`${c.defaults[variant] ?? 'none'}\`):`, '');
      lines.push('| Value | Classes | Tokens |', '| --- | --- | --- |');
      for (const [value, classes] of Object.entries(values)) {
        const tokens = [...new Set(classes.split(/\s+/).flatMap(tokensOf))];
        lines.push(`| \`${value}\` | ${classes ? `\`${classes}\`` : 'none'} | ${tokens.join(', ')} |`);
      }
      lines.push('');
    }
  }
  if (withVariants.length) lines.pop();
  lines.push('', '## States', '', 'What each state changes, by part, from the classes the part always has.', '');
  const all = [];
  for (const part of parts) {
    const slot = /data-slot="([\w-]+)"/.exec(part.body)[1];
    const own = [...classesIn(part.body), ...cvas.filter((c) => part.body.includes(`${c.name}(`)).flatMap((c) => c.base.split(/\s+/))];
    const states = byState(own);
    states.delete('default');
    if (!states.size) continue;
    all.push([slot, states]);
  }
  if (!all.length) lines.push('No state of its own.');
  else {
    lines.push('| Part | State | Classes |', '| --- | --- | --- |');
    for (const [slot, states] of all) for (const [state, classes] of states) lines.push(`| \`${slot}\` | ${state} | \`${classes.join(' ')}\` |`);
  }
  lines.push('', '## Tokens', '', 'The tokens each part uses, in any state or variant.', '', '| Part | Tokens |', '| --- | --- |');
  for (const part of parts) {
    const slot = /data-slot="([\w-]+)"/.exec(part.body)[1];
    const own = [...classesIn(part.body), ...cvas.filter((c) => part.body.includes(`${c.name}(`)).flatMap((c) => [c.base, ...Object.values(c.variants).flatMap(Object.values)].join(' ').split(/\s+/))];
    const tokens = [...new Set(own.flatMap(tokensOf))];
    lines.push(`| \`${slot}\` | ${tokens.join(', ') || 'none'} |`);
  }
  lines.push('', '## Figma', '', `\`${title(name)}\` in the starter's Figma file, where it has one.`, '');
  return lines.join('\n');
}

// ---- writing it all ------------------------------------------------------------------

function latest(name) {
  return run('npm', ['view', name, 'version'], { timeout: 120000 });
}

async function main() {
  const { values } = parseArgs({ options: { commit: { type: 'string' } } });
  const pinned = fs.existsSync(STACK_JSON) ? JSON.parse(fs.readFileSync(STACK_JSON, 'utf8')) : null;
  const commit = values.commit ?? pinned?.source?.commit;
  if (!commit) throw new Error('Give a commit: `npm run refresh-shadcn -- --commit <sha|main>`.');
  console.log(`Fetching ${REPO} at ${commit}…`);
  const { dir, themes, styles, sha } = fetchRegistry(commit);

  const files = new Map(); // path in files/ -> content
  const components = fs.readdirSync(path.join(dir, 'ui')).filter((f) => f.endsWith('.tsx')).map((f) => f.slice(0, -4)).sort();
  const editsUsed = new Set();
  for (const name of components) {
    const { text: edited, used } = applyThemeEdits(rewriteImports(fs.readFileSync(path.join(dir, 'ui', `${name}.tsx`), 'utf8')));
    const { text } = applyNameEdits(edited);
    for (const u of used) editsUsed.add(u);
    files.set(`src/components/ui/${name}.tsx`, text);
  }
  const unused = THEME_EDITS.filter(([from]) => !editsUsed.has(from)).map(([from]) => from);
  if (unused.length) console.warn(`refresh-shadcn: these theme edits matched nothing, so shadcn no longer writes the class; check THEME_EDITS: ${unused.join(', ')}`);
  for (const folder of ['lib', 'hooks']) {
    for (const f of fs.readdirSync(path.join(dir, folder)).filter((x) => /^[^_].*\.tsx?$/.test(x)).sort()) {
      files.set(`src/${folder}/${f}`, rewriteImports(fs.readFileSync(path.join(dir, folder, f), 'utf8')));
    }
  }
  // lib/utils.ts is the starter's own: its cn() knows the theme's names (OWN_FILES).
  for (const rel of OWN_FILES) files.set(rel, fs.readFileSync(path.join(REACT, 'files', rel), 'utf8'));
  const imported = [...new Set([...files.values()].flatMap(packagesOf))].sort();
  console.log(`Pinning ${imported.length + STACK_PACKAGES.length} packages to their newest versions on npm…`);
  const pin = (names) => Object.fromEntries(names.sort().map((n) => [n, latest(n)]));

  fs.rmSync(path.join(REACT, 'files'), { recursive: true, force: true });
  for (const [rel, content] of files) {
    const out = path.join(REACT, 'files', rel);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, content);
  }
  const stack = {
    $comment: 'Written by `npm run refresh-shadcn` (tools/refresh-shadcn.mjs). Do not edit by hand.',
    source: { repository: REPO, commit: sha, registry: 'new-york-v4' },
    components,
    // What every prototype of the workspace gets, whatever its stack; the rest is for the
    // components.
    styling: STACK_PACKAGES,
    dependencies: pin([...imported, ...STACK_PACKAGES]),
  };
  fs.writeFileSync(STACK_JSON, `${JSON.stringify(stack, null, 2)}\n`);
  fs.writeFileSync(SHADCN_THEME, shadcnThemeJson(readShadcnTheme(fs.readFileSync(themes, 'utf8')), sha));

  fs.mkdirSync(path.dirname(SUPPLEMENTAL), { recursive: true });
  fs.writeFileSync(SUPPLEMENTAL, supplementalCss(fs.readFileSync(styles, 'utf8'), sha));

  fs.rmSync(GENERIC, { recursive: true, force: true });
  const described = path.join(GENERIC, 'design-system/components');
  fs.mkdirSync(described, { recursive: true });
  for (const name of components) {
    fs.writeFileSync(path.join(described, `${name}.md`), describeComponent(name, files.get(`src/components/ui/${name}.tsx`)));
  }
  console.log(`Wrote ${components.length} components at ${sha.slice(0, 7)} to ${path.relative(PKG, REACT)}/ and ${path.relative(PKG, GENERIC)}/.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`refresh-shadcn: ${err.message}`);
    process.exit(1);
  });
}

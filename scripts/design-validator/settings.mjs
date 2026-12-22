// Builds the validator's settings from the project's `.uxagent/config.json` (through
// `loadConfig()`) and the files it points to: the token prefix (`tokens.namespace`), the
// apps' folders, and the `validate` key. Cached per project root, so every rule in a run
// shares one copy, until one of the files it was read from changes.
import fs from 'node:fs';
import path from 'node:path';
import { ConfigError, loadConfig } from 'uxagent/config';
import { UnknownPropertySet, propertyList, tokenPattern } from './lib/patterns.mjs';

export { ConfigError };

export const DEVIATION_RULES = [
  'hardcoded-color',
  'raw-spacing',
  'raw-border-radius',
  'non-token-font-family',
  'raw-font-size',
  'raw-typography',
  'non-token-variable',
  'local-token-override',
  'token-wrong-property',
  'token-not-for-direct-use',
  'token-wrong-context',
  'token-unpaired',
  'token-unclassified',
  'style-partial',
  'third-party-component',
  'primitive-drift',
  'theme-drift',
  'stray-theme-variable',
  'primitive-class',
  'arbitrary-value',
  'off-scale-spacing',
  'dark-variant-on-semantic',
  'unknown-class',
  'bare-theme-variable',
];
// Deviations the component checks find by reading imports (components.mjs), not Stylelint.
export const COMPONENT_RULES = ['third-party-component'];
// Deviations that compare the theme with the Figma export and with Tailwind (theme.mjs),
// with `tokens.engine` "tailwind". Their fix is in Figma or a rebuild, so the summary
// prints them first, under their own heading.
export const THEME_RULES = ['primitive-drift', 'theme-drift'];
// Deviations in the class names of apps that use Tailwind (classes.mjs).
export const CLASS_RULES = ['primitive-class', 'arbitrary-value', 'off-scale-spacing', 'dark-variant-on-semantic', 'unknown-class'];
// Scoping errors: never in the backlog, always fail `validate`.
export const GATE_RULES = ['unscoped-style', 'global-component-leak'];
export const ALL_RULES = [...DEVIATION_RULES, ...GATE_RULES];
// The rules Stylelint runs (plugin.mjs).
export const STYLE_RULES = ALL_RULES.filter((r) => ![...COMPONENT_RULES, ...THEME_RULES, ...CLASS_RULES].includes(r));
// The rules that run on an inline style in JSX (inline-styles.mjs): every style rule but
// the scoping errors. An inline style reaches its own element only, and has no selector.
export const INLINE_RULES = STYLE_RULES.filter((r) => !GATE_RULES.includes(r));

// An inline style in JSX is checked as CSS built from it: one rule per style object, under
// one of these selectors. The second marks an object with entries that could not be read
// (a spread, a computed value), so a rule that reports what a block leaves out skips it.
// The selectors are never matched against anything.
export const INLINE_SELECTOR = 'inline-style';
export const INLINE_OPEN_SELECTOR = 'inline-style[open]';

const DEFAULT_ALLOWED_VALUES = [
  '0', 'auto', 'inherit', 'initial', 'unset', 'revert', 'revert-layer', 'transparent', 'currentcolor', 'none',
];

// Tailwind 4's theme namespaces, longest first so `--text-shadow-*` is not read as `--text-*`.
// A variable in one of them is Tailwind's (or the bridge's, which redefines Tailwind's
// names); one in a namespace outside `validate.tailwind.semantic` may be used straight
// from Tailwind's defaults.
export const TAILWIND_NAMESPACES = [
  'outline-width', 'border-width', 'ring-width', 'inset-shadow', 'drop-shadow', 'text-shadow', 'font-weight', 'breakpoint', 'container', 'perspective',
  'tracking', 'leading', 'radius', 'shadow', 'aspect', 'animate', 'color', 'blur', 'ease', 'text', 'font', 'spacing', 'default',
];

// The Tailwind namespace of a variable (`--color-blue-600` → `color`), or undefined.
export function tailwindNamespace(name) {
  return TAILWIND_NAMESPACES.find((ns) => name === `--${ns}` || name.startsWith(`--${ns}-`));
}

// The style files checked under each app's folder when `validate.include` is not set.
export const STYLE_FILES = '**/*.{css,svelte,vue,astro}';

// The frameworks whose <style> blocks the validator knows how to read, and how each one
// marks a block as not scoped (see `blockScope` in plugin.mjs).
export const FRAMEWORKS = ['svelte', 'vue', 'astro'];

// Component file types it knows out of the box, each with the framework it behaves like.
// `validate.componentExtensions` in .uxagent/config.json adds to or overrides these.
export const COMPONENT_EXTENSIONS = {
  '.svelte': 'svelte',
  '.vue': 'vue',
  '.astro': 'astro',
};

// The component extensions for a project's `validate` config: the defaults plus
// `componentExtensions`, which maps an extension (with or without the dot) to a framework.
export function resolveComponentExtensions(validate = {}) {
  const out = { ...COMPONENT_EXTENSIONS };
  const extra = validate.componentExtensions ?? {};
  if (typeof extra !== 'object' || Array.isArray(extra)) {
    throw new ConfigError('`validate.componentExtensions` in .uxagent/config.json must map a file extension to a framework, e.g. { ".mdx": "astro" }.');
  }
  for (const [ext, framework] of Object.entries(extra)) {
    if (!FRAMEWORKS.includes(framework)) {
      throw new ConfigError(
        `\`validate.componentExtensions\` in .uxagent/config.json maps ${ext} to \`${framework}\`. Use one of: ${FRAMEWORKS.join(', ')}.`,
      );
    }
    out[`.${ext.replace(/^\./, '')}`.toLowerCase()] = framework;
  }
  return out;
}

// The stylesheets under `dir`, and the folders that hold them (a file added to a folder
// changes the folder, which is how a new stylesheet is noticed).
function supplementalFiles(dir) {
  if (!fs.existsSync(dir)) return { sheets: [], folders: [dir] };
  const entries = fs.readdirSync(dir, { withFileTypes: true, recursive: true });
  return {
    sheets: entries.filter((e) => e.isFile() && e.name.endsWith('.css')).map((e) => path.join(e.parentPath, e.name)),
    folders: [dir, ...entries.filter((e) => e.isDirectory()).map((e) => path.join(e.parentPath, e.name))],
  };
}

// The CSS variables those stylesheets define, by declaration or `@property`.
function supplementalVariables(sheets) {
  const names = new Set();
  for (const sheet of sheets) {
    const css = fs.readFileSync(sheet, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, name] of css.matchAll(/(?:^|[{};])\s*(?:@property\s+)?(--[\w-]+)\s*[:{]/g)) names.add(name);
  }
  return names;
}

// Project root -> { settings, files, stamp }. `files` are the files the settings were read
// from, and `stamp` what they looked like then (see `stampOf`).
const cache = new Map();

// The modification time and size of each file, or that it is missing. A long-lived process
// (an editor's Stylelint) reads the settings again when any of them changes.
function stampOf(files) {
  return files
    .map((file) => {
      try {
        const stat = fs.statSync(file);
        return `${stat.mtimeMs}:${stat.size}`;
      } catch {
        return 'missing';
      }
    })
    .join('|');
}

const CONFIG = '.uxagent/config.json';

const readJson = (file, what) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return undefined;
    throw new ConfigError(`Could not read ${what} at ${file}: ${err.message}`);
  }
};

const asList = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);

// A list of strings from the config (one string is a list of one), or a ConfigError that
// names the key.
function stringList(value, key) {
  const list = asList(value);
  for (const v of list) {
    if (typeof v !== 'string' || !v) throw new ConfigError(`\`${key}\` in ${CONFIG} must be a list of strings; it has ${JSON.stringify(v)}.`);
  }
  return list;
}

// A glob or path as the validator matches it: from the project root, with forward slashes
// and no leading `./`. A backslash before a glob character is an escape and stays.
export function normalizeGlob(glob) {
  return glob.replace(/\\(?![*?[\]{}()!+@\\])/g, '/').replace(/^(?:\.\/+)+/, '');
}
const globList = (value, key) => stringList(value, key).map(normalizeGlob);

export function loadSettings(root) {
  const abs = path.resolve(root);
  const cached = cache.get(abs);
  if (cached && cached.stamp === stampOf(cached.files)) return cached.settings;
  cache.delete(abs);

  const config = loadConfig({ root: abs });
  const raw = config.validate;

  const usageMapPath = config.abs(config.paths.usageMap);
  const stylesPath = config.abs(config.paths.styles);
  const manifestPath = config.abs(raw.manifest);
  const supplemental = supplementalFiles(config.abs(config.paths.supplemental));
  const files = [config.configPath, usageMapPath, manifestPath, stylesPath, ...supplemental.folders, ...supplemental.sheets];
  const stamp = stampOf(files);

  const usageMap = readJson(usageMapPath, 'the token usage map');
  if (usageMap === undefined) throw new ConfigError(`No token usage map at ${usageMapPath}.`);

  // The one source of the token prefix is `tokens.namespace` in the config.
  const { namespace } = config.tokens;

  const manifest = readJson(manifestPath, 'the token manifest');

  const exemptions = asList(raw.exemptions).map((e, i) => {
    if (!e || typeof e !== 'object' || Array.isArray(e)) {
      throw new ConfigError(`\`validate.exemptions[${i}]\` in ${CONFIG} must be an object with \`files\`, \`rules\`, and \`why\`.`);
    }
    const files = globList(e.files, `validate.exemptions[${i}].files`);
    const rules = stringList(e.rules, `validate.exemptions[${i}].rules`);
    const gate = rules.filter((r) => GATE_RULES.includes(r));
    if (gate.length) {
      throw new ConfigError(
        `Exemption for ${e.files} lists ${gate.join(', ')}. Scoping errors can't be exempted; move the style to its home instead.`,
      );
    }
    // A rule id that matches nothing would exempt nothing, and say nothing.
    const unknown = rules.find((r) => !DEVIATION_RULES.includes(r));
    if (unknown !== undefined) {
      const bare = unknown.replace(/^ds\//, '');
      throw new ConfigError(
        `Exemption for ${e.files} lists \`${unknown}\`, which is not a rule. ${
          bare !== unknown && DEVIATION_RULES.includes(bare) ? `Write it without \`ds/\`: \`${bare}\`.` : `The rules an exemption can name: ${DEVIATION_RULES.join(', ')}.`
        }`,
      );
    }
    if (!e.why) throw new ConfigError(`Exemption for ${e.files} has no \`why\`.`);
    if (e.classes !== undefined && (!Array.isArray(e.classes) || !e.classes.every((c) => typeof c === 'string' && c))) {
      throw new ConfigError(`Exemption for ${e.files} has \`classes\` that is not a list of classes.`);
    }
    return { files, rules, classes: e.classes ? new Set(e.classes) : undefined };
  });

  const allowedGlobalClasses = asList(raw.allowedGlobalClasses).map((c) => {
    if (!c || typeof c !== 'object' || typeof c.class !== 'string' || !c.class || !c.for) {
      throw new ConfigError('Each allowed global class needs `class` (without the dot) and `for`.');
    }
    return c.class.replace(/^\./, '');
  });

  // With `tokens.engine` "tailwind", the token build gives a token in one of Tailwind's theme
  // namespaces Tailwind's name as well (the bridge: `--color-primary: var(--ds-color-primary)`
  // in `@theme inline`), and the manifest records that name on the token as `bridge`.
  const engine = config.modules.tokens === false ? null : config.tokens.engine;
  const bridge = new Map();
  let bridgeKnown = false;
  for (const [token, entry] of Object.entries(manifest ?? {})) {
    if (!Array.isArray(entry?.bridge)) continue;
    bridgeKnown = true;
    for (const name of entry.bridge) bridge.set(name, token);
  }
  const tailwind = raw.tailwind;

  const settings = {
    root: config.root,
    configPath: config.configPath,
    mode: config.mode,
    namespace,
    prefix: `--${namespace}-`,
    engine,
    bridge,
    bridgeKnown,
    tailwind: {
      ...tailwind,
      // Whether the class checks run in apps that use Tailwind.
      classes: tailwind.classes ?? engine === 'tailwind',
      semantic: new Set(tailwind.semantic),
      spacingSteps: new Set(tailwind.spacingSteps),
      knownClasses: new Set(tailwind.knownClasses.map((c) => c.class)),
    },
    tokensCss: config.tokens.css,
    tokensDir: config.paths.tokens,
    apps: config.apps,
    include: raw.include ? globList(raw.include, 'validate.include') : config.sourceGlobs(STYLE_FILES),
    ignore: globList(raw.ignore, 'validate.ignore'),
    // The supplemental folder is a source of the design system, as the token CSS is, so
    // nothing in it is a deviation, and code may use the variables its CSS defines.
    tokenFiles: [...new Set([...globList(raw.tokenFiles, 'validate.tokenFiles'), `${config.paths.supplemental}/**`])],
    supplementalVariables: supplementalVariables(supplemental.sheets),
    globalStylesheets: globList(raw.globalStylesheets, 'validate.globalStylesheets'),
    componentExtensions: resolveComponentExtensions(raw),
    allowedGlobalClasses: new Set(allowedGlobalClasses),
    allowedValues: new Set([...DEFAULT_ALLOWED_VALUES, ...stringList(raw.allowedValues, 'validate.allowedValues')].map((v) => v.toLowerCase())),
    allowedVariables: stringList(raw.allowedVariables, 'validate.allowedVariables').map((p) => tokenPattern(p.replace(/^--/, ''))),
    exemptions,
    backlogPath: config.abs(config.paths.backlog),
    manifestPath,
    manifest,
    usage: compileUsageMap(usageMap, config.paths.usageMap),
    styles: compileStyles(readJson(stylesPath, 'the compound styles'), namespace, config.paths.styles),
    ...componentSettings(config, raw),
    // Narrows the run to one app (`--app <name>`). Throws a ConfigError that lists the
    // apps when there is none of that name.
    forApp(name) {
      const folders = config.sourceFolders(name);
      return {
        ...settings,
        include: raw.include ? settings.include : config.sourceGlobs(STYLE_FILES, name),
        sourceFolders: folders,
        scope: { app: name, folders },
      };
    },
  };
  cache.set(abs, { settings, files, stamp });
  return settings;
}

// Whether a root-relative file is inside the run's scope. A run without `--app` covers
// every file.
export function inScope(settings, rel) {
  if (!settings.scope) return true;
  return settings.scope.folders.some((folder) => folder === '.' || rel === folder || rel.startsWith(`${folder}/`));
}

// Settings for the component checks, which read every app's folder.
export function componentSettings(config, raw = {}) {
  const components = raw.components ?? {};
  if (typeof components !== 'object' || Array.isArray(components)) {
    throw new ConfigError('`validate.components` in .uxagent/config.json must be an object, e.g. { "allow": ["@radix-ui/*"] }.');
  }
  const allow = asList(components.allow);
  for (const entry of allow) {
    if (typeof entry !== 'string' || !entry || entry.slice(0, -2).includes('*') || (entry.includes('*') && !entry.endsWith('/*'))) {
      throw new ConfigError(
        `\`validate.components.allow\` in .uxagent/config.json has \`${entry}\`. Each entry is a package name, or a family ending in \`/*\` such as \`@radix-ui/*\`.`,
      );
    }
  }
  return {
    componentAllow: allow,
    sourceFolders: config.sourceFolders(),
    registryPath: config.abs(config.paths.registry),
  };
}

// Checks the usage map as it compiles it: what it cannot use is a ConfigError that names
// the file (`rel`) and the key, since the map is a file the project writes by hand.
function compileUsageMap(map, rel = 'the usage map') {
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  const isStrings = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string' && x);
  const bad = (what) => new ConfigError(`${rel}: ${what}`);
  if (!isObject(map)) throw new ConfigError(`${rel} must be an object with \`groups\`.`);

  const sets = map.propertySets ?? {};
  if (!isObject(sets)) throw bad('`propertySets` must be an object that maps a name to a list of property patterns.');
  // A list of property patterns as a matcher. `key` is where the list is, for the message.
  const properties = (list, key) => {
    if (!isStrings(list)) throw bad(`${key} must be a list of property patterns.`);
    try {
      return propertyList(list, sets);
    } catch (err) {
      if (!(err instanceof UnknownPropertySet)) throw err;
      throw bad(`${key} names the property set \`${err.entry}\`, which \`propertySets\` does not define.`);
    }
  };
  for (const [name, list] of Object.entries(sets)) {
    if (!name.startsWith('$')) properties(list, `\`propertySets.${name}\``);
  }

  const scopes = {};
  if (!isObject(map.figmaScopes ?? {})) throw bad('`figmaScopes` must be an object that maps a Figma scope to a list of property patterns.');
  for (const [scope, list] of Object.entries(map.figmaScopes ?? {})) {
    if (!scope.startsWith('$')) scopes[scope] = properties(list, `\`figmaScopes.${scope}\``);
  }

  if (!Array.isArray(map.groups ?? [])) throw bad('`groups` must be a list of groups.');
  const groups = (map.groups ?? []).map((g, i) => {
    if (!isObject(g)) throw bad(`\`groups[${i}]\` must be an object with \`id\` and \`match\`.`);
    const at = (key) => `\`groups[${i}]${key}\`${typeof g.id === 'string' ? ` (\`${g.id}\`)` : ''}`;
    if (typeof g.match !== 'string' || !g.match) throw bad(`${at('')} needs \`match\`, the pattern of the token names it covers, such as "color-*".`);
    if (g.selectors !== undefined && !isStrings(g.selectors)) throw bad(`${at('.selectors')} must be a list of strings.`);
    if (g.pairs !== undefined && !Array.isArray(g.pairs)) throw bad(`${at('.pairs')} must be a list.`);
    return {
      id: g.id,
      collection: g.collection,
      match: tokenPattern(g.match),
      properties: g.properties ? properties(g.properties, at('.properties')) : undefined,
      direct: g.direct !== false,
      selectors: g.selectors,
      pairs: (g.pairs ?? []).map((p, k) => {
        if (!isObject(p) || !Array.isArray(p.properties) || !isStrings(p.tokens)) throw bad(`${at(`.pairs[${k}]`)} needs \`properties\` and \`tokens\`, each a list.`);
        return { properties: properties(p.properties, at(`.pairs[${k}].properties`)), tokens: p.tokens };
      }),
    };
  });
  return { scopes, groups };
}

// The compound styles in `design-system/tokens/styles.json` (the token script checks the
// file in full when it builds; this reads only what the `style-partial` rule needs).
// Returns [{ name, className, properties: { prop: token }, triggers: Set(prop) }]. A
// property is a trigger when no other style sets it from the same token, so a family
// token shared by several type styles does not tie a block to any one of them.
export function compileStyles(json, namespace, rel = 'styles.json') {
  if (json === undefined) return [];
  // A file with only `shadows` (Figma's effect styles) has no compound styles.
  const styles = json && typeof json === 'object' && json.styles === undefined && json.shadows !== undefined ? {} : json?.styles;
  if (!styles || typeof styles !== 'object' || Array.isArray(styles)) {
    throw new ConfigError(`${rel} should hold \`styles\`, an object that maps each style to its \`properties\`. \`npx uxagent design-tokens\` says what is wrong with it.`);
  }
  const out = [];
  for (const [name, style] of Object.entries(styles)) {
    const props = style?.properties;
    if (!props || typeof props !== 'object' || Array.isArray(props)) {
      throw new ConfigError(`${rel}: the style \`${name}\` has no \`properties\`. \`npx uxagent design-tokens\` says what is wrong with it.`);
    }
    const properties = {};
    for (const [prop, token] of Object.entries(props)) {
      if (typeof token === 'string' && token) properties[prop.toLowerCase()] = `--${namespace}-${token}`;
    }
    out.push({ name, className: `${namespace}-${name}`, properties, triggers: new Set() });
  }
  for (const s of out) {
    for (const [prop, token] of Object.entries(s.properties)) {
      if (!out.some((o) => o !== s && o.properties[prop] === token)) s.triggers.add(prop);
    }
  }
  return out;
}

const matches = (rel, globs) => globs.some((g) => path.matchesGlob(rel, g));

// What kind of file this is, for the scoping rules and exemptions.
export function classify(settings, file) {
  const rel = path.relative(settings.root, file).split(path.sep).join('/');
  if (matches(rel, settings.tokenFiles)) return { rel, kind: 'token' };
  if (matches(rel, settings.globalStylesheets)) return { rel, kind: 'global' };
  const ext = path.extname(rel).toLowerCase();
  if (settings.componentExtensions[ext]) return { rel, kind: 'component', framework: settings.componentExtensions[ext] };
  if (/\.module\.(css|scss|less)$/i.test(rel)) return { rel, kind: 'component', framework: 'css-module' };
  return { rel, kind: 'stylesheet' };
}

// Whether a finding is exempt. `cls`, for the class rules, is the class as written: an
// exemption with `classes` covers a class listed as written, or by its utility without
// variants (`text-white` covers `hover:text-white`). An exemption with `classes` covers
// nothing else.
export function isExempt(settings, rel, rule, cls) {
  return settings.exemptions.some((e) => {
    if (!e.rules.includes(rule) || !matches(rel, e.files)) return false;
    if (!e.classes) return true;
    return cls !== undefined && (e.classes.has(cls) || e.classes.has(utilityOf(cls)));
  });
}

// A class without its variants: `dark:hover:bg-input/50` → `bg-input/50`. Splits on colons
// outside brackets and parentheses.
export function utilityOf(cls) {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < cls.length; i++) {
    const c = cls[i];
    if (c === '[' || c === '(') depth++;
    else if (c === ']' || c === ')') depth--;
    else if (c === ':' && depth === 0) start = i + 1;
  }
  return cls.slice(start);
}

// The token a variable name stands for: itself when it has the prefix, the token a bridge
// name maps to with the engine (`--color-primary` → `--ds-color-primary`), else undefined.
export function tokenOf(settings, name) {
  if (name.startsWith(settings.prefix)) return name;
  return settings.bridge?.get(name);
}

// shadcn's bare names (`--primary`, `--radius`). With the engine the token build writes
// none of them: the theme reads `--<prefix>-color-primary` and `--<prefix>-radius`. The
// same list as SHADCN_NAMES in the token script (design-tokens' tailwind.mjs); a test keeps
// them equal.
export const SHADCN_BARE_NAMES = [
  'background', 'foreground', 'card', 'card-foreground', 'popover', 'popover-foreground',
  'primary', 'primary-foreground', 'secondary', 'secondary-foreground', 'muted', 'muted-foreground',
  'accent', 'accent-foreground', 'destructive', 'destructive-foreground', 'border', 'input', 'ring',
  'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5',
  'sidebar', 'sidebar-foreground', 'sidebar-primary', 'sidebar-primary-foreground', 'sidebar-accent',
  'sidebar-accent-foreground', 'sidebar-border', 'sidebar-ring', 'radius',
];

// The theme's name for one of shadcn's bare names, with the engine: `--primary` →
// `--ds-color-primary`, `--radius` → `--ds-radius`. Else undefined.
export function bareThemeName(settings, name) {
  if (settings.engine !== 'tailwind' || !name.startsWith('--')) return undefined;
  const bare = name.slice(2);
  if (!SHADCN_BARE_NAMES.includes(bare)) return undefined;
  return bare === 'radius' ? `${settings.prefix}radius` : `${settings.prefix}color-${bare}`;
}

// The finding for a bare name, from the token it stands for.
export function bareThemeDetail(settings, name, token) {
  const missing = settings.manifest && !settings.manifest[token];
  return `\`${name}\` is shadcn's bare name, which the theme doesn't define; read \`${token}\`${missing ? ', once the theme has it' : ''}.`;
}

// Whether a variable is one code may read: a token or a bridge name; with the engine also
// Tailwind's own variables (`--tw-*`) and its theme variables in a namespace that may be
// primitive (not in `validate.tailwind.semantic`).
export function isNamespaceVar(settings, name) {
  if (tokenOf(settings, name)) return true;
  if (settings.engine !== 'tailwind') return false;
  if (name.startsWith('--tw-')) return true;
  const ns = tailwindNamespace(name);
  return ns !== undefined && !settings.tailwind.semantic.has(ns);
}

// A Tailwind primitive in a semantic namespace (`--color-blue-600`), with the engine.
export function isTailwindPrimitive(settings, name) {
  if (settings.engine !== 'tailwind' || tokenOf(settings, name)) return false;
  const ns = tailwindNamespace(name);
  return ns !== undefined && settings.tailwind.semantic.has(ns);
}

export function isAllowedVariable(settings, name) {
  return settings.allowedVariables.some((m) => m(name.slice(2)));
}

// The token's usage-map group, or undefined.
export function groupFor(settings, token) {
  const short = token.slice(settings.prefix.length);
  const entry = settings.manifest?.[token];
  for (const g of settings.usage.groups) {
    if (g.collection && entry?.collection !== g.collection) continue;
    const captures = g.match(short);
    if (captures) return { group: g, captures };
  }
  return undefined;
}

// The Figma scopes that restrict the token, or [] when none do.
export function restrictingScopes(settings, token) {
  const scopes = settings.manifest?.[token]?.scopes ?? [];
  if (!scopes.length || scopes.includes('ALL_SCOPES')) return [];
  return scopes;
}

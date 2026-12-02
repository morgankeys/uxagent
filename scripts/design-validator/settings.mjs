// Builds the validator's settings from the project's `.uxagent/config.json` (through
// `loadConfig()`) and the files it points to: the token prefix (`tokens.namespace`), the
// apps' folders, and the `validate` key. Cached per project root, so every rule in a run
// shares one copy.
import fs from 'node:fs';
import path from 'node:path';
import { ConfigError, loadConfig } from 'uxagent/config';
import { propertyList, tokenPattern } from './lib/patterns.mjs';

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
];
// Deviations the component checks find by reading imports (components.mjs), not Stylelint.
export const COMPONENT_RULES = ['third-party-component'];
// Scoping errors: never in the backlog, always fail `validate`.
export const GATE_RULES = ['unscoped-style', 'global-component-leak'];
export const ALL_RULES = [...DEVIATION_RULES, ...GATE_RULES];
// The rules Stylelint runs (plugin.mjs).
export const STYLE_RULES = ALL_RULES.filter((r) => !COMPONENT_RULES.includes(r));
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

const cache = new Map();

const readJson = (file, what) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return undefined;
    throw new ConfigError(`Could not read ${what} at ${file}: ${err.message}`);
  }
};

const asList = (v) => (v === undefined || v === null ? [] : Array.isArray(v) ? v : [v]);

export function loadSettings(root) {
  const abs = path.resolve(root);
  if (cache.has(abs)) return cache.get(abs);

  const config = loadConfig({ root: abs });
  const raw = config.validate;

  const usageMapPath = config.abs(config.paths.usageMap);
  const usageMap = readJson(usageMapPath, 'the token usage map');
  if (!usageMap) throw new ConfigError(`No token usage map at ${usageMapPath}.`);

  // The one source of the token prefix is `tokens.namespace` in the config.
  const { namespace } = config.tokens;

  const manifestPath = config.abs(raw.manifest);
  const manifest = readJson(manifestPath, 'the token manifest');

  const exemptions = asList(raw.exemptions).map((e) => {
    const rules = asList(e.rules);
    const gate = rules.filter((r) => GATE_RULES.includes(r));
    if (gate.length) {
      throw new ConfigError(
        `Exemption for ${e.files} lists ${gate.join(', ')}. Scoping errors can't be exempted; move the style to its home instead.`,
      );
    }
    if (!e.why) throw new ConfigError(`Exemption for ${e.files} has no \`why\`.`);
    return { files: asList(e.files), rules };
  });

  const allowedGlobalClasses = asList(raw.allowedGlobalClasses).map((c) => {
    if (typeof c !== 'object' || !c.class || !c.for) {
      throw new ConfigError('Each allowed global class needs `class` (without the dot) and `for`.');
    }
    return c.class.replace(/^\./, '');
  });

  const settings = {
    root: config.root,
    configPath: config.configPath,
    mode: config.mode,
    namespace,
    prefix: `--${namespace}-`,
    include: raw.include ? asList(raw.include) : config.sourceGlobs(STYLE_FILES),
    ignore: asList(raw.ignore),
    tokenFiles: asList(raw.tokenFiles),
    globalStylesheets: asList(raw.globalStylesheets),
    componentExtensions: resolveComponentExtensions(raw),
    allowedGlobalClasses: new Set(allowedGlobalClasses),
    allowedValues: new Set([...DEFAULT_ALLOWED_VALUES, ...asList(raw.allowedValues)].map((v) => v.toLowerCase())),
    allowedVariables: asList(raw.allowedVariables).map((p) => tokenPattern(p.replace(/^--/, ''))),
    exemptions,
    backlogPath: config.abs(config.paths.backlog),
    manifestPath,
    manifest,
    usage: compileUsageMap(usageMap),
    styles: compileStyles(readJson(config.abs(config.paths.styles), 'the compound styles'), namespace, config.paths.styles),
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
  cache.set(abs, settings);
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

function compileUsageMap(map) {
  const sets = map.propertySets ?? {};
  const scopes = {};
  for (const [scope, list] of Object.entries(map.figmaScopes ?? {})) {
    if (!scope.startsWith('$')) scopes[scope] = propertyList(list, sets);
  }
  const groups = (map.groups ?? []).map((g) => ({
    id: g.id,
    collection: g.collection,
    match: tokenPattern(g.match),
    properties: g.properties ? propertyList(g.properties, sets) : undefined,
    direct: g.direct !== false,
    selectors: g.selectors,
    pairs: (g.pairs ?? []).map((p) => ({ properties: propertyList(p.properties, sets), tokens: p.tokens })),
  }));
  return { scopes, groups };
}

// The compound styles in `design-system/tokens/styles.json` (the token script checks the
// file in full when it builds; this reads only what the `style-partial` rule needs).
// Returns [{ name, className, properties: { prop: token }, triggers: Set(prop) }]. A
// property is a trigger when no other style sets it from the same token, so a family
// token shared by several type styles does not tie a block to any one of them.
export function compileStyles(json, namespace, rel = 'styles.json') {
  if (json === undefined) return [];
  const styles = json?.styles;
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

export function isExempt(settings, rel, rule) {
  return settings.exemptions.some((e) => e.rules.includes(rule) && matches(rel, e.files));
}

export function isNamespaceVar(settings, name) {
  return name.startsWith(settings.prefix);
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

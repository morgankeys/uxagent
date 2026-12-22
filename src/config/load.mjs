// Reads `.uxagent/config.json` and resolves every path uxagent uses in a project. All code
// that needs a project path, an app, or a setting asks here; nothing else hardcodes
// `design-system/` or `ux/`, and nothing else reads the raw file. Scripts import this
// module as `uxagent/config`.
import fs from 'node:fs';
import path from 'node:path';
import {
  initialApp,
  AGENT_TOOLS, CONFIG_REL, CONFIG_VERSION, DEFAULT_APP, DEFAULT_MODE, DEFAULT_NAMESPACE, DEFAULT_PATHS, ENGINES,
  CUSTOM_DIR, DEFAULT_TAILWIND, DEFAULT_VALIDATE, LOCK_REL, MODES, MODULES, PROTOTYPES_DIR, ROLES, STACK_FACTS, STATE_DIR,
} from './defaults.mjs';

export class ConfigError extends Error {}

// What a script needs to record an app: `updateConfig(root, (raw) => raw.apps.push(initialApp({ name, path })))`.
export { initialApp };

const KEYS = ['version', 'mode', 'agents', 'paths', 'apps', 'figma', 'modules', 'skills', 'tokens', 'validate', 'starter'];
const APP_KEYS = ['name', 'path', 'stack', 'commands'];
const VALIDATE_KEYS = [...Object.keys(DEFAULT_VALIDATE), 'componentExtensions'];

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const list = (names) => names.join(', ');

// A folder or file path as the config writes it: forward slashes, no `./`, no trailing slash.
const posix = (p) => path.posix.normalize(String(p).split(path.sep).join('/')).replace(/(.)\/+$/, '$1');
const inProject = (p) => !path.isAbsolute(p) && !p.startsWith('/') && !p.split('/').includes('..');

// Keys starting with `$` (`$schema`, `$comment`) are always allowed.
function checkKeys(object, known, where) {
  const unknown = Object.keys(object).filter((key) => !known.includes(key) && !key.startsWith('$'));
  if (unknown.length) {
    throw new ConfigError(`${where} in ${CONFIG_REL} has an unknown key \`${unknown[0]}\`. The keys are: ${list(known)}.`);
  }
}

// The nearest folder at or above `start` that holds .uxagent/config.json, or null.
export function findRoot(start = process.cwd()) {
  let dir = path.resolve(start);
  for (;;) {
    if (fs.existsSync(path.join(dir, CONFIG_REL))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

// Every project path that does not belong to one app, relative to the project root, with
// forward slashes. The config can move the two content folders; `.uxagent/` stays where it
// is. An app's folder is `app.path` (see `sourceFolders()` on the loaded config).
export function resolvePaths(rawPaths = {}) {
  const designSystem = posix(rawPaths.designSystem ?? DEFAULT_PATHS.designSystem);
  const ux = posix(rawPaths.ux ?? DEFAULT_PATHS.ux);
  const exportDir = `${designSystem}/export`;
  return {
    state: STATE_DIR,
    config: CONFIG_REL,
    lock: LOCK_REL,
    setupStatus: `${STATE_DIR}/setup-status.md`,
    // The project's own versions of scripts and skills, and the docs it adds.
    customizations: CUSTOM_DIR,
    learned: `${CUSTOM_DIR}/context`,
    // Prototype mode only: the folder that holds one folder per prototype.
    prototypes: PROTOTYPES_DIR,
    ux,
    users: `${ux}/users`,
    uxAssets: `${ux}/assets`,
    flows: `${ux}/flows`,
    patterns: `${ux}/patterns`,
    content: `${ux}/content`,
    contentGuideline: `${ux}/content/guidelines.md`,
    designSystem,
    designSystemReadme: `${designSystem}/README.md`,
    guidelines: `${designSystem}/guidelines`,
    registry: `${designSystem}/guidelines/components.md`,
    supplemental: `${designSystem}/supplemental`,
    tokens: `${designSystem}/tokens`,
    tokensUnpacked: `${designSystem}/tokens/unpacked`,
    styles: `${designSystem}/tokens/styles.json`,
    designSystemAssets: `${designSystem}/assets`,
    usageMap: `${designSystem}/token-usage.json`,
    backlog: `${designSystem}/deviations-backlog.md`,
    usageReview: `${designSystem}/token-usage-review.md`,
    platformComponents: `${designSystem}/platform-components`,
    export: exportDir,
    designMd: `${exportDir}/DESIGN.md`,
    platformExports: `${exportDir}/platforms`,
  };
}

// Why the two content folders cannot be where the config puts them, or null. `.uxagent/` is
// uxagent's own: setup writes, removes, and resets files there, so a project's design system
// in it would be in the way of all three. And the two are two folders: with one path for
// both, setup would seed the UX files into the design system. One inside the other is
// fine (`ux/design-system` was setup's own example for a long time).
export function contentFoldersProblem(paths) {
  const within = (folder, rel) => rel === folder || rel.startsWith(`${folder}/`);
  for (const key of Object.keys(DEFAULT_PATHS)) {
    if (within(STATE_DIR, paths[key])) {
      return `\`paths.${key}\` in ${CONFIG_REL} must not be ${STATE_DIR}/ or a folder inside it (it is \`${paths[key]}\`). ${STATE_DIR}/ is uxagent's own folder: setup writes and removes files there. Use a folder of the project's own, for example \`${DEFAULT_PATHS[key]}\`.`;
    }
  }
  if (paths.ux === paths.designSystem) {
    return `\`paths.designSystem\` and \`paths.ux\` in ${CONFIG_REL} must be two folders, and both are \`${paths.ux}\`. The design-system folder holds the tokens, guidelines, and the component registry; the UX folder holds the users, flows, and patterns. For example \`${DEFAULT_PATHS.designSystem}\` and \`${DEFAULT_PATHS.ux}\`.`;
  }
  return null;
}

// Maps a path written with the default layout (`design-system/…`, `ux/…`), as packaged
// docs, the manifest, and the checklist write them, to its place in this project.
export function projectPath(paths, rel) {
  const under = (folder) => rel === folder || rel.startsWith(`${folder}/`);
  if (under('design-system')) return paths.designSystem + rel.slice('design-system'.length);
  if (under('ux')) return paths.ux + rel.slice('ux'.length);
  return rel;
}

// Every module, on or off: the mode's defaults, then what `modules` in the config says.
export function resolveModules(mode, rawModules = {}) {
  const base = MODES[mode] ?? {};
  const out = { core: true };
  for (const name of MODULES) out[name] = rawModules[name] ?? base[name] ?? true;
  return out;
}

function resolveApp(raw, index) {
  const where = `\`apps[${index}]\``;
  if (!isObject(raw)) {
    throw new ConfigError(`${where} in ${CONFIG_REL} must be an object like { "name": "app", "path": "src" }.`);
  }
  checkKeys(raw, APP_KEYS, where);
  if (typeof raw.name !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(raw.name)) {
    throw new ConfigError(`${where} in ${CONFIG_REL} needs a \`name\`: letters, digits, dots, dashes, or underscores, with no spaces. It is what \`--app <name>\` takes.`);
  }
  if (typeof raw.path !== 'string' || !raw.path.trim() || !inProject(posix(raw.path))) {
    throw new ConfigError(`\`path\` of the app \`${raw.name}\` in ${CONFIG_REL} must be the app's folder inside the project, relative to its root, for example "src".`);
  }
  for (const key of ['stack', 'commands']) {
    if (raw[key] !== undefined && !isObject(raw[key])) {
      throw new ConfigError(`\`${key}\` of the app \`${raw.name}\` in ${CONFIG_REL} must be an object.`);
    }
  }
  const values = (key, names, what) => {
    const given = raw[key] ?? {};
    const unknown = Object.keys(given).find((name) => !names.includes(name));
    if (unknown !== undefined) {
      const moved = key === 'commands' && ['tokens', 'validate'].includes(unknown)
        ? ' Generating tokens and validating are uxagent commands, not roles: `npx uxagent design-tokens` and `npx uxagent design-validator`.'
        : '';
      throw new ConfigError(`\`${key}\` of the app \`${raw.name}\` in ${CONFIG_REL} has an unknown ${what} \`${unknown}\`. Use: ${list(names)}.${moved}`);
    }
    return Object.fromEntries(names.map((name) => {
      const value = given[name] ?? null;
      if (value !== null && typeof value !== 'string') {
        throw new ConfigError(`\`${key}.${name}\` of the app \`${raw.name}\` in ${CONFIG_REL} must be text or null.`);
      }
      return [name, value];
    }));
  };
  return {
    name: raw.name,
    path: posix(raw.path),
    stack: values('stack', STACK_FACTS, 'key'),
    commands: values('commands', ROLES, 'role'),
  };
}

// `apps`, always as a list with every stack fact and command role present. A config that
// leaves `apps` out has one app, `app`, in `src/`. An empty list means no app yet.
function resolveApps(rawApps) {
  if (rawApps === undefined) return [resolveApp(DEFAULT_APP, 0)];
  if (!Array.isArray(rawApps)) {
    throw new ConfigError(`\`apps\` in ${CONFIG_REL} must be a list with one entry per app, for example [{ "name": "app", "path": "src" }].`);
  }
  const apps = rawApps.map(resolveApp);
  const repeated = apps.find((app, index) => apps.findIndex((other) => other.name === app.name) !== index);
  if (repeated) throw new ConfigError(`Two apps in ${CONFIG_REL} are named \`${repeated.name}\`. Give each app its own name.`);
  return apps;
}

// `tokens`: the namespace, the generated stylesheet, and the token script's own settings.
// The script checks its settings itself; the loader only takes out what is the config's.
function resolveTokens(rawTokens, paths) {
  if (rawTokens !== undefined && !isObject(rawTokens)) {
    throw new ConfigError(`\`tokens\` in ${CONFIG_REL} must be an object, for example { "namespace": "ds" }.`);
  }
  const { css, ...settings } = rawTokens ?? {};
  const engine = settings.engine ?? null;
  if (engine !== null && !ENGINES.includes(engine)) {
    throw new ConfigError(`\`tokens.engine\` in ${CONFIG_REL} is \`${JSON.stringify(engine)}\`. Use ${list(ENGINES.map((e) => `"${e}"`))}, or null when no styling engine provides the primitives.`);
  }
  const namespace = settings.namespace ?? DEFAULT_NAMESPACE;
  if (typeof namespace !== 'string' || !/^[A-Za-z][A-Za-z0-9-]*[A-Za-z0-9]$|^[A-Za-z]$/.test(namespace)) {
    throw new ConfigError(
      `\`tokens.namespace\` in ${CONFIG_REL} is \`${namespace}\`. Write the token prefix without its dashes: letters, digits, and dashes, starting with a letter, for example "ds" for \`--ds-color-primary\`.`,
    );
  }
  if (css !== undefined && css !== null && (typeof css !== 'string' || !css.trim() || !inProject(posix(css)))) {
    throw new ConfigError(`\`tokens.css\` in ${CONFIG_REL} must be a file inside the project, relative to its root, for example "src/styles/tokens.css".`);
  }
  return {
    namespace,
    engine,
    // With a styling engine the file is the theme the engine reads (Tailwind: theme.css).
    css: css ? posix(css) : `${paths.tokens}/${engine === 'tailwind' ? 'theme.css' : 'tokens.css'}`,
    settings: { ...settings, namespace },
  };
}

// `starter`: the starter design system setup applied, as setup recorded it, or null. It is
// a record: setup reads it to refuse a second starter, and nothing else changes with it.
function resolveStarter(raw) {
  if (raw === undefined || raw === null) return null;
  if (!isObject(raw)) throw new ConfigError(`\`starter\` in ${CONFIG_REL} must be null, or an object like { "name": "shadcn", "version": "0.1.0" }.`);
  checkKeys(raw, ['name', 'version', 'stack'], '`starter`');
  for (const key of ['name', 'version']) {
    if (typeof raw[key] !== 'string' || !raw[key].trim()) throw new ConfigError(`\`starter.${key}\` in ${CONFIG_REL} must be text. Setup writes it when it applies a starter.`);
  }
  if (raw.stack !== undefined && raw.stack !== null && !['default', 'none'].includes(raw.stack)) throw new ConfigError(`\`starter.stack\` in ${CONFIG_REL} must be "default", "none", or null.`);
  return { name: raw.name, version: raw.version, stack: raw.stack ?? null };
}

// In Prototype mode an app is a prototype, and a command creates it. Anywhere else the app
// is the codebase that is already there, so the config is where it gets recorded.
const NO_PROTOTYPE = 'This workspace has no prototype yet. Create one with `npx uxagent stack-setup`.';

function findApp(apps, name, mode) {
  const prototype = mode === 'prototype';
  if (name !== undefined && name !== null) {
    const app = apps.find((a) => a.name === name);
    if (app) return app;
    if (apps.length) throw new ConfigError(`No app is named \`${name}\` in ${CONFIG_REL}. The apps are: ${list(apps.map((a) => a.name))}.`);
    throw new ConfigError(prototype ? `No app is named \`${name}\`. ${NO_PROTOTYPE}` : `No app is named \`${name}\`: \`apps\` in ${CONFIG_REL} is empty.`);
  }
  if (apps.length === 1) return apps[0];
  if (apps.length) throw new ConfigError(`This project has more than one app. Say which one with \`--app <name>\`: ${list(apps.map((a) => a.name))}.`);
  throw new ConfigError(prototype ? NO_PROTOTYPE : `No app is recorded yet: \`apps\` in ${CONFIG_REL} is empty. Add one, for example { "name": "app", "path": "src" }.`);
}

// Normalizes a parsed config object. Split from loadConfig so setup can resolve a config
// it has not written yet.
export function resolveConfig(raw, root) {
  if (!isObject(raw)) throw new ConfigError(`${CONFIG_REL} must hold a JSON object.`);
  if (raw.version !== CONFIG_VERSION) {
    if (typeof raw.version === 'number' && raw.version > CONFIG_VERSION) {
      throw new ConfigError(`${CONFIG_REL} is version ${raw.version}; this uxagent reads version ${CONFIG_VERSION}. Update uxagent.`);
    }
    if (raw.version === undefined) {
      throw new ConfigError(`${CONFIG_REL} has no \`version\`. Add "version": ${CONFIG_VERSION}.`);
    }
    throw new ConfigError(
      `${CONFIG_REL} is version ${JSON.stringify(raw.version)}. This uxagent reads version ${CONFIG_VERSION} and does not convert older configs. Set uxagent up again in a clean checkout.`,
    );
  }
  checkKeys(raw, KEYS, 'The config');

  const mode = raw.mode ?? DEFAULT_MODE;
  if (!Object.hasOwn(MODES, mode)) {
    throw new ConfigError(`Unknown mode \`${mode}\` in ${CONFIG_REL}. Use one of: ${list(Object.keys(MODES))}.`);
  }
  const agents = raw.agents ?? AGENT_TOOLS;
  if (!Array.isArray(agents)) throw new ConfigError(`\`agents\` in ${CONFIG_REL} must be a list. Use any of: ${list(AGENT_TOOLS)}.`);
  for (const a of agents) {
    if (!AGENT_TOOLS.includes(a)) throw new ConfigError(`Unknown agent tool \`${a}\` in ${CONFIG_REL}. Use any of: ${list(AGENT_TOOLS)}.`);
  }
  if (raw.modules !== undefined && !isObject(raw.modules)) throw new ConfigError(`\`modules\` in ${CONFIG_REL} must be an object, for example { "ci": true }.`);
  for (const [name, on] of Object.entries(raw.modules ?? {})) {
    if (!MODULES.includes(name)) throw new ConfigError(`Unknown module \`${name}\` in ${CONFIG_REL}. Modules: ${list(MODULES)}.`);
    // "off" or 0 would otherwise count as a yes or a no by accident.
    if (typeof on !== 'boolean') throw new ConfigError(`\`modules.${name}\` in ${CONFIG_REL} must be true or false.`);
  }
  if (raw.paths !== undefined && !isObject(raw.paths)) throw new ConfigError(`\`paths\` in ${CONFIG_REL} must be an object, for example { "designSystem": "design-system" }.`);
  checkKeys(raw.paths ?? {}, Object.keys(DEFAULT_PATHS), '`paths`');
  const paths = resolvePaths(raw.paths);
  for (const key of Object.keys(DEFAULT_PATHS)) {
    if (!inProject(paths[key]) || paths[key] === '.') {
      throw new ConfigError(`\`paths.${key}\` in ${CONFIG_REL} must be a folder inside the project, relative to its root.`);
    }
  }
  const misplaced = contentFoldersProblem(paths);
  if (misplaced) throw new ConfigError(misplaced);
  const apps = resolveApps(raw.apps);
  if (raw.figma !== undefined && raw.figma !== false && !isObject(raw.figma)) {
    throw new ConfigError(`\`figma\` in ${CONFIG_REL} must be false, or an object with \`site\` and \`library\`.`);
  }
  checkKeys(raw.figma || {}, ['site', 'library'], '`figma`');
  const figma = raw.figma === false ? false : { site: raw.figma?.site ?? null, library: raw.figma?.library ?? null };
  if (raw.skills !== undefined && !isObject(raw.skills)) throw new ConfigError(`\`skills\` in ${CONFIG_REL} must be an object, for example { "uxagent-pr": false }.`);
  for (const [name, on] of Object.entries(raw.skills ?? {})) {
    if (!name.startsWith('$') && typeof on !== 'boolean') {
      throw new ConfigError(`\`skills.${name}\` in ${CONFIG_REL} must be true or false.`);
    }
  }
  const tokens = resolveTokens(raw.tokens, paths);
  const starter = resolveStarter(raw.starter);
  if (raw.validate !== undefined && !isObject(raw.validate)) throw new ConfigError(`\`validate\` in ${CONFIG_REL} must be an object.`);
  checkKeys(raw.validate ?? {}, VALIDATE_KEYS, '`validate`');
  const validate = { ...DEFAULT_VALIDATE, ...(raw.validate ?? {}) };
  validate.manifest = validate.manifest ? posix(validate.manifest) : `${paths.tokens}/manifest.json`;
  validate.tokenFiles = [...new Set([tokens.css, ...(validate.tokenFiles ?? [])])];
  validate.tailwind = resolveTailwind(raw.validate?.tailwind);

  // The apps a script covers: the one named, or every app when no name is given.
  const selectApps = (name) => (name === undefined || name === null ? apps : [findApp(apps, name, mode)]);
  const sourceFolders = (name) => [...new Set(selectApps(name).map((app) => app.path))];

  return {
    root,
    configPath: path.join(root, CONFIG_REL),
    raw,
    mode,
    agents,
    modules: resolveModules(mode, raw.modules),
    skills: raw.skills ?? {},
    figma,
    paths,
    apps,
    tokens,
    validate,
    starter,
    // Absolute path of a root-relative path.
    abs: (rel) => path.resolve(root, rel),
    // Exactly one app: the one named, or the only one. Throws a ConfigError that lists the
    // names when there is no such app, or when no name is given and there is not just one.
    app: (name) => findApp(apps, name, mode),
    selectApps,
    // The folders of those apps, root-relative, each once.
    sourceFolders,
    // `pattern` under each of those folders, as root-relative globs.
    sourceGlobs: (pattern, name) => sourceFolders(name).map((folder) => (folder === '.' ? pattern : `${folder}/${pattern}`)),
  };
}

// Loads the config of the project that contains `cwd` (or of `root`, when given).
export function loadConfig({ root, cwd = process.cwd() } = {}) {
  const projectRoot = root ? path.resolve(root) : findRoot(cwd);
  if (!projectRoot || !fs.existsSync(path.join(projectRoot, CONFIG_REL))) {
    throw new ConfigError(`No ${CONFIG_REL} found here or in a parent folder. Run \`npx uxagent setup\` first.`);
  }
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(path.join(projectRoot, CONFIG_REL), 'utf8'));
  } catch (err) {
    throw new ConfigError(`Could not read ${CONFIG_REL}: ${err.message}`);
  }
  return resolveConfig(raw, projectRoot);
}

// Rewrites the config file: `mutate` changes the parsed object, and the rest of the file
// stays as written.
export function updateConfig(root, mutate) {
  const file = path.join(root, CONFIG_REL);
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  mutate(raw);
  fs.writeFileSync(file, `${JSON.stringify(raw, null, 2)}\n`);
  return raw;
}

// `validate.tailwind`, checked, with every default filled in.
function resolveTailwind(raw) {
  const where = (key) => `\`validate.tailwind${key ? `.${key}` : ''}\` in ${CONFIG_REL}`;
  if (raw === undefined || raw === null) return { ...DEFAULT_TAILWIND };
  if (!isObject(raw)) throw new ConfigError(`${where()} must be an object.`);
  checkKeys(raw, Object.keys(DEFAULT_TAILWIND), '`validate.tailwind`');
  const out = { ...DEFAULT_TAILWIND, ...raw };
  if (![true, false, null].includes(out.classes)) throw new ConfigError(`${where('classes')} must be true, false, or null (on with \`tokens.engine\` "tailwind").`);
  const strings = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string' && x);
  if (out.entry !== null) {
    out.entry = typeof out.entry === 'string' ? [out.entry] : out.entry;
    if (!strings(out.entry)) throw new ConfigError(`${where('entry')} must be a path, a list of paths, or null.`);
    out.entry = out.entry.map(posix);
  }
  if (!strings(out.semantic)) throw new ConfigError(`${where('semantic')} must be a list of Tailwind namespaces, for example ["color", "radius"].`);
  if (!Array.isArray(out.spacingSteps) || !out.spacingSteps.every((n) => typeof n === 'number' && Number.isFinite(n) && n >= 0)) {
    throw new ConfigError(`${where('spacingSteps')} must be a list of numbers, the spacing steps that are on the scale.`);
  }
  if (!Array.isArray(out.knownClasses) || !out.knownClasses.every((c) => isObject(c) && typeof c.class === 'string' && c.class && typeof c.for === 'string' && c.for)) {
    throw new ConfigError(`Each entry of ${where('knownClasses')} needs \`class\` and \`for\`, for example { "class": "toaster", "for": "Sonner's root" }.`);
  }
  if (!strings(out.classFunctions)) throw new ConfigError(`${where('classFunctions')} must be a list of function names.`);
  return out;
}

// Defaults and the fixed vocabulary of the config file. Everything else that reads
// `.uxagent/config.json` goes through load.mjs, so a default lives in exactly one place.

// Everything uxagent runs, and everything that changes as it runs, is in this folder. It
// does not move.
export const STATE_DIR = '.uxagent';
export const CONFIG_REL = `${STATE_DIR}/config.json`;
export const LOCK_REL = `${STATE_DIR}/lock.json`;
// The project's own versions of uxagent's scripts and skills, and the docs it adds. Setup
// never writes here.
export const CUSTOM_DIR = `${STATE_DIR}/customizations`;
export const CONFIG_VERSION = 2;

// Agent tools uxagent can write entry files and skill stubs for.
export const AGENT_TOOLS = ['claude', 'cursor', 'copilot', 'gemini', 'antigravity'];

// `core` is always on and is not listed in the config.
export const MODULES = ['tokens', 'validator', 'figma', 'catalog', 'export', 'workflow', 'lint', 'ci'];

// What a mode turns off unless `modules` in the config says otherwise. Everything else is on.
export const MODES = {
  // A prototype workspace: uxagent sets up everything, including git, lint, and CI.
  prototype: {},
  // Installed around a codebase: its own git, lint, and CI conventions stay in charge
  // until the project asks for uxagent's.
  production: { workflow: false, lint: false, ci: false },
};
export const DEFAULT_MODE = 'production';

// Command roles. Docs and skills name an app's commands by role; `commands` in each app
// maps a role to the real command. `null` means not wired yet, `"n/a"` means never.
// Generating tokens and validating are not roles: they are `npx uxagent design-tokens`
// and `npx uxagent design-validator` in every project.
export const ROLES = ['dev', 'build', 'lint', 'check', 'stories', 'stories-build', 'connect'];

// What is recorded about an app's stack.
export const STACK_FACTS = ['framework', 'language', 'styling'];

export const DEFAULT_PATHS = {
  designSystem: 'design-system',
  ux: 'ux',
};

// The app a config has when it lists none.
export const DEFAULT_APP = { name: 'app', path: 'src' };

// In Prototype mode all code is under this folder, one folder per prototype, so it can be
// thrown away and rebuilt without touching the design system or the UX content. Each
// prototype is an app: `apps` has none until the first one is created.
export const PROTOTYPES_DIR = 'Code';

// The prefix of every design token variable (`--ds-color-primary`) when `tokens.namespace`
// is not set.
export const DEFAULT_NAMESPACE = 'ds';

// Styling engines `tokens.engine` can name. An engine has the primitive tier itself
// (Tailwind's defaults), so the Figma collection that mirrors it is never written: a token
// that aliases it gets a literal value. Every token is still written under the namespace
// (`--ds-color-primary`), and a bridge in `@theme inline` gives it the engine's name
// (`--color-primary`) for utilities. Nothing gets a bare name: shadcn's `--primary` is not
// written.
export const ENGINES = ['tailwind'];

export const DEFAULT_VALIDATE = {
  include: null, // the style files under every app's folder when null
  ignore: ['**/node_modules/**'],
  tokenFiles: [], // besides `tokens.css`, which is always one
  globalStylesheets: [],
  manifest: null, // manifest.json in the tokens folder when null
  allowedGlobalClasses: [],
  allowedValues: [],
  allowedVariables: [],
  exemptions: [],
  components: { allow: [] },
  tailwind: {},
};

// The Tailwind namespaces a class must take from the semantic tier (the theme), never from
// Tailwind's defaults: `validate.tailwind.semantic`.
export const TAILWIND_SEMANTIC = ['color', 'radius', 'shadow', 'inset-shadow', 'drop-shadow', 'text-shadow'];

// Tailwind's named spacing scale, the steps the shadcn starter's Figma file mirrors in its
// `Tailwind` collection: `validate.tailwind.spacingSteps`.
export const TAILWIND_SPACING_STEPS = [
  0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 72, 80, 96,
];

// `validate.tailwind`, every key with its default.
export const DEFAULT_TAILWIND = {
  classes: null, // on with `tokens.engine` "tailwind", off without
  entry: null, // each app's global stylesheet that imports tailwindcss
  semantic: TAILWIND_SEMANTIC,
  spacingSteps: TAILWIND_SPACING_STEPS,
  knownClasses: [],
  classFunctions: [],
};

// One entry of `apps`, as written into a config: every stack fact and command role
// present and `null`, so a reader sees what there is to fill in.
export function initialApp({ name = DEFAULT_APP.name, path = DEFAULT_APP.path } = {}) {
  return {
    name,
    path,
    stack: Object.fromEntries(STACK_FACTS.map((fact) => [fact, null])),
    commands: Object.fromEntries(ROLES.map((role) => [role, null])),
  };
}

// What `npx uxagent setup` writes on a first run. Kept minimal: a `null` is a question setup still has to
// answer, and anything equal to a default is left out, so a later change to a default
// reaches existing projects.
export function initialConfig({ mode = DEFAULT_MODE, agents = AGENT_TOOLS, paths = {}, apps = [initialApp()] } = {}) {
  return {
    $schema: '../node_modules/uxagent/schema/config.schema.json',
    version: CONFIG_VERSION,
    mode,
    agents,
    paths: { ...DEFAULT_PATHS, ...paths },
    apps,
    figma: { site: null, library: null },
    modules: {},
    skills: {},
    tokens: { namespace: null },
    validate: {
      include: null,
      globalStylesheets: [],
      allowedGlobalClasses: [],
      allowedVariables: [],
      exemptions: [],
      components: { allow: [] },
    },
  };
}

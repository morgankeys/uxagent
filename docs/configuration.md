# Configuration

uxagent keeps every setting for a project in one file, `.uxagent/config.json`.
`npx uxagent setup` writes it on the first run, and from then on it belongs to the
project: setup never rewrites it. Edit it by hand or let `/uxagent-setup` fill it in, then
run `npx uxagent setup` again so the skill stubs, rules, and the block in `AGENTS.md`
follow the change.

Two commands change it when a person asks for what they do, and each says what it
changed: `npx uxagent setup --starter <name>`, which adds a starter's settings to a
project that has no design system yet, and `npx uxagent stack-setup`, which records a
prototype under `apps` (and takes it out again with `--remove`).

This page lists every option. The file's schema, `schema/config.schema.json` in the
package, describes the same options, and the `$schema` line at the top of the file lets
an editor check it as you type.

## How the file is read

- Paths are relative to the project root and use forward slashes, everywhere in the file.
- A key that is left out takes its default. Setup writes the options a project is likely
  to change and leaves the rest out, so a later change to a default reaches existing
  projects.
- `null` means "not decided yet". Setup writes `null` for each open question, and
  `npx uxagent setup --status` lists them.
- A key uxagent does not know stops every command with an error that names it and lists
  the keys that exist: at the top level, and inside `paths`, `modules`, an app, its
  `stack` and `commands`, and `validate`. The token script checks the keys under `tokens`
  when it runs. Keys that start with `$` (`$schema`, `$comment`) are allowed at the top
  level and inside `paths`, an app, `tokens`, and `validate`, for notes.
- `version` is required. A file with another version is refused; nothing converts it.

## The top level

| Option | Type | Default | What it does | Read by |
| --- | --- | --- | --- | --- |
| `$schema` | text | written by setup | Points editors at the schema in the installed package, so they can check the file. | Editors |
| `version` | `2` | required | The format of the file. | Every command |
| `mode` | `"production"` or `"prototype"` | `"production"` | What the project is. `production`: uxagent is installed around a codebase, whose own git workflow, linters, and CI stay in charge, so the `workflow`, `lint`, and `ci` modules start off. `prototype`: a workspace for prototypes that uxagent set up from nothing; every module is on, the code lives in `Code/`, one folder per prototype, and `stack-setup` adds prototypes. | `setup`, `stack-setup`, `create-prototype`, and the messages of the other commands |
| `agents` | list of `"claude"`, `"cursor"`, `"copilot"`, `"gemini"`, `"antigravity"` | all five | The agent tools setup wires up: skill stubs in each tool's skills folder, Cursor rules, and the entry files `CLAUDE.md`, `GEMINI.md`, and `.github/copilot-instructions.md`. `AGENTS.md` is always written; Cursor and Antigravity read it on their own, so they have no entry file. On a first run in an existing codebase, setup lists only the tools the repo already shows signs of, or all five when it shows none. | `setup` |

`mode` cannot be changed by setup's `--mode` flag once a project is set up. Edit it here
and run `npx uxagent setup`.

## `paths`

Where the two content folders are. `.uxagent/` never moves, and each app's code is
wherever its `path` under `apps` says.

| Option | Type | Default | What it does | Read by |
| --- | --- | --- | --- | --- |
| `paths` | object | both folders at their defaults | The content folders. | `setup` and every command |
| `paths.designSystem` | text | `"design-system"` | The design-system folder: token exports, the generated token CSS, guidelines, the component registry, the usage map, the deviations backlog, and the export folder. On a first run in a codebase that already has a `design-system/` folder with files in it, setup asks for another folder (`--design-system <folder>`). A prototype workspace always uses the default. | `setup` and every command that reads the design system |
| `paths.ux` | text | `"ux"` | The UX folder: example users and organizations, flows, patterns, the content guidelines, and content assets. | `setup`, `design-export`, `setup --status` |

## `apps`

The codebases in the project that use the design system, one entry each. Production mode
has one app. Prototype mode has one per prototype and starts with none (`"apps": []`);
`npx uxagent stack-setup` adds them. A file with no `apps` key has one app, `app`, in
`src`.

A command that works on one app takes `--app <name>`, and needs it only when there is
more than one app. With no `--app`, the validator and the other checks cover every app.

| Option | Type | Default | What it does | Read by |
| --- | --- | --- | --- | --- |
| `apps` | list | one app, `app`, in `src` | The apps. Each name is used once. | Every command that reads code |
| `apps[].name` | text: letters, digits, dots, dashes, underscores | required | What `--app <name>` takes. | Every command with `--app` |
| `apps[].path` | text | required | The app's folder, where its components and styles live. `"."` is the project root. On a first run setup takes `src`, `app`, or `lib`, whichever exists. | `design-validator`, `design-add-components`, `design-catalog`, `figma-connect`, `editor-setup`, `design-tokens rename-namespace`, `design-export`, and `setup` (it names the folders in `AGENTS.md` and the Cursor rules) |
| `apps[].stack` | object | every fact `null` | What the app is built with. Skills that need "the stack recorded at setup" read it here. | `setup --status`, `figma-connect`, the skills |
| `apps[].stack.framework` | text or `null` | `null` | For example `"sveltekit"`, `"next"`, `"astro"`, `"react"`, or `"none"`. | the skills |
| `apps[].stack.language` | text or `null` | `null` | For example `"typescript"` or `"javascript"`. `figma-connect` writes `.figma.ts` files when it says TypeScript. | `figma-connect`, the skills |
| `apps[].stack.styling` | text or `null` | `null` | How styles are written and scoped, for example `"css modules"`, `"svelte style blocks"`, or `"tailwind"`. | the skills |
| `apps[].commands` | object | every role `null` | The app's real command for each role, run from the project root. `null`: not wired yet. `"n/a"`: the app will never have it. | see each role |
| `apps[].commands.dev` | text or `null` | `null` | Start the local dev server. | the skills, `setup --status` |
| `apps[].commands.build` | text or `null` | `null` | Produce the production build. | the skills, `setup --status` |
| `apps[].commands.lint` | text or `null` | `null` | Formatting check, code lint, and CSS validity. Technical checks only. | the skills, `setup --status` |
| `apps[].commands.check` | text or `null` | `null` | The type or template check, if the stack has one. | the skills, `setup --status` |
| `apps[].commands.stories` | text or `null` | `null` | Start the component workbench (Storybook) locally. | `design-catalog`, the skills |
| `apps[].commands.stories-build` | text or `null` | `null` | Build the workbench and check that every story renders. | `design-catalog`, the skills |
| `apps[].commands.connect` | text or `null` | `null` | Check the Figma Code Connect files without publishing them. | `figma-connect --connect` |

Generating tokens and validating are not roles. They are `npx uxagent design-tokens` and
`npx uxagent design-validator` in every project, and a `tokens` or `validate` role is
refused.

In a prototype workspace, `stack-setup` writes the whole entry: the name, `Code/<name>` as
the path, the three stack facts, and `dev`, `build`, and `check` as
`npm --prefix Code/<name> run <script>`.

## `figma`

The project's Figma files, or `false` when the project does not use Figma. With `false`,
the Figma setup items are `n/a` and `figma-connect` has nothing to do.

| Option | Type | Default | What it does | Read by |
| --- | --- | --- | --- | --- |
| `figma` | object, or `false` | `{ "site": null, "library": null }` | The Figma links. | `setup --status`, `figma-connect` |
| `figma.site` | text or `null` | `null` | Link to the file with the pages and features to build. | `figma-connect`, the Figma skills |
| `figma.library` | text or `null` | `null` | Link to the library file: core styles and components. Tokens are exported from here. | `figma-connect`, the Figma skills |

## `modules`

Turns a part of uxagent on or off. A module that is off installs none of its skills,
stubs, routing rows, or Cursor rules, and its setup items are `n/a`. Its commands still
run when someone types them, because scripts run from the installed package. The docs in
`.uxagent/.library/context/`, `reference/`, and `prompts/` are written whatever the modules.
`core` (setup, design-system conventions, guiding users, troubleshooting, the prototype
commands, and editor setup) is always on and is not listed.

Each module is on unless the mode or this key turns it off. Set one to `true` or `false`
and run `npx uxagent setup`; setup adds or removes what the module carries.

| Option | Type | Default | What it carries | Read by |
| --- | --- | --- | --- | --- |
| `modules` | object | `{}` | Modules turned on or off, by name. | `setup`, `setup --status` |
| `modules.tokens` | true or false | on | The token pipeline: the `design-tokens` skill and command, its token use review, and the alpha guard. | `setup` |
| `modules.validator` | true or false | on | The validator, the deviations backlog, the component checks, and `design-add-components`. | `setup` |
| `modules.figma` | true or false | on | The Figma MCP setup, the capture button, Code Connect, and the `figma-connect`, `figma-import`, and `figma-styles` skills. | `setup` |
| `modules.catalog` | true or false | on | The component workbench (Storybook) and `design-catalog`. | `setup` |
| `modules.export` | true or false | on | DESIGN.md and the platform packages: `design-export`. | `setup` |
| `modules.workflow` | true or false | on in Prototype mode, off in Production | uxagent's git workflow, `/uxagent-pr`, the pull request template, and the GitHub settings. | `setup` |
| `modules.lint` | true or false | on in Prototype mode, off in Production | The lint setup items: Stylelint, Prettier, ESLint, and the `lint` role. Nothing is written for it. | `setup` |
| `modules.ci` | true or false | on in Prototype mode, off in Production | The CI workflow skeleton, `.github/workflows/ci.yml`. | `setup` |

In Production mode `/uxagent-setup` offers the three that are off. Nothing changes without
a yes.

## `skills`

Leaves out one skill. Set the skill's name to `false`, for example
`{ "uxagent-pr": false }`, and run `npx uxagent setup`: its copy, its stubs, and its
routing row are removed. Its command, if it has one, still runs from the package. `true` or a missing key keeps the skill while its module
is on. A name that is not a skill stops setup with the list of skills, so a typo is not an
opt-out that does nothing.

| Option | Type | Default | What it does | Read by |
| --- | --- | --- | --- | --- |
| `skills` | object of skill name to true or false | `{}` | Opts a skill out. | `setup` |

## `tokens`

The design tokens: their prefix, where the generated stylesheet goes, and the settings of
the token script, `npx uxagent design-tokens`. The script and the validator both read this
section, so they always agree on names and files. An option given to the script on the
command line wins over the config for that run.

| Option | Type | Default | What it does | Read by |
| --- | --- | --- | --- | --- |
| `tokens` | object | `{ "namespace": null }` | The token settings. | `design-tokens`, `design-validator` |
| `tokens.engine` | `"tailwind"` or `null` | `null` | The styling engine the design system builds on. With `"tailwind"`, the Figma collection named `Tailwind` is Tailwind's own theme: it is not exported or written, and a variable that aliases it is written as a literal value (shadcn's, or Tailwind's from uxagent's mapping), so updating Tailwind never changes the theme. The stylesheet defaults to `theme.css`, and a bridge maps Tailwind's names onto the namespaced tokens. See "When `design-tokens` writes the theme" below. Setup can keep `apps[].stack.styling` in step, but the token script reads only this. | `design-tokens` |
| `tokens.namespace` | text or `null` | `"ds"` | The prefix every token variable gets, written without dashes: `"ds"` gives `--ds-color-primary`. This is the one place the prefix is set. `null` means not chosen yet: `ds` is used, and the setup item for the prefix stays open until a prefix is written here. Letters, digits, and dashes, starting with a letter. To change it once tokens are in use, run `npx uxagent design-tokens rename-namespace --from <old> --to <new>`, which rewrites the names in the code, then set the new prefix here and rebuild. A prefix that a Figma export declares never overrides this one. | `design-tokens`, `design-validator`, `setup --status` |
| `tokens.css` | text or `null` | `tokens.css` in `design-system/tokens/`, or `theme.css` there with `tokens.engine` `"tailwind"` | The stylesheet the token script generates. The validator never checks it. | `design-tokens`, `design-validator`, `stack-setup` (it imports this file in a prototype's global stylesheet) |
| `tokens.webNames` | true or false | `true` | Use the web names a Figma export declares for its variables (their code syntax). With `false`, names come from each variable's path. | `design-tokens` |
| `tokens.webNamePrefix` | text or `null` | `null` | The prefix those web names carry, which is replaced by the namespace. `null` finds it; `""` says there is none. | `design-tokens` |
| `tokens.collections` | object | `{}` | Settings for one variable collection, keyed by its name, which is the file name of its export zip. A collection the exports do not have stops the build. | `design-tokens` |

Each entry under `tokens.collections`:

| Option | Type | Default | What it does | Read by |
| --- | --- | --- | --- | --- |
| `tokens.collections.<name>.prefix` | text | none | Put after the namespace in names made from a variable's path: `"sys-color"` gives `--ds-sys-color-…`. | `design-tokens` |
| `tokens.collections.<name>.dropGroups` | list of text | `[]` | Leading groups left out of names made from the path. | `design-tokens` |
| `tokens.collections.<name>.exclude` | list of text | `[]` | Variables not written. `*` matches any one group or name, for example `"Old/*"`. | `design-tokens` |
| `tokens.collections.<name>.webNames` | true or false | `tokens.webNames` | Overrides `tokens.webNames` for this collection. | `design-tokens` |
| `tokens.collections.<name>.defaultMode` | text | `Default`, `Mode 1`, `Light`, `Baseline`, or `Base`, else the first mode alphabetically | The mode written under `:root`. | `design-tokens` |
| `tokens.collections.<name>.modes` | object | each mode under a data attribute | Where each other mode goes, keyed by mode name. A value is a selector (`"[data-theme=\"dark\"]"`), `"@media <query>"` (`:root` inside that media query), an object with `media` and `selector`, a list of those, or `null` to leave the mode out. Blocks are written in the order listed, so list window-size queries from narrow to wide. Without an entry, a mode goes under `[data-<namespace>-<collection>="<mode>"]`. | `design-tokens` |
| `tokens.collections.<name>.modes.<mode>.media` | text | none | In the object form: the media query. | `design-tokens` |
| `tokens.collections.<name>.modes.<mode>.selector` | text | `:root` | In the object form: the selector. | `design-tokens` |

### When `design-tokens` writes the theme

uxagent builds the theme when the components live in the project. With the shadcn
starter, the components are copied into the project, so `npx uxagent design-tokens` writes
`theme.css` from the Figma export, and the project's global stylesheet imports it. The
starter's settings:

```json
"tokens": {
  "engine": "tailwind",
  "namespace": "ds",
  "collections": {
    "Theme": { "modes": { "Dark": ".dark" }, "exclude": ["figma-only/*"] }
  }
}
```

`ds` is the default namespace, and the starter writes it so the setup item for the
prefix is closed. A design system with its own name sets its own (`"dune"` gives
`--dune-color-primary`), and everything below follows it. `theme.css`
then holds:

- the design system's own variables, namespaced, per mode: `--ds-color-primary`
  under `:root` and `.dark`. Every value that comes from Tailwind or shadcn is a literal,
  so updating Tailwind never changes the theme (an alias to another of the design
  system's own variables is still a `var()`). One of shadcn's variables that still has shadcn's value is written as shadcn
  writes it (`oklch(0.205 0 0)`); any other that aliases Tailwind's palette in Figma gets
  Tailwind's value from uxagent's mapping (`Tailwind/color/blue/600` is
  `oklch(54.6% 0.245 262.881)`); the rest are the export's values. A custom palette
  collection is written too (`--ds-color-brand-500`).
- the bridge. Each token in a Tailwind theme namespace gets Tailwind's name in
  `@theme inline` (`--color-primary: var(--ds-color-primary)`), for utilities like
  `bg-primary` and `bg-brand-500`. Nothing gets a bare name: not shadcn's (`--primary`,
  `--radius`), whose components in the starter read `var(--ds-color-popover)` and
  `var(--ds-radius)` instead, and not the design system's own (`--brand-500`). The
  validator flags a bare name in code (`bare-theme-variable`).

The engine covers only Tailwind itself. Which collections exist, where each mode goes, and
what to leave out are still said in `collections`.

When the components come from outside the project, from `node_modules` or a package that
ships its own `theme.css`, uxagent doesn't generate a theme for them: the package's theme
is the one to use. Turn the token pipeline off with `"modules": { "tokens": false }`. The
validator, the catalog, and the other modules still work with those components.

The loader passes these settings to the token script without checking them; the script
checks them when it runs and stops with exit code 2 on a key, collection, or mode it does
not know.

## `starter`

The starter design system setup applied, if any. Setup writes this key itself, on the run
that applies a starter (`npx uxagent setup --starter <name>`), and fills in the settings
the starter needs elsewhere in the file. A value the project had already set is kept, and
setup says so; a list is added to. See "Starters" in `architecture.md`.

| Option | Type | Default | What it does | Read by |
| --- | --- | --- | --- | --- |
| `starter` | object or `null` | none | A record of the starter. Setup refuses `--starter` once it is set, and `stack-setup` reads `stack`. | `setup`, `stack-setup` |
| `starter.name` | text | | The starter, as `--starter` names it, for example `"shadcn"`. | `setup` |
| `starter.version` | text | | The uxagent version that applied it. Later versions of the starter don't reach the project. | `setup` |
| `starter.stack` | `"default"`, `"none"`, or `null` | `null` | How the starter's components came into code (`--starter-stack`), for a starter that offers the choice. `stack-setup` reads it: with `"default"`, every prototype gets Tailwind and the starter's fonts, and a React one its components. | `setup`, `stack-setup` |

## `validate`

Settings for the validator, `npx uxagent design-validator`. Paths and globs are relative
to the project root.

| Option | Type | Default | What it does | Read by |
| --- | --- | --- | --- | --- |
| `validate` | object | see each option | The validator's settings. | `design-validator` |
| `validate.include` | list of globs, or `null` | `null`: `**/*.{css,svelte,vue,astro}` under each app's `path` | The style and component files the style rules check. Set it only when the default misses files. A leading `./` is accepted, here and in the other paths and globs under `validate`. With `--app`, the findings are narrowed to that app's folder. Inline styles in `.jsx` and `.tsx` files are read from every app's folder whatever this says. | `design-validator` |
| `validate.ignore` | list of globs | `["**/node_modules/**"]` | Files never checked. Setting it replaces the default, so keep `**/node_modules/**` in the list. `stack-setup` adds each prototype's build output. | `design-validator`, `design-catalog` (for files not in the registry), the component checks |
| `validate.tokenFiles` | list of paths | `[]` | Generated token CSS besides `tokens.css`, which is always one. Never checked, and neither is the `supplemental` folder. | `design-validator` |
| `validate.globalStylesheets` | list of paths | `[]` | The global stylesheet: element defaults, type settings, resets, `:root`. Usually one file. Styles outside a scope are allowed only here. `stack-setup` records each prototype's. | `design-validator`, `stack-setup` |
| `validate.manifest` | path or `null` | `manifest.json` in `design-system/tokens/` | The token manifest the token script writes and the validator reads for its Figma scope checks. While the file does not exist, scope checks are off and the validator says so. | `design-tokens`, `design-validator` |
| `validate.allowedGlobalClasses` | list of `{ "class", "for" }` | `[]` | Utility classes that are meant for use anywhere. `class` is the name without the dot; `for` says what it is for. Adding one is the design-system owner's decision; never add one to clear a scoping error. | `design-validator` |
| `validate.allowedValues` | list of text | `[]` | Literal values the value rules ignore, on top of `0`, `auto`, `inherit`, `initial`, `unset`, `revert`, `revert-layer`, `transparent`, `currentcolor`, and `none`. | `design-validator` |
| `validate.allowedVariables` | list of patterns | `[]` | CSS variables that are not tokens but are set by a framework or tool, for example `"--tw-*"`. Those that a stylesheet in the `supplemental` folder defines need no entry. `*` matches any run of characters. | `design-validator` |
| `validate.exemptions` | list of `{ "files", "rules", "why", "classes" }` | `[]` | Files allowed to break specific deviation rules. `files` is a glob or a list of them, `rules` a rule id or a list of them (without `ds/`), and `why` is required. A name in `rules` that is not a deviation rule stops the validator. `classes` is optional: it narrows the exemption to those classes, for the class rules. Scoping errors cannot be exempted. | `design-validator` |
| `validate.componentExtensions` | object of extension to `"svelte"`, `"vue"`, or `"astro"` | none | Extra component file types, each mapped to the framework whose style-block rules it follows, for example `{ ".mdx": "astro" }`. `.svelte`, `.vue`, and `.astro` are known already. | `design-validator`, `design-catalog` |
| `validate.components` | object | `{ "allow": [] }` | Settings for the component checks, which read the imports in every app's folder. | `design-validator`, `design-add-components` |
| `validate.components.allow` | list of package names | `[]` | Packages whose components are part of the design system, so rendering them is not a `third-party-component` deviation. A name covers the package and its subpaths; a name ending in `/*` covers a family, for example `"@radix-ui/*"`. Adding one is the design-system owner's decision. `design-add-components` adds the ones you accept. | `design-validator`, `design-add-components` |
| `validate.tailwind` | object | `{}` | Settings for the Tailwind checks: the theme checks with `tokens.engine` `"tailwind"`, and the class checks in every app that uses Tailwind. | `design-validator` |
| `validate.tailwind.classes` | `true`, `false`, or `null` | `null`: on with `tokens.engine` `"tailwind"`, off without | Whether the class checks run in apps that use Tailwind. Set `true` to check them without the engine: the first run lists every class that uses Tailwind's defaults where a design system would use its own theme. | `design-validator` |
| `validate.tailwind.entry` | path, list of paths, or `null` | `null`: for each app, its global stylesheet (or the one `components.json` names) that imports `tailwindcss` | The stylesheet Tailwind compiles from, for the class checks. | `design-validator` |
| `validate.tailwind.semantic` | list of Tailwind namespaces | `["color", "radius", "shadow", "inset-shadow", "drop-shadow", "text-shadow"]` | Namespaces a class must take from the theme, never from Tailwind's defaults. | `design-validator` |
| `validate.tailwind.spacingSteps` | list of numbers | Tailwind's named spacing scale: 0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4 to 12, then 14, 16, 20 to 64 in fours, 72, 80, and 96 | The spacing steps on the design system's scale. A class on another step is `off-scale-spacing`. | `design-validator` |
| `validate.tailwind.knownClasses` | list of `{ "class", "for" }` | `[]` | Classes used on purpose that Tailwind does not generate, such as a hook for a library's own CSS. | `design-validator` |
| `validate.tailwind.classFunctions` | list of names | `[]` | Functions whose string arguments are class lists, besides `cn`, `clsx`, `classnames`, `cx`, `twMerge`, `twJoin`, `cva`, and `tv`. | `design-validator` |

The parts of an entry in `validate.allowedGlobalClasses` are `class` and `for`; the parts
of an entry in `validate.exemptions` are `files`, `rules`, `why`, and `classes`; the parts of
an entry in `validate.tailwind.knownClasses` are `class` and `for`.

## Examples

### Production mode

A codebase with one app in `src/`, set up and filled in by `/uxagent-setup`:

```json
{
  "$schema": "../node_modules/uxagent/schema/config.schema.json",
  "version": 2,
  "mode": "production",
  "agents": ["claude", "cursor"],
  "paths": { "designSystem": "design-system", "ux": "ux" },
  "apps": [
    {
      "name": "app",
      "path": "src",
      "stack": { "framework": "sveltekit", "language": "typescript", "styling": "svelte style blocks" },
      "commands": {
        "dev": "npm run dev",
        "build": "npm run build",
        "lint": "npm run lint",
        "check": "npm run check",
        "stories": "npm run storybook",
        "stories-build": "npm run build-storybook",
        "connect": "npx figma connect parse --exit-on-unreadable-files"
      }
    }
  ],
  "figma": {
    "site": "https://www.figma.com/design/<site file>",
    "library": "https://www.figma.com/design/<library file>"
  },
  "modules": { "ci": true },
  "skills": { "uxagent-pr": false },
  "tokens": {
    "namespace": "ds",
    "collections": {
      "Theme": {
        "defaultMode": "Light",
        "modes": { "Dark": ["@media (prefers-color-scheme: dark)", "[data-theme=\"dark\"]"] }
      }
    }
  },
  "validate": {
    "include": null,
    "globalStylesheets": ["src/app.css"],
    "allowedGlobalClasses": [{ "class": "visually-hidden", "for": "Text for screen readers only" }],
    "allowedVariables": [],
    "exemptions": [
      { "files": "src/lib/legacy/**", "rules": ["raw-spacing"], "why": "Replaced next quarter" }
    ],
    "components": { "allow": ["@radix-ui/*"] }
  }
}
```

### Prototype mode

A prototype workspace with one prototype, `shop`, added by `npx uxagent stack-setup`:

```json
{
  "$schema": "../node_modules/uxagent/schema/config.schema.json",
  "version": 2,
  "mode": "prototype",
  "agents": ["claude", "cursor", "copilot", "gemini", "antigravity"],
  "paths": { "designSystem": "design-system", "ux": "ux" },
  "apps": [
    {
      "name": "shop",
      "path": "Code/shop",
      "stack": { "framework": "react", "language": "typescript", "styling": "css modules" },
      "commands": {
        "dev": "npm --prefix Code/shop run dev",
        "build": "npm --prefix Code/shop run build",
        "lint": null,
        "check": "npm --prefix Code/shop run check",
        "stories": null,
        "stories-build": null,
        "connect": null
      }
    }
  ],
  "figma": { "site": null, "library": null },
  "modules": {},
  "skills": {},
  "tokens": { "namespace": null },
  "validate": {
    "include": null,
    "globalStylesheets": ["Code/shop/src/index.css"],
    "allowedGlobalClasses": [],
    "allowedVariables": [],
    "exemptions": [],
    "components": { "allow": [] },
    "ignore": ["**/node_modules/**", "Code/shop/dist/**"]
  }
}
```

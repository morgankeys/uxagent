# Tooling

A menu, not a manifest. uxagent installs none of these except the validator; each is a tool
a project has found worth adding. Pick what fits your stack, wire it to a command role in
the app's `commands` (under `apps` in `.uxagent/config.json`), and record stack-specific
quirks in the project's `.uxagent/customizations/context/`, not here.

Which of these a project needs, which are optional, and what each waits on is in the
[setup checklist](../skills/uxagent-setup/checklist.md). `/uxagent-setup` walks through them and
records any the project skips.

The worked examples below are references to read, not files to copy in unchanged.

## Design ↔ code

Every project needs a source of truth for tokens. The default path is
**Figma → tokens → project → capture back to Figma**.

A team can instead keep tokens in the project's repo or a separate repository and feed both the
project and Figma, or use another design tool, as long as the tokens land in the project's repo.
The tools below are the Figma path.

### Figma variables export

Figma exports variable collections as DTCG-style JSON, one zip per collection, dropped in
`design-system/tokens/`.

- **Alpha is a separate field** from `hex`, and easy to drop. The token script keeps it and
  checks that it did. See
  ["the alpha gotcha"](../skills/design-tokens/SKILL.md#critical-the-alpha-gotcha).
- Several collections share the filename `Baseline.tokens.json`, so the script unpacks each
  zip into its own folder.
- Only `color`, `number`, and `string` `$type`s come out of the export.
- Nothing to install: the export is found in Figma's Dev Mode, not the variables panel. Docs:
  [Guide to variables in Figma](https://help.figma.com/hc/en-us/articles/15339657135383).
- **Scopes and descriptions come along.** Each variable's `$extensions` carries
  `com.figma.scopes` (where it may be applied) and its `$description`. The script reads them
  into the token manifest that the validator uses to check intended use. It also reads the
  variable's code syntax name for the web, its alias targets, and whether it is hidden from
  publishing.

### The token script

uxagent turns the export into CSS custom properties and the token manifest with
`npx uxagent design-tokens`. Nothing else is needed: no converter and no dependencies in the
project. It is the default; the [`design-tokens`](../skills/design-tokens/SKILL.md) skill
covers its settings and when to adapt it.

- It reads the DTCG JSON natively, and writes a colour with `alpha < 1` as
  `rgb(r g b / a)`, then checks every one.
- Names, prefix, modes, and units are set by `tokens` in `.uxagent/config.json` and a unit
  table in the script, so most projects change no code.

### Style Dictionary

An alternative for a project that already builds its tokens with it and does not want to
move. It reads the DTCG format natively.

- **Needs a custom color transform and a regression guard.** The stock color transforms
  lose alpha. Both requirements are described in
  ["the alpha gotcha"](../skills/design-tokens/SKILL.md#critical-the-alpha-gotcha).
- **Must still write the token manifest** (scopes, descriptions, aliases) where
  `validate.manifest` in `.uxagent/config.json` says, under the names the validator reads:
  `--<prefix>-color-on-primary`, with the prefix being `tokens.namespace`.

Any other converter works if it meets the same requirements.

Get it: npm [`style-dictionary`](https://www.npmjs.com/package/style-dictionary) ·
[styledictionary.com](https://styledictionary.com/) ·
[source](https://github.com/style-dictionary/style-dictionary).

### figma-capture-button

An npm package that adds a dev-only button to every page: click it, choose **Entire
screen** or **Select element**, then paste into Figma with ⌘V to get editable layers, not a
screenshot. Ctrl+C captures the entire screen without opening the menu.

- **Load it only in development** (behind the stack's dev-mode flag, via a dynamic import),
  and prove it is absent from the build: after `build`, search the output for
  `figma-capture` and expect nothing.
- **Network:** the capture is Figma's html-to-design script, which the button fetches from
  `mcp.figma.com` as it loads.
- The package gates itself to `localhost`, but uxagent still requires the dev-only import
  and the build check above.

Get it: npm [`figma-capture-button`](https://www.npmjs.com/package/figma-capture-button) ·
[source and usage](https://github.com/Anna-Arteeva/figma-capture-button).

### Figma MCP server

Lets an agent session read designs, variables, styles, and screenshots straight from a
Figma file, and push captures back. Useful for implementing a page from the site file
without copy-pasting specs. The Figma skills
([`figma-connect`](../skills/figma-connect/SKILL.md),
[`figma-import`](../skills/figma-import/SKILL.md), and
[`figma-styles`](../skills/figma-styles/SKILL.md)) need it.

- It is connected to the agent tool, not installed in the project. The remote server is
  `https://mcp.figma.com/mcp`, and Figma recommends it for most users; the user signs in
  with their Figma account the first time. In Claude Code:
  `claude mcp add --transport http figma https://mcp.figma.com/mcp`. A desktop server
  also runs through the Figma desktop app, on a Dev or Full seat of a paid plan.
- Keep any MCP config that holds a token out of git (ignore `.cursor/` apart from
  rules and skills for this reason).
- Figma also publishes agent skills for the server (design to code, Code Connect, and
  more). Load one when the task matches.
- **What it reads** (tool names when last checked, December 2026; the
  [tools list](https://developers.figma.com/docs/figma-mcp-server/tools-and-prompts/) is
  the current one):

  | Need | Tools |
  | --- | --- |
  | A component's structure, properties, and variants | `get_design_context` (structure and reference code for a selection), `get_metadata` (the layer outline), `get_context_for_code_connect` (properties, variant options, nested instances; remote server only), `get_screenshot` |
  | Variables and styles | `get_variable_defs` (the variables and styles a selection uses), `search_design_system` (components, variables, and styles in the libraries; remote only), `use_figma` (runs Plugin API code in the file, so it can list every local style and the variables bound to it; remote only, load Figma's `figma-use` skill first) |
  | Code Connect | `get_code_connect_map` (the mappings of the selected instances), `add_code_connect_map` |

Get it: [developer docs](https://developers.figma.com/docs/figma-mcp-server/) ·
[remote server setup, per client](https://developers.figma.com/docs/figma-mcp-server/remote-server-installation/) ·
[help center guide](https://help.figma.com/hc/en-us/articles/32132100833559).

## Component catalog

Facts about the tools themselves. The rules they must follow are in
[`design-catalog.md`](../context/design-catalog.md). `/design-catalog` installs
Storybook and `/figma-connect` installs Code Connect, once a stack exists.

### Storybook

The default component workbench: every component and variant in isolation, wired to the
app's `stories` and `stories-build` roles. Supports React, Vue, Svelte, Angular, Web Components,
and more; its installer detects the framework.

- **Delete the installer's example stories.** They hardcode colors and spacing and add
  deviations to the backlog.
- **MCP add-on** ([`@storybook/addon-mcp`](https://storybook.js.org/addons/@storybook/addon-mcp),
  [docs](https://storybook.js.org/docs/ai/mcp/overview)): lets agents query components and
  stories, write stories, and run their tests. Optional. Its docs toolset needs a
  components manifest, which only some frameworks generate (React, and the Vite builds of
  Angular and Vue 3, when last checked in November 2026); check the docs for the stack
  before adding it.
- **[`@storybook/addon-designs`](https://storybook.js.org/addons/@storybook/addon-designs)**
  ([source](https://github.com/storybookjs/addon-designs)) embeds a component's Figma
  frame in its story, a free design-to-code link when the Figma plan doesn't include Code
  Connect. Optional.

Get it: `npx storybook@latest init` from the project root · [docs](https://storybook.js.org/docs).

### Figma Code Connect

Maps code components to Figma components, so Dev Mode and the Figma MCP server show this
project's components instead of generic markup. Wired to the app's `connect` role, and set
up by [`figma-connect`](../skills/figma-connect/SKILL.md). Facts below were checked
against Figma's docs in December 2026.

- **Template files for every stack.** A template file (named after the component's file:
  `Button.figma.ts`, or `.figma.js`) starts with a `// url=<node link>` comment and builds
  the snippet with
  `figma.code` from the instance's properties (`getEnum`, `getBoolean`, `getString`,
  `getInstanceSwap`, …). Figma calls them the recommended approach and the only actively
  maintained one: the React, HTML, SwiftUI, and Compose parsers stopped receiving updates
  and support on 17 August 2026, and `figma connect migrate` converts parser files to
  templates.
- **Setup by stack:** `figma.config.json` at the project (or app) root, with
  `codeConnect.include` matching the template files, and `label` and `language` for the
  snippet's name and highlighting:

  | Stack | `label` | `language` |
  | --- | --- | --- |
  | React, Preact, Solid | `React` | `jsx` |
  | Vue, Svelte, Astro, Angular, Web Components, plain HTML | the framework's name | `html` |
  | SwiftUI | `SwiftUI` | `swift` |
  | Jetpack Compose | `Compose` | `kotlin` |

  `label` is free text; `language` only sets the highlighting (other values include
  `tsx`, `typescript`, `javascript`, and `css`). With TypeScript, `@figma/code-connect/figma-types` in `compilerOptions.types` gives the
  template API's types. `parser` is optional and only for the legacy parsers.
- **Commands** (`npx figma connect …`): `parse` reads the files and prints what would be
  published, `--exit-on-unreadable-files` makes a broken file fail it; `preview` renders
  the snippets as Dev Mode would; `publish --dry-run` validates against the Figma API
  (network and a token); `publish` publishes; `unpublish --node <link> --label <label>`
  removes one; `create <node link>` writes a starting template from the Figma API (needs
  a token). `npx uxagent figma-connect <Name>` writes a starting template from the
  component registry instead, with no token.
- **Plans:** a Dev or Full seat on a Professional, Organization, or Enterprise plan.
  Professional plans allow one active library and one active framework (set by the first
  publish; an admin changes it under Admin → Settings → Resources → Code Connect); the
  mappings of another framework are kept but deactivated, and the Figma MCP server does
  not return them.
- **Tokens:** a personal access token in `FIGMA_ACCESS_TOKEN` (server-side only), with
  the scopes Code Connect: Write and File content: Read. For publishing from CI, Figma
  recommends a plan access token, which outlives its creator; Professional plans use a
  personal token.
- **Code Connect UI.** Figma can also make mappings in its own UI with a GitHub
  connection. Mappings published from files show there but can only be edited in the
  files; `publish --force` overwrites a conflicting UI mapping.
- **Two kinds of component.** Core components come from the library file; project-specific
  ones are designed in the site file. Both are mapped the same way, each to the node in
  the file where its main component lives.
- The token is a Figma [personal access token](https://help.figma.com/hc/en-us/articles/8085703771159).

Get it: npm [`@figma/code-connect`](https://www.npmjs.com/package/@figma/code-connect) ·
[docs](https://developers.figma.com/docs/code-connect/) ·
[template files](https://developers.figma.com/docs/code-connect/template-files/) ·
[CLI reference](https://developers.figma.com/docs/code-connect/cli-reference/) ·
[source](https://github.com/figma/code-connect) ·
[help center](https://help.figma.com/hc/en-us/articles/23920389749655).

## Enforcement (any stack)

### Stylelint

CSS validity: syntax errors, unknown properties, invalid values, through
`stylelint-config-standard`. Part of `lint`, where its findings are errors. It is also the
engine of the design-system validator, under a separate config (see
[Design-system validator](#design-system-validator)).

- **`lint`'s config does not check token use.** Hardcoded colors, spacing, radius, and
  typography are design-system findings, and the validator owns those (see
  [Validation and linting](design-in-code.md#validation-and-linting)).
- **`stylelint-declaration-strict-value` is not part of uxagent.** The plugin forces
  `var(…)` in chosen properties, which reports the validator's findings a second time, as
  errors that fail `lint` even when the deviation is logged with a rationale. It is also
  the weaker check: it accepts any function call, so literals inside `rgb()`, `calc()`,
  gradients, and `var()` fallbacks pass. For hints in the editor, use the validator's own
  rules instead (below).
- Parsing styles inside component files depends on the framework (a custom syntax for
  single-file components); plain `.css` files must keep the default parser.

Get it: [stylelint.io](https://stylelint.io/) · npm
[`stylelint`](https://www.npmjs.com/package/stylelint),
[`stylelint-config-standard`](https://www.npmjs.com/package/stylelint-config-standard).

### Design-system validator

A tool that implements the validator contract in
[`design-in-code.md`](design-in-code.md) and writes the deviations backlog. It is the only
check that reports design-system findings.

**uxagent ships it, tested, and the project runs it as `npx uxagent design-validator`.**
The script runs from the installed uxagent package (or from
`.uxagent/customizations/scripts/design-validator/`, when the project has customized it).
It needs Stylelint and three PostCSS packages as dev dependencies of the
project; setup offers to add them. The command is the same in every project and is not a
role, so there is nothing to wire. It checks every app in the config, or one with `--app <name>`.
It is the contract's rules as a custom Stylelint plugin, run by a small wrapper.
Stylelint already finds the files, parses CSS and the style blocks inside component files,
and splits values (`calc()`, gradients, `var()` fallbacks). A hand-written parser repeats
that work, and it is where missed findings hide. The
[`design-validator`](../skills/design-validator/SKILL.md) skill fills in the project's
settings and checks that it runs.

- **Configured under `validate` in `.uxagent/config.json`.** The global stylesheets, the
  files to check, the allowed global classes and variables, the component allowlist, and
  exemptions are all project settings, relative to the project root. Three things come
  from elsewhere in the config: the token prefix (`tokens.namespace`), the generated
  stylesheet it never checks (`tokens.css`), and the folders it reads (each app's `path`).
  The token usage map is `design-system/token-usage.json`.
- **The rules.** One rule per rule in the contract and per token usage rule. Each reads
  the token manifest and the token usage map. Rule ids match the contract's, because
  rationale is matched on them.
- **Its own config.** The validator runs with a config of its own: its rules and nothing
  else, the scoping rules as errors and the rest as warnings. It never loads `lint`'s
  Stylelint config, and `lint`'s config never loads its rules. Only the editor config
  (below) can put the two together.
- **The wrapper is the command.** It runs Stylelint through its Node API (`stylelint.lint`),
  keeps only results from its own rules, and maps each to a backlog entry. It adds the
  checks that are not about one file (`token-unclassified`, and the warning for a
  usage-map group that matches no token), carries rationale forward, writes the backlog
  only when it changes, and sets the exit code itself: 0 with deviations present, 1 on any
  scoping error, 1 on any deviation under `--strict`. Stylelint's own exit code never
  decides it.
- **Inline styles in JSX.** Stylelint does not read a `style={{ … }}` object, so the
  wrapper does: it writes the entries whose values are written out as CSS and runs the
  same rules on them. What it reads and what it skips:
  [Inline styles in JSX](design-in-code.md#inline-styles-in-jsx).
- **`unscoped-style` depends on the framework.** Whether a style block is scoped depends
  on the framework (a `scoped` attribute, CSS modules, a compiler default), and the parser
  for component files may not expose it. Where a rule can't see it, the wrapper does that
  check. `global-component-leak` reads the allowed global classes list from `validate` in
  `.uxagent/config.json`.
- **Editor hints, optional.** Point the editor's Stylelint extension at the validator's
  config to see CSS errors and the validator's findings while editing. Findings in JSX
  inline styles do not show there; they appear when the validator runs. Nothing in `lint`
  changes. [`/uxagent-editor-setup`](../skills/uxagent-editor-setup/SKILL.md) offers this when it applies.
- **Needs Node.** Node 22.22 or later. A project on a stack without Node can write a
  validator in the stack's language against the same contract and run that in its
  place.
- **What it can't see:** utility classes written in markup, except Tailwind 4 classes
  with the class checks on ([Tailwind projects](design-in-code.md#tailwind-projects)),
  and styles written in JavaScript other than `style={{ … }}` objects in `.jsx` and
  `.tsx` files: styled-components, Emotion, an `sx` prop, and any value that is computed.

### Prettier + ESLint

Formatting and code lint, both part of `lint`. **Ignore the generated token CSS in every linter config**
(Prettier, ESLint, Stylelint), or each regeneration produces noise and lint failures in
files nobody may hand-edit.

Get them: [prettier.io](https://prettier.io/) · [eslint.org](https://eslint.org/). Add the
framework's own plugins for each (its file types and template syntax).

### `git diff --exit-code` in CI

Run after the validator, and after `npx uxagent design-tokens` where CI runs it. Fails the
job when a tracked generated file is stale (the deviations backlog; with the token step,
the token CSS, the manifest, and the unpacked token JSON), without failing on deviations
themselves. An app's `build` reads the committed token CSS and does not rebuild it.

### `git merge-tree --write-tree`

Tests whether two branches merge cleanly without touching the working tree. The
[`/uxagent-pr` skill](../skills/uxagent-pr/SKILL.md) (the `workflow` module; not installed
where that module is off) uses it to check a branch against its base and against other
open work.

## Editor

What each editor needs so the project's files look right: highlighting for every file type,
and the project's linters shown as underlines. The
[`/uxagent-editor-setup` skill](../skills/uxagent-editor-setup/SKILL.md) applies it. Every extension
id below was confirmed on both the Visual Studio Marketplace and Open VSX on 2026-11-19;
ids can change, so confirm again before adding one.

### VS Code, Cursor, and Antigravity

Cursor and Google's Antigravity are built on VS Code and read the same project files.

- **Project files.** `.vscode/extensions.json` lists `recommendations`, which the editor
  offers to install when the folder is opened. `.vscode/settings.json` holds workspace
  settings. Both are read only from the folder that is open, so open the repo's root folder.
  Both may hold comments and trailing commas.
- **What `npx uxagent editor-setup` writes.** The recommendations for the file types and
  linters it finds in the apps' folders (the ids below), and, when Stylelint is in the
  project, `stylelint.validate` with a language id for each file type, the editor's own
  CSS checks turned off, and `stylelint.configFile`. It merges into existing files: it adds
  to a list, sets a key only when the file does not have it, and never removes or changes
  what is there; comments stay. A file that is not valid JSON is left alone. It installs
  nothing.
- **The Stylelint config the editor loads.** With the validator on, `stylelint.configFile`
  is a path from the project root. When the project has a Stylelint config file, the script
  writes `stylelint.editor.config.mjs` at the root, which imports the validator's
  `editor-config.mjs` and extends the project's file, so the editor shows `lint`'s errors
  and the design-system hints. Otherwise it points at the validator's editor config
  directly. That file is in the validator's script folder: inside the installed package
  (`node_modules/uxagent/scripts/design-validator/`), or in
  `.uxagent/customizations/scripts/design-validator/` when the project has customized the
  validator. Run the command again after customizing the validator, or going back to
  uxagent's: it corrects the path. A path in this setting is not documented to take variables, so the
  script writes a plain one; if underlines do not appear, check it first.
- **Where extensions come from.** VS Code uses the
  [Visual Studio Marketplace](https://marketplace.visualstudio.com/vscode); Cursor and
  Antigravity use [Open VSX](https://open-vsx.org/), so confirm an id is published there
  too. VS Code and Cursor have a command-line installer: `code --install-extension <id>`,
  `cursor --install-extension <id>`. Google's docs name none for Antigravity, so there the
  user installs from the editor's Extensions panel.
- **Built in:** HTML, CSS, JavaScript, TypeScript (including JSX and TSX), JSON, Markdown.
- **Language extensions:** Svelte `svelte.svelte-vscode`, Vue `Vue.volar`, Astro
  `astro-build.astro-vscode`, MDX `unifiedjs.vscode-mdx`, Tailwind CSS
  `bradlc.vscode-tailwindcss`.
- **Stylelint** `stylelint.vscode-stylelint`
  ([settings](https://github.com/stylelint/vscode-stylelint#extension-settings)):
  - `stylelint.validate` lists the language ids to check; the default is only `css` and
    `postcss`. Add each one `lint` checks, such as `svelte`, `vue`, or `astro`.
  - Turn off the editor's own CSS checks (`css.validate`, `less.validate`,
    `scss.validate`) so the same line doesn't get two different messages.
  - `stylelint.configFile` loads one config file instead of searching for one. The
    extension documents `${workspaceFolder}` for some path settings but not this one;
    test a path before relying on it.
  - Tested against Stylelint 14 to 18.
- **ESLint** `dbaeumer.vscode-eslint`. When the config and dependencies live in a
  subfolder rather than the open folder, set `eslint.workingDirectories` to that folder,
  such as `["./app"]`.
- **Prettier** `esbenp.prettier-vscode`. Set it as `editor.defaultFormatter` for the file
  types it formats. `editor.formatOnSave` rewrites files on save, so it is the user's
  choice.

### JetBrains IDEs (WebStorm and others)

Stylelint, ESLint, and Prettier support is built in and turned on per project in Settings.
Vue support is bundled; Svelte and Astro come as plugins from the JetBrains Marketplace.
Project settings live in `.idea/`, which is mostly personal; don't commit it.

### Zed

Language support for frameworks comes from Zed's extensions panel. Project settings go in
`.zed/settings.json` at the project's root.

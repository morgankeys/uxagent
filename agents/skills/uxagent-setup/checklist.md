# Setup checklist

The canonical list of everything a project needs before uxagent is fully set up: tools to
install, configuration to write, decisions to record, and stubs to fill in. `/uxagent-setup`
([`SKILL.md`](SKILL.md)) reads this file, checks the project against it, and reports what is
left.

It is written for agents. Ids, levels, and role names are working notes; when talking to
the user, follow [`guiding-users.md`](../../context/guiding-users.md).

**This file holds definitions only. Never tick anything off here.** Each project's progress
lives in `.uxagent/setup-status.md`, one row per item id below, written by `/uxagent-setup`. Keeping
the two apart means an update of uxagent can replace this file with a newer version
without losing a project's progress: a new item simply shows up as a new row.

Rules and tool facts are not restated here. Each item links to the file that owns them:
rules in [`context/`](../../context/), procedures in other skills, tools (with where to get
them) in [`tooling.md`](../../reference/tooling.md).

## How to read an item

| Column | Meaning |
| --- | --- |
| **Item** | Stable id. Never rename one; status rows are matched on it. |
| **Who** | `user`: only a person can do it (a decision, an account, a file from Figma). `agent`: an agent does it once its inputs exist. `both`: the user decides or supplies something, then the agent does the work. |
| **Level** | `required`: a rule or check depends on it, so it can't be opted out of. The tool that does the job can still be swapped for an equivalent. `default`: set up unless the user opts out. `optional`: offered once, set up only if the user opts in. `anytime`: content that fills in as the project goes; reported, never a blocker. |
| **Module** | The uxagent module the item belongs to (`core`, `tokens`, `validator`, `figma`, `catalog`, `export`, `workflow`, `lint`, `ci`). When that module is off in `.uxagent/config.json`, the item is `n/a`, and `npx uxagent setup --status` says why. |
| **Needs** | Items that must be `done` first. An item whose needs aren't met is `waiting`, not `todo`. A need that is `n/a` or `opted out` doesn't block. |
| **Done when** | What to check in the project. *Ask* means it can't be seen from the project: take the user's word and record the date. |

Every `figma` item is `n/a` when `figma` is `false` in `.uxagent/config.json` (the project does
not use Figma). A `null` link there means the decision is still open (see `project-figma`).

Two commands are the same in every project: `npx uxagent design-tokens` generates the
token CSS, and `npx uxagent design-validator` checks the code against the design system.
Every other command belongs to an app and is named by role (`dev`, `build`, `lint`,
`check`, `stories`, `stories-build`, `connect`). Each app under `apps` in
`.uxagent/config.json` maps the roles to its real commands in `commands`. A role is wired
when its value is a command string, and `"n/a"` means the app will never have it. Where an
item says a role has a real command, that must hold in every app.

In Production mode (`mode: "production"`) the project's own git workflow, PR process,
linters, and CI stay in charge: the `workflow`, `lint`, and `ci` modules are off unless
the project turns them on, and their items are `n/a`. The stack was there first:
`stack-choice` records it.

In Prototype mode (`mode: "prototype"`) the project is a workspace that starts with no
code. Each prototype is an app in its own folder under `Code/`, and `apps` is empty until
the first one is created with [`/uxagent-stack-setup`](../uxagent-stack-setup/SKILL.md).
Every module is on.

## 1. Project

| Item | What | Who | Level | Module | Needs | Done when |
| --- | --- | --- | --- | --- | --- | --- |
| `project-install` | uxagent is installed in the project. | agent | required | core | | `.uxagent/config.json` and `.uxagent/lock.json` exist, and `npx uxagent setup --check` exits 0. |
| `project-figma` | Decide whether the project uses Figma, and record the site and library file links, or `figma: false`. | user | required | core | | `figma` in `.uxagent/config.json` is `false`, or both `figma.site` and `figma.library` are links. |
| `project-github` | Create `staging`, and apply the repo settings and rulesets in [`github.md`](../../reference/github.md). | user | default | workflow | | A `staging` branch exists on the remote. Settings and rulesets: *ask*; agents can't see them. |
| `repo-suggestions` | When the `workflow`, `lint`, or `ci` module is off: compare the project's own git workflow, PR process, linters, and CI with uxagent's reference ([`git-workflow.md`](../../context/git-workflow.md), [`github.md`](../../reference/github.md), [`/uxagent-pr`](../uxagent-pr/SKILL.md)) and offer improvements one at a time, including turning a module on and adding `npx uxagent design-validator` as a step in the project's CI. Nothing changes without a yes. | both | optional | core | `project-install` | The user has answered each suggestion (accepted or declined), or all three modules are on, so uxagent's own conventions are already in use. |

## 2. Stack

| Item | What | Who | Level | Module | Needs | Done when |
| --- | --- | --- | --- | --- | --- | --- |
| `stack-choice` | In an existing codebase, record its stack. In a bare repo, pick a stack and scaffold it, keeping `ux/` and `design-system/`. In Prototype mode, create the first prototype with [`/uxagent-stack-setup`](../uxagent-stack-setup/SKILL.md), which scaffolds it and records it. Either way the result is an entry for each app under `apps` in `.uxagent/config.json`. | both | required | core | `project-install` | `apps` has at least one app. Each app's `path` is the folder its code is in, that code has a project manifest, and its `stack` names the `framework`, `language`, and `styling` approach (none is `null`). |
| `stack-commands` | Wire the `dev`, `build`, and `check` roles in each app's `commands`. | agent | required | core | `stack-choice` | In every app, `dev` and `build` have real commands and `check` has one or `"n/a"`. |
| `stack-gitignore` | Ignore the stack's dependency folders, build output, and caches in `.gitignore`. | agent | required | workflow | `stack-choice` | After an install and a `build`, `git status` shows no dependency or build files. |
| `stack-architecture` | Fill in "In this codebase" in `design-system/README.md`. In Prototype mode, also fill in the root `ARCHITECTURE.md`: prose only, since each prototype's stack and commands are in the config. | agent | required | core | `stack-choice` | No section is still only its template comment, apart from sections for pieces that are opted out or `waiting`. |
| `stack-ci` | Replace the placeholders in `.github/workflows/ci.yml` with real commands. | agent | default | ci | `stack-commands` | No step whose role has a real command still echoes `TODO`. Steps for roles the project will never use (opted out or `"n/a"`) are deleted, not left as placeholders. |
| `stack-editor` | Set up the user's editor so every file type in the apps' folders is highlighted and the project's linters show as underlines ([`/uxagent-editor-setup`](../uxagent-editor-setup/SKILL.md)). | both | default | core | `stack-choice`, `lint-role` | The user says their files look right. For VS Code or Cursor, `.vscode/extensions.json` also recommends an extension for each file type and linter that needs one. |

## 3. Tokens

| Item | What | Who | Level | Module | Needs | Done when |
| --- | --- | --- | --- | --- | --- | --- |
| `tokens-source` | Bring in the token source. Default: export each variable collection from the Figma library file and drop the zips in `design-system/tokens/`, each named after its collection ([Figma variables export](../../reference/tooling.md#figma-variables-export)). | user | required | tokens | `project-figma` | The folder holds at least one export `.zip`, or `design-system/README.md` says where tokens are maintained and they are stored under `design-system/`. |
| `tokens-pipeline` | Run the token script, `npx uxagent design-tokens`, on the source ([design-tokens skill](../design-tokens/SKILL.md)). It ships with uxagent, so nothing is installed. Run it with no settings first; add settings under `tokens` in `.uxagent/config.json` only when the build stops, and move `tokens.css` or `validate.manifest` only if the project wants the files elsewhere. Adapt the script only where the skill says to. | agent | required | tokens | `tokens-source`, `tokens-namespace`, `stack-choice` | `npx uxagent design-tokens` exits 0; each collection is unpacked into its own tracked folder; the generated token CSS exists with a generated-file header; the token manifest is written where `validate.manifest` says; each app's `build` finds the CSS, whether it is committed or `build` runs `npx uxagent design-tokens` first. |
| `tokens-alpha-guard` | Nothing to write: the token script keeps alpha and checks it after every build ([the alpha gotcha](../design-tokens/SKILL.md#critical-the-alpha-gotcha)). Confirm it ran, and that the project has not swapped the script's colour conversion for its own. | agent | required | tokens | `tokens-pipeline` | The last `npx uxagent design-tokens` run printed `Alpha check passed`, and the script's colour conversion and guard are still in place; if the project replaced them, its build asserts that every source token with `alpha < 1` is emitted with alpha. |
| `tokens-namespace` | Settle the token prefix: `tokens.namespace` in `.uxagent/config.json`, the only place it is set (the token script and the validator both read it). Until it is set the prefix is `ds` (`--ds-color-primary`). Keep `ds` unless the codebase's token variables already carry another prefix or the user wants one, and write the choice down either way. Changing it later is the `rename-namespace` command in the design-tokens skill. | agent | required | tokens | `project-install` | `tokens.namespace` is set, not `null`, and every token variable in the generated token CSS, once that exists, starts with `--<namespace>-`. |
| `tokens-usage-map` | Replace the example groups in `design-system/token-usage.json` with this project's ([Token usage](../../reference/design-in-code.md#token-usage)). Its patterns are written after the prefix, and the manifest the token script wrote lists the tokens that exist. The agent proposes; the design-system owner decides. | both | default | validator | `tokens-pipeline`, `ds-validator` | The "starting example" note is gone from the file, and `npx uxagent design-validator` prints no warning for a group that matches no token. |

## 4. Enforcement

The checks always run; none can be skipped. Agents fix technical findings themselves; the
user decides what to do about design findings, not whether to look (see "Operating notes" in
the uxagent section of `AGENTS.md`). Design findings come only from the validator
(`npx uxagent design-validator`); `lint` is technical
([Validation and linting](../../reference/design-in-code.md#validation-and-linting)).

In an existing codebase, the validator's first run may report many deviations and scoping
errors. Deviations are recorded in `design-system/deviations-backlog.md`, never dropped;
working them down is gradual, not a setup blocker.

| Item | What | Who | Level | Module | Needs | Done when |
| --- | --- | --- | --- | --- | --- | --- |
| `ds-validator` | Set up the design-system validator ([`/design-validator`](../design-validator/SKILL.md)): fill in `validate` in `.uxagent/config.json` for the stack ([tool notes](../../reference/tooling.md#design-system-validator), [contract](../../reference/design-in-code.md#validator-contract)). | agent | required | validator | `stack-choice`, `tokens-pipeline`, `tokens-namespace` | `npx uxagent design-validator` exits 0 with deviations present and exits 1 on a scoping error (with an allowed global classes list in place, even if empty), `--strict` exits 1 on any deviation, `design-system/deviations-backlog.md` exists, and the project's `lint` config does not load the validator's rules. |
| `ds-components` | Bring the components the project already has into the workflow ([`/design-add-components`](../design-add-components/SKILL.md)): a registry row for each component of its own, and an entry on `validate.components.allow` for each package it means to keep using. Skip it when the project has no coded components. | both | optional | validator | `ds-validator` | `npx uxagent design-validator` lists no component of the project that is missing from the registry, and every `third-party-component` finding is either on the allowlist or in the backlog with a decision. |
| `lint-stylelint` | [Stylelint](../../reference/tooling.md#stylelint) with the standard config, for CSS validity (syntax, unknown properties, invalid values). Token use is not its job: the validator owns that. | agent | required | lint | `stack-choice` | `stylelint` and `stylelint-config-standard` are dev dependencies with a config, `lint` runs it, and no rule in the config fails `lint` over a hardcoded value. |
| `lint-prettier` | [Prettier](../../reference/tooling.md#prettier--eslint) for formatting. | agent | required | lint | `stack-choice` | It is a dev dependency with a config, and `lint` runs its check. |
| `lint-eslint` | [ESLint](../../reference/tooling.md#prettier--eslint) for code lint. | agent | required | lint | `stack-choice` | It is a dev dependency with a config, and `lint` runs it. |
| `lint-role` | Wire the `lint` role in each app's `commands`, and keep generated files out of every linter. | agent | required | lint | `stack-choice` | `lint` has a real command that runs all three, and each linter ignores the generated token CSS and the workbench's static output. |

## 5. Figma tools

| Item | What | Who | Level | Module | Needs | Done when |
| --- | --- | --- | --- | --- | --- | --- |
| `figma-mcp` | Connect the [Figma MCP server](../../reference/tooling.md#figma-mcp-server) to the agent tool in use, so agents can read the files and push captures back. Signing in is the user's step. | user | default | figma | `project-figma` | A Figma MCP tool answers in this session (for example, reading the library file). If none is available here, *ask*. |
| `figma-registry` | List the library's components in the [component registry](../../context/design-catalog.md#the-registry) (`design-system/guidelines/components.md`), with node links and variant properties. | agent | default | figma | `figma-mcp` | The registry has real rows for the library's components and the placeholder row is gone. |
| `figma-styles` | Record the library's saved type styles as compound styles in `design-system/tokens/styles.json` ([`/figma-styles`](../figma-styles/SKILL.md)), so the token build writes a utility class per style. | agent | default | figma | `figma-mcp`, `tokens-pipeline` | The file lists each text style of the library with its tokens, `npx uxagent design-tokens` writes its classes, or the user says the library has no saved styles. |
| `figma-capture` | Add [figma-capture-button](../../reference/tooling.md#figma-capture-button), loaded only in development. | agent | default | figma | `stack-choice` | It is a dev dependency, loaded behind the stack's dev-mode flag, and a search of the `build` output for `figma-capture` finds nothing. |

## 6. Component catalog

The `catalog-` items are done by [`/design-catalog`](../design-catalog/SKILL.md) and the
Code Connect items by [`/figma-connect`](../figma-connect/SKILL.md); both are safe to
rerun. Rules: [`design-catalog.md`](../../context/design-catalog.md).

| Item | What | Who | Level | Module | Needs | Done when |
| --- | --- | --- | --- | --- | --- | --- |
| `catalog-workbench` | Turn on the component workbench ([Storybook](../../reference/tooling.md#storybook) by default). | agent | default | catalog | `stack-choice`, and at least one component in the app's folder | `stories` and `stories-build` have real commands, the installer's example stories are gone, and the preview loads the global stylesheet and token CSS. |
| `catalog-stories` | A story for every component. | agent | default | catalog | `catalog-workbench` | Every registry row with a code path has a story id, `stories-build` passes, and `npx uxagent design-catalog --check` exits 0. |
| `catalog-addon-mcp` | Storybook's MCP add-on (`@storybook/addon-mcp`), so agents can query components and stories. | agent | optional | catalog | `catalog-workbench` | It is listed in the workbench's add-ons and pinned. |
| `figma-addon-designs` | `@storybook/addon-designs`, to embed each component's Figma frame in its story. Offer it when Code Connect can't be published on the project's Figma plan. | agent | optional | figma | `catalog-workbench`, `project-figma` | It is listed in the workbench's add-ons, and stories with a Figma node link carry it. |
| `figma-connect-setup` | Install and configure [Figma Code Connect](../../reference/tooling.md#figma-code-connect) ([`/figma-connect`](../figma-connect/SKILL.md); `npx uxagent figma-connect` reports what is missing). | agent | default | figma | `stack-choice`, `project-figma`, and at least one component in the app's folder | `@figma/code-connect` is a pinned dev dependency, `figma.config.json` exists in the project, `connect` has a real command, and `FIGMA_ACCESS_TOKEN` is added to the project's root `.env.example`: `npx uxagent figma-connect` shows every setup line as `ok`. |
| `figma-connect-core` | Code Connect mappings for core components: the ones that come from the library file. | agent | default | figma | `figma-connect-setup`, `figma-registry` | Every registry row with a code path and a library node link has `✓` under Code Connect, and `npx uxagent figma-connect --connect` lists none of them as ready and passes. |
| `figma-connect-project` | Code Connect mappings for project-specific components: built for this project and designed in the site file, not the library. | agent | default | figma | `figma-connect-setup` | Every such component has a registry row with a site-file node link and `✓` under Code Connect, or its Figma column is empty because it has no Figma counterpart. |
| `figma-connect-publish` | Publish the mappings: check the [plan requirement](../../reference/tooling.md#figma-code-connect), put a personal access token in `.env`, run `connect --publish`. Agents never publish. | user | default | figma | `figma-connect-core` | *Ask.* |

## 7. Content

Fills in as the project goes. `/uxagent-setup` reports these in one short list after everything
else and never treats them as blockers ("Unfilled is fine": see
`design-system/guidelines/README.md`).

| Item | What | Who | Level | Module | Needs | Done when |
| --- | --- | --- | --- | --- | --- | --- |
| `content-ds-summary` | Summarize the design system at the top of `design-system/README.md`. | both | anytime | core | `tokens-namespace` | The summary comment is replaced with real text. |
| `content-guidelines` | Fill in the guideline files in `design-system/guidelines/` and the content guideline, `ux/content/guidelines.md`. | both | anytime | core | | Report how many of the files are still stubs; there is no finish line. |
| `content-supplemental` | List tokens and assets that aren't Figma variables in `design-system/supplemental/README.md`. | both | anytime | core | | The list comment is replaced, or the user says there are none. |
| `content-personas` | Replace the example user and org in `ux/users/` with real ones, or delete them. | user | anytime | core | | No `example-user` or `example-org` folder is left, and the two list files name real entries or say there are none. |

Exporting the design system (`/design-export`) is done as needed, so it isn't a setup item
and isn't tracked.

## Stubs

Every placeholder uxagent seeds, and the item that fills it in. There are two kinds,
told apart by the **Where** column:

- **File stub:** Where is a file in the project, named by the default layout
  (`design-system/…` is mapped to `paths.designSystem` when that is not the default). It is
  **open** while the file contains the marker text. A file that does not exist is not open:
  it was deleted on purpose or never seeded.
- **Config stub:** Where is `config:` and a key path in `.uxagent/config.json`, such as
  `config:figma.site`. The marker column says `null`. It is **open** while the value in
  the file is `null` or the key is not there. Any other value closes it, and `figma: false`
  closes the keys under `figma`.

  A path that starts with `apps[]` is read in every app, so `config:apps[].commands.dev`
  is every app's `dev` command. It is open while any app's value is `null`; a command
  string or `"n/a"` closes it for that app. The status report names the apps that still need it, for
  example `config apps[web, docs].commands.dev`. While the config has no app at all, these
  stubs are open.

`ARCHITECTURE.md` at the project root is written in Prototype mode only, so its stubs
apply in that mode. In Production mode the status report counts them as `n/a`, even when
the project has a file of that name.

A stub whose item is `n/a` (its module is off, or Figma is not used) is not open. The
status report, `npx uxagent setup --status`, reads this table, so a marker must be copied exactly from the
file and must not contain a `|`.

A stub that is still open after its item is `done` means the item isn't done. Where
several items fill in one file, the item column names who owns each line; use the line
numbers the status report prints to see whose lines are left. A stub that is open because its piece
is opted out or `n/a` should be deleted from its file, not left as a placeholder;
`/uxagent-setup` offers to do that.

When a seeded file gains a placeholder, add its row here in the same change.

| Stub | Where | Marker | Item |
| --- | --- | --- | --- |
| `stub-figma-site` | `config:figma.site` | `null` | `project-figma` |
| `stub-figma-library` | `config:figma.library` | `null` | `project-figma` |
| `stub-stack-framework` | `config:apps[].stack.framework` | `null` | `stack-choice` |
| `stub-stack-language` | `config:apps[].stack.language` | `null` | `stack-choice` |
| `stub-stack-styling` | `config:apps[].stack.styling` | `null` | `stack-choice` |
| `stub-cmd-dev` | `config:apps[].commands.dev` | `null` | `stack-commands` |
| `stub-cmd-build` | `config:apps[].commands.build` | `null` | `stack-commands` |
| `stub-cmd-check` | `config:apps[].commands.check` | `null` | `stack-commands` |
| `stub-cmd-lint` | `config:apps[].commands.lint` | `null` | `lint-role` |
| `stub-cmd-stories` | `config:apps[].commands.stories` | `null` | `catalog-workbench` |
| `stub-cmd-stories-build` | `config:apps[].commands.stories-build` | `null` | `catalog-workbench` |
| `stub-cmd-connect` | `config:apps[].commands.connect` | `null` | `figma-connect-setup` |
| `stub-arch-tldr` | `ARCHITECTURE.md` | `<!-- In a few sentences: what is being prototyped` | `stack-architecture` |
| `stub-arch-stack` | `ARCHITECTURE.md` | `<!-- One line per prototype` | `stack-choice` |
| `stub-arch-structure` | `ARCHITECTURE.md` | `<!-- The folders inside a prototype` | `stack-architecture` |
| `stub-arch-styling` | `design-system/README.md` | `<!-- How this stack scopes` | `stack-architecture` |
| `stub-arch-validation` | `design-system/README.md` | `<!-- Which validator implements` | `ds-validator` |
| `stub-arch-catalog` | `design-system/README.md` | `<!-- Filled in by /design-catalog` | `catalog-workbench` |
| `stub-arch-maintenance` | `design-system/README.md` | `<!-- When to regenerate tokens` | `stack-architecture` |
| `stub-ci` | `.github/workflows/ci.yml` | `echo "TODO` | `stack-ci` |
| `stub-namespace-map` | `config:tokens.namespace` | `null` | `tokens-namespace` |
| `stub-usage-map-example` | `design-system/token-usage.json` | `starting example for a Material-style system` | `tokens-usage-map` |
| `stub-registry-row` | `design-system/guidelines/components.md` | `<Figma node link>` | `figma-registry` |
| `stub-registry-mapping` | `design-system/guidelines/components.md` | `### <Name>` | `figma-registry` |
| `stub-ds-summary` | `design-system/README.md` | `<!-- Summarize the system here` | `content-ds-summary` |
| `stub-supplemental` | `design-system/supplemental/README.md` | `<!-- List supplemental sources here` | `content-supplemental` |
| `stub-guideline-overview` | `design-system/guidelines/overview.md` | `- **Do** …` | `content-guidelines` |
| `stub-guideline-color` | `design-system/guidelines/color.md` | `- **Do** …` | `content-guidelines` |
| `stub-guideline-typography` | `design-system/guidelines/typography.md` | `- **Do** …` | `content-guidelines` |
| `stub-guideline-layout` | `design-system/guidelines/layout.md` | `- **Do** …` | `content-guidelines` |
| `stub-guideline-elevation` | `design-system/guidelines/elevation.md` | `- **Do** …` | `content-guidelines` |
| `stub-guideline-shape` | `design-system/guidelines/shape.md` | `- **Do** …` | `content-guidelines` |
| `stub-guideline-motion` | `design-system/guidelines/motion.md` | `- **Do** …` | `content-guidelines` |
| `stub-guideline-accessibility` | `design-system/guidelines/accessibility.md` | `- **Do** …` | `content-guidelines` |
| `stub-guideline-content` | `ux/content/guidelines.md` | `- **Do** …` | `content-guidelines` |
| `stub-guideline-components` | `design-system/guidelines/components.md` | `- **Do** …` | `content-guidelines` |
| `stub-persona-user` | `ux/users/personas/example-user/example-user.md` | `Profile of user` | `content-personas` |
| `stub-persona-org` | `ux/users/orgs/example-org/example-org.md` | `Profile of organization` | `content-personas` |

## Changing this checklist

- **New item:** add a row with a new id and its module, and its stub rows if it has
  placeholders. Projects pick it up as a new row the next time `/uxagent-setup` runs.
- **Retired item:** delete the row. `/uxagent-setup` flags the leftover status row so the project
  can drop it.
- **New tool:** its facts and links go in [`tooling.md`](../../reference/tooling.md); the
  row here links to that entry.

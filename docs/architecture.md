# How uxagent is built

For people and agents working on the uxagent package itself. Read this before changing
anything under `src/`, `agents/`, or `templates/`.

uxagent started as a template repo (`prototyping-kit`) that was copied to start each
prototype. It is now an npm package installed into any repo: a new one or an existing
codebase. The same material ships, turned inside out: instead of the code living inside
the kit's folders, the package adds three folders and some wiring to the project.

## Words

- **uxagent** or **the package:** this repo, as published to npm.
- **The project:** a repo that has uxagent installed. Never "the prototype" or "the kit";
  a project may be a long-lived production codebase.
- **App:** one codebase in the project that uses the design system: an entry under `apps`
  in `.uxagent/config.json`, with a `name`, a `path`, a `stack`, and its `commands`.
- **Role:** one of an app's commands, named by what it does (`dev`, `build`, `lint`,
  `check`, `stories`, `stories-build`, `connect`). The app's `commands` maps each role to
  the real command. Generating tokens and validating are not roles: they are
  `npx uxagent design-tokens` and `npx uxagent design-validator` in every project.

## What a project looks like

```
.uxagent/                   uxagent's settings and state; does not move
  config.json               the one config file (mode, paths, apps, Figma links, modules, token and validate settings)
  lock.json                 what uxagent wrote here, and at which version
  setup-status.md           setup progress, written by /uxagent-setup
  context/learned/          conventions this project has learned (project-owned)
  overrides/                ejected skills and context files, only if any
ux/                         visible, curated by people and agents; `paths.ux` can move it
  users/  assets/           example users and orgs, content assets
  flows/  patterns/         placeholders until those formats exist
  content/                  content guidelines
design-system/              default location; `paths.designSystem` can move it
  README.md                 what the system is, and "In this codebase": how the code implements it
  tokens/  assets/
  supplemental/
  guidelines/               one file per topic; components.md is the component registry
  token-usage.json          the token usage map
  deviations-backlog.md     written by the validator
  token-usage-review.md     written by the token usage review
  platform-components/      component ports for the platform export
  export/                   DESIGN.md (tracked) and platforms/ (ignored)
AGENTS.md                   gets a marked uxagent block; the rest belongs to the project
.claude/skills/ .cursor/skills/ .cursor/rules/    generated stubs that point into the package
node_modules/uxagent/       skills, context, reference docs, and all the code
```

The project's code is wherever it already is. Each app under `apps` in the config has a
`path` (default: one app, `app`, in `src`) that says where its styles and components live. There is no `Code/`, `Docs/`, `Agents/`, or `Export/`.

## Three kinds of file

Every file uxagent writes in a project is one of these, recorded in the lock file.

| Kind | Owner | What `uxagent sync` does | Examples |
| --- | --- | --- | --- |
| **Managed** | uxagent | Rewrites it. If a person edited it, leaves it and reports. | Skill stubs, Cursor rules, the block in `AGENTS.md` |
| **Seeded** | The project | Nothing, ever. Written once by `init` if absent. | `design-system/guidelines/*`, `design-system/README.md`, `.uxagent/config.json` |
| **Ejected** | The project | Nothing; reports when the packaged file has changed since. | `.uxagent/overrides/skills/uxagent-pr/SKILL.md` |

A file that already exists where a managed file would go, and that uxagent did not write,
is left alone. That is how a project's own skill of the same name wins over ours.

**Package files never hold project facts.** A fact about one project (its Figma links, its
token namespace, its stack, a convention it learned) goes in the project:

| Fact | Home |
| --- | --- |
| Mode, content folders, Figma links or `false`, modules, validator settings | `.uxagent/config.json` |
| Each app's folder, stack, and command for each role | `apps` in `.uxagent/config.json` |
| The token prefix | `tokens.namespace` in `.uxagent/config.json` |
| What the design system is, and its token groups | `design-system/README.md`, `design-system/token-usage.json` |
| Styling rules, how checks and the catalog are wired | "In this codebase" in `design-system/README.md` |
| Conventions learned while working, stack quirks | `.uxagent/context/learned/` |

## The package

```
bin/uxagent.mjs             entry
src/cli/index.mjs           command dispatch
src/config/                 defaults.mjs (modes, roles, modules), load.mjs (the only reader of .uxagent/config.json; exported as uxagent/config)
src/install/                init, sync, doctor, eject/restore, the lock file, managed blocks, stubs
src/setup/scan.mjs          reads the setup checklist and the project, writes .uxagent/setup-status.md
scripts/<name>/             one script per skill, with an index.mjs that exports cli
  design-validator/         the design-system validator (Stylelint plugin)
  design-export/            design-md/ and platforms/
agents/                     read in place by agents, from node_modules/uxagent/agents/
  manifest.json             every skill, routing row, rule, and Cursor rule, with its module
  skills/<name>/SKILL.md
  context/  prompts/  reference/
templates/                  what `init` seeds or renders
  ux/  design-system/       seeded into the project once
  uxagent/                  seeded into `.uxagent/` once (the learned-context README)
  github/                   the PR template (seeded with the `workflow` module) and the CI workflow (with `ci`)
  agents-block.md           the uxagent block for AGENTS.md
  cursor/rules/             Cursor rule templates
schema/config.schema.json
test/                       node --test; fixtures are built in temp folders
```

### Code conventions

- ES modules, Node 22.22 or later, no build step, no dependencies beyond those in
  `package.json`.
  the project with `loadConfig()` (`src/config/load.mjs`; scripts import it as `uxagent/config`), which searches upward from the
  the project with `loadConfig()` from `src/config/load.mjs`, which searches upward from the
  current folder for `.uxagent/config.json`.
- **No hardcoded project paths.** Use `config.paths.*` (relative to the project root,
  forward slashes) and `config.abs(rel)`. If a path is missing from `resolvePaths()`, add
  it there.
- **Apps come from the loader.** `config.apps` is always a normalized list. Use
  `config.app(name)` for exactly one app (the one named, or the only one),
  `config.selectApps(name)` for the one named or all of them, and `config.sourceFolders(name)`
  or `config.sourceGlobs(pattern, name)` for their folders. Nothing outside `src/config/`
  reads the raw `apps` key. A command that works on one app takes `--app <name>`.
- Paths in `.uxagent/config.json` are relative to the project root, including everything under
  `validate`.
- Tests use `node --test`, live under `test/<area>/*.test.mjs`, and build their projects in
  temp folders. `npm test` runs them all.

## Config

`.uxagent/config.json`, read only through `loadConfig()`:

```json
{
  "version": 2,
  "mode": "production",
  "agents": ["claude", "cursor", "copilot", "gemini"],
  "paths": { "designSystem": "design-system", "ux": "ux" },
  "apps": [
    {
      "name": "app",
      "path": "src",
      "stack": { "framework": null, "language": null, "styling": null },
      "commands": { "dev": null, "build": null, "lint": null, "check": null,
                    "stories": null, "stories-build": null, "connect": null }
    }
  ],
  "figma": { "site": null, "library": null },
  "modules": {},
  "skills": {},
  "tokens": { "namespace": null },
  "validate": {
    "include": null, "globalStylesheets": [],
    "allowedGlobalClasses": [], "allowedVariables": [], "exemptions": [],
    "components": { "allow": [] }
  }
}
```

- `version`: 2. An older file is refused with one error; nothing converts it.
- `mode`: `prototype` (every module on) or `production` (installed around a codebase;
  `workflow`, `lint`, and `ci` are off until `modules` turns them on).
- `apps`: one entry per app. `stack` records what it is built with. In `commands`, `null`
  means the role isn't wired yet and `"n/a"` means the app will never have it.
- `figma`: `false` means the project doesn't use Figma. A `null` link is undecided.
- `modules`: `core` is always on. The rest are `tokens`, `validator`, `figma`,
  `catalog`, `export`, `workflow`, `lint`, `ci`; each is on unless the mode or this key
  turns it off.
- `skills`: `{ "uxagent-pr": false }` opts out of one skill.
- `tokens`: `namespace` is the token prefix (`ds` while it is `null`) and the only place
  it is set. `css` is the generated stylesheet. Every other key is the token script's
  own setting; the loader passes them through as `config.tokens.settings`.
- `schema/config.schema.json` describes every key. Keep it in step with
  `src/config/defaults.mjs` and `scripts/design-validator/settings.mjs`.

### Modules

| Module | What it carries |
| --- | --- |
| `core` | `/uxagent-setup`, design-system conventions, guiding users, troubleshooting, `/uxagent-editor-setup` |
| `tokens` | The token pipeline skill and its token use review, the alpha guard |
| `validator` | The validator, the deviations backlog, the component checks |
| `figma` | Figma MCP, capture button, Code Connect |
| `catalog` | The component workbench (Storybook) |
| `export` | DESIGN.md and the platform packages |
| `workflow` | Git workflow, `/uxagent-pr`, the PR template, GitHub settings |
| `lint` | The lint setup items |
| `ci` | The CI skeleton |

## Commands

| Command | Does |
| --- | --- |
| `npx uxagent init` | Sets a repo up. Safe to rerun. |
| `npx uxagent sync` | Re-applies managed files after an update or config change. `--check` reports only. |
| `npx uxagent doctor` | Checks the install. |
| `npx uxagent eject <file>` / `restore <file>` | Overrides a packaged skill or context file, or drops the override. |
| `npx uxagent design-validator [--strict] [--app <name>]` | The validator. Checks every app, or the one named. |
| `npx uxagent setup` | Scans setup progress. `--sync` creates or updates `.uxagent/setup-status.md`. |
| `npx uxagent design-export design-md collect` / `lint [file]` | Helpers for `/design-export`. |
| `npx uxagent design-export platforms [targets…] [--list] [--self-test] [--out <dir>]` | The platform packages. |
| `npx uxagent design-export port-report <component file>` | The port report for one component. |
| `npx uxagent design-export inventory` | The registry's components and whether each one's source file exists. |

## Writing the docs in `agents/` and `templates/`

These rules exist because the docs are read from two places (this repo and
`node_modules/uxagent/`) and describe a project whose layout is configurable.

### Where things moved

| In prototyping-kit | In a uxagent project |
| --- | --- |
| `Code/` | The project's code. When a location matters: "the app's folder" (its `path` under `apps`, default `src/`). Never write `Code/`. |
| The command table in `Code/README.md` | `commands` of the app, under `apps` in `.uxagent/config.json` |
| `Code/ARCHITECTURE.md`, and the Quick Start and Gotchas in `Code/README.md` | "In this codebase" in `design-system/README.md`; quirks in `.uxagent/context/learned/` |
| `Code/.env`, `Code/.env.example` | `.env`, `.env.example` at the project root |
| `Code/ds-validate.config.json` | `validate` in `.uxagent/config.json` |
| `Code/scripts/ds-validate/` (a copy the prototype owned) | Gone. The validator runs from the package: `npx uxagent design-validator`. |
| `Docs/Design system/` | `design-system/` |
| `…/Figma/Tokens/`, `…/Figma/Assets/`, `…/Guidelines/`, `…/Supplemental/` | `design-system/tokens/`, `design-system/assets/`, `design-system/guidelines/`, `design-system/supplemental/` |
| `Docs/Design system/design-in-code architecture.md` | Package: `agents/reference/design-in-code.md` |
| `Docs/Tooling.md`, `Docs/github.md` | Package: `agents/reference/tooling.md`, `agents/reference/github.md` |
| `Docs/Personas/`, `Docs/Assets/` | `ux/users/`, `ux/assets/` |
| `Docs/setup-status.md` | `.uxagent/setup-status.md` |
| `Export/DESIGN.md` | `design-system/export/DESIGN.md` |
| `Export/design-system/` | `design-system/export/platforms/` |
| `Agents/skills/design-system-export/components/` | `design-system/platform-components/` |
| `Export/` as a drop zone for built prototypes | Gone. The project's own build output is its business. |
| `Agents/skills/`, `Agents/context/`, `Agents/prompts/` | Package: `agents/skills/`, `agents/context/`, `agents/prompts/` |
| "Record it in `Agents/context/`" (a learned convention) | `.uxagent/context/learned/` |
| The root `AGENTS.md` (rules, routing table) | The uxagent block in the project's `AGENTS.md` |
| Figma links written in two Markdown files | `figma` in `.uxagent/config.json` |
| `/setup` | `/uxagent-setup` |
| `node Agents/skills/…/scripts/….mjs` | The matching `npx uxagent …` command above |
| `new-prototype.sh`, `template-only` blocks, the provenance line, the `template` remote | Gone. Installing is `npx uxagent init`; the lock file records the version. |
| "the template", "the kit" | uxagent, the package |
| "the prototype", "this prototype" | the project |

### Rules

1. **Write default paths literally.** `design-system/guidelines/color.md`, `ux/users/`.
   The uxagent block in `AGENTS.md` tells agents to substitute the configured folder when
   `paths.designSystem` or `paths.ux` is not the default. Don't write "the design-system folder
   (`paths.designSystem`)" every time.
2. **Links between package files are relative Markdown links.** They resolve here and in
   `node_modules/uxagent/`.
3. **A package file names a project file as inline code, not a link:**
   `` `ux/content/guidelines.md` ``. A relative link from the package into a project can't resolve.
4. **A seeded file (under `templates/`) never contains a package path.** It names a skill
   (`/uxagent-setup`, "the `design-tokens` skill") or a document by title ("the validator
   contract, listed in the uxagent section of `AGENTS.md`"). Links between seeded files in
   the same tree (`design-system/` to `design-system/`, `ux/` to `ux/`) stay relative;
   across trees, use inline code.
5. **No project facts in the package** (see the table above). Where the old text said
   "record the namespace here", say where in the project it goes.
6. **Name an app's commands by role**, and uxagent's own commands in full
   (`npx uxagent design-validator`, `npx uxagent design-tokens`). In prose the first is
   "the validator". There is no `validate` or `tokens` role.
7. **Don't assume uxagent set the repo up.** In an existing codebase the stack, linters,
   CI, and git conventions were there first. Text that belongs only to a repo uxagent
   set up from scratch is part of the `workflow`, `lint`, or `ci` module; say "if the project uses uxagent's git
   workflow" or similar when a `core` document must mention it.
8. **Keep it short and plain.** The readers are agents and designers. Don't restate a rule
   that another file owns; link to it. Don't add history ("this used to be…").
9. **Don't rename, add, or delete files under `agents/`** without updating
   `agents/manifest.json` and the checks in `test/docs/`.

## How `sync` decides

`src/install/core.mjs` builds the list of files uxagent wants in the project (`desired`),
compares it with the project and the lock file (`plan`), and writes the difference
(`apply`). `init` writes `.uxagent/config.json` and then syncs; `doctor` is a plan that is
reported instead of applied.

- A managed file is rewritten only when its content still matches the hash in the lock.
  If a person edited it, it stays, and `sync` and `doctor` say so (`--force` replaces it).
- A file at a managed path that uxagent did not write is never touched. A skill shadowed
  this way also loses its row in the `AGENTS.md` block.
- A managed file that is no longer wanted (a skill opted out, a module or agent tool
  turned off) is deleted, if unedited.
- Blocks in files the project owns (`AGENTS.md`, `.gitignore`, an existing `CLAUDE.md`)
  sit between `uxagent:start` and `uxagent:end` markers. Only the text between them
  changes.
- A seed is written when it is absent and not yet listed under `seeded` in the lock. So a
  file the project deleted stays deleted, and a seed added by a later version arrives.
- Stub and routing paths go through one function, so an ejected file is picked up
  everywhere at once.

## Changing the validator

The validator and its contract, `agents/reference/design-in-code.md`, change together. A
change to a contract rule changes `scripts/design-validator/` and `test/design-validator/` in the same pull
request, with a fixture that fails without it. Rule ids (`ds/<id>`) are matched by the
backlog's rationale carry-forward, so never rename one. `npm run test:docs` fails when the
contract and the code list different rules.

## Checks

- `npm test`: validator, export, setup-scan, and installer tests.
- `npm run test:docs`: every relative link and anchor resolves; the manifest, the skills,
  the checklist, and the validator contract agree with each other.

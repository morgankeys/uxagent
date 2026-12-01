# Repo structure

How uxagent is laid out in a project. Load this before making changes that span folders,
and before editing any file you did not create.

## What uxagent adds

uxagent adds three folders, a block in `AGENTS.md`, and some generated stubs. The
project's code stays where it was. `apps` in `.uxagent/config.json` lists each app that
uses the design system, and an app's `path` says where its styles and components live.

- `.uxagent/`: how this project uses uxagent. It does not move.
  - `config.json`: the mode, the two content folders, the apps (each with its folder,
    its stack, and its command for each role), Figma links, modules, and the token and
    validator settings.
  - `setup-status.md`: setup progress, written by `/uxagent-setup`.
  - `context/learned/`: conventions this project has learned, in a folder per subject
    (`design-system/`, `ux/`, `codebase/`). Read these along with the packaged context.
  - `overrides/`: ejected skills and context files, if any.
  - `lock.json`: what uxagent wrote here, and at which version.
- `ux/`: users, flows, patterns, and content. Curated by people and agents. `paths.ux`
  can move it.
  - `users/`, `assets/`: example users and organizations, and content assets.
  - `flows/`, `patterns/`: placeholders until those formats are defined.
  - `content/`: the content guidelines (`content/guidelines.md`): voice, tone, and UI copy.
- `design-system/`: the design system's sources and records (`paths.designSystem` can
  move it): `README.md` (including "In this codebase", how this codebase implements the
  system), `tokens/`, `assets/`, `supplemental/`,
  `guidelines/`, `token-usage.json`, the backlog and review files that the validator and
  the token usage review write, `platform-components/`, and `export/`.
- `AGENTS.md`: has a marked uxagent block. The rest of the file belongs to the project.
- `.claude/skills/`, `.cursor/skills/`, `.cursor/rules/`: generated stubs that point into
  the package.

The skills, context, and reference files themselves are read in place from the installed
package, `node_modules/uxagent/agents/`. They are not copied into the project.

## Three kinds of file

| Kind | Owner | What `npx uxagent sync` does |
| --- | --- | --- |
| Managed | uxagent | Rewrites it. If a person edited it, leaves it and reports. |
| Seeded | The project | Nothing, ever. Written once by `init` if absent. |
| Ejected | The project | Nothing; reports when the packaged file has changed since. |

- **Managed:** the skill and rule stubs, and the uxagent block in `AGENTS.md`. Never
  hand-edit them. Change the cause (a config value, a module) and run `npx uxagent sync`.
- **Seeded:** `.uxagent/config.json`, `design-system/README.md`, the files under
  `design-system/guidelines/`, the starter files in `ux/`, and the README in
  `.uxagent/context/learned/`. Edit these freely; they are the project's.
- **Ejected:** a packaged skill or context file the project took over.

## Where facts go

A fact about this project never goes in a package file; those are shared by every
project.

| Fact | Home |
| --- | --- |
| The mode, the content folders, Figma links or `false`, modules, validator settings | `.uxagent/config.json` |
| Each app: its folder, its stack (framework, language, styling approach), and its command for each role | `apps` in `.uxagent/config.json` |
| The token prefix | `tokens.namespace` in `.uxagent/config.json` |
| What the design system is, and its token groups | `design-system/README.md`, `design-system/token-usage.json` |
| Styling rules, how checks and the component catalog are wired | "In this codebase" in `design-system/README.md` |
| Conventions learned while working, including stack quirks that cost someone time | `.uxagent/context/learned/` |

When you learn something the next agent should know, add a file to
`.uxagent/context/learned/`, in the folder for its subject (its `README.md` lists them).

## Changing what the package provides

- **Override a skill or context file:** `npx uxagent eject <file>` copies it to
  `.uxagent/overrides/`, where it takes over. `npx uxagent restore <file>` drops the override.
  When the packaged file changes later, `sync` reports it so the override can be
  reconciled.
- **Opt out of a skill:** set it to `false` under `skills` in `.uxagent/config.json`, for
  example `{ "uxagent-pr": false }`, then run `npx uxagent sync`.
- **Add a skill of the project's own:** put it in the agent tool's own folder
  (`.claude/skills/<name>/`, `.cursor/skills/<name>/`) as usual. uxagent never touches a
  file it did not write, so a project's own skill of the same name wins over the packaged
  one.

## Updating

Run `npm update uxagent`, then `npx uxagent sync`. Seeded files are not changed. Use
`npx uxagent doctor` to check the install.

## Single source of truth

When guidance could live in two places, put it in one and link from the other. In the
package, rules live in `context/`, procedures in `skills/` (which link to the rules
rather than restating them), and facts about third-party tools in `reference/tooling.md`.
Entry points keep at most a one-line reminder plus a link.

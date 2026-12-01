# Repo structure

How uxagent is laid out in a project. Load this before making changes that span folders,
and before editing any file you did not create.

## What uxagent adds

uxagent adds three folders, a block in `AGENTS.md`, and some generated stubs. The
project's code stays where it was. `npx uxagent setup` writes all of it, and is the one
command that installs, updates, checks, and resets. `apps` in `.uxagent/config.json` lists each app that
uses the design system, and an app's `path` says where its styles and components live.

- `.uxagent/`: everything uxagent runs and reads in this project. It does not move.
  - `config.json`: the mode, the two content folders, the apps (each with its folder,
    its stack, and its command for each role), Figma links, modules, and the token and
    validator settings.
  - `setup-status.md`: setup progress, written by `/uxagent-setup`.
  - `skills/`, `scripts/`, `context/`, `reference/`, `prompts/`: uxagent's skills, the
    scripts behind its commands, and its docs, copied from the package. These copies are
    the ones agents read and the ones that run.
  - `context/learned/`: conventions this project has learned, in a folder per subject
    (`design-system/`, `ux/`, `codebase/`). Read these along with the rest of `context/`.
    Setup never writes, resets, or removes anything here.
  - `lock.json`: what setup wrote here, at which version, and from which version of each
    file.
  - `base/`: for each copied file that was changed here, the uxagent version it started
    from. Setup merges updates against these. Commit the folder; never edit it.
  - `token-review-log.json`: which source files have had their token uses reviewed, and
    as of which content. `npx uxagent design-tokens review --mark` writes it. Commit it;
    never edit it.
- `ux/`: users, flows, patterns, and content. Curated by people and agents. `paths.ux`
  can move it.
  - `users/`, `assets/`: example users (`users/personas/`) and organizations (`users/orgs/`), and content assets.
  - `flows/`, `patterns/`: placeholders until those formats are defined.
  - `content/`: the content guidelines (`content/guidelines.md`): voice, tone, and UI copy.
- `design-system/`: the design system's sources and records (`paths.designSystem` can
  move it): `README.md` (including "In this codebase", how this codebase implements the
  system), `tokens/`, `assets/`, `supplemental/`,
  `guidelines/`, `token-usage.json`, the backlog and review files that the validator and
  the token usage review write, `platform-components/`, and `export/`.
- `AGENTS.md`: has a marked uxagent block. The rest of the file belongs to the project.
- A prototype workspace (Prototype mode, `mode: "prototype"` in the config) also has
  `Code/`, which holds one folder per prototype, and a root `ARCHITECTURE.md` and
  `README.md` that describe the workspace. See "Prototype mode" below.
- `.claude/skills/`, `.cursor/skills/`, `.agents/skills/`, `.cursor/rules/`: generated
  stubs, one set for each agent tool listed under `agents` in the config. Each points at
  a file in `.uxagent/`.
- `node_modules/uxagent/`: the installed package: the setup command, the launcher behind
  `npx uxagent`, and a reference copy of every copied file. Never edit it, and do not read
  skills or run scripts from there when the project has its own copy.

## Prototype mode

A project is set up in one of two modes. In Production mode uxagent is installed around a
codebase that was already there, and that codebase's own git workflow, linters, and CI
stay in charge. In Prototype mode the project is a workspace made for prototyping, which
starts with no code:

- `design-system/` and `ux/` are at the root, where they are easy to find, and never move.
- All code is under `Code/` in a prototype workspace, one folder per prototype. Each
  prototype is an app: an entry under `apps` in `.uxagent/config.json` with its `path`
  (`Code/<name>`), its `stack`, and its `commands`. `apps` is empty until the first
  prototype is created.
- Nothing under `Code/` in a prototype workspace is a source of truth. A prototype can be
  deleted and built again from the design system and the UX content, and several
  prototypes share them.
- `ARCHITECTURE.md` at the root is prose about the workspace: what is being prototyped, a
  line per prototype, and what is inside one. It never repeats a prototype's stack or
  commands, which are in the config.
- Every module is on, including uxagent's git workflow, lint items, and CI skeleton.

`npx uxagent create-prototype <name>` makes a workspace in a new folder, and
`npx uxagent stack-setup` creates a prototype in one. Their skills are
[`/uxagent-create-prototype`](../skills/uxagent-create-prototype/SKILL.md) and
[`/uxagent-stack-setup`](../skills/uxagent-stack-setup/SKILL.md).

## Three kinds of file

| Kind | Owner | What `npx uxagent setup` does on a later run |
| --- | --- | --- |
| Copied | uxagent, until the project changes it | Replaces it with the package's newer version while it is untouched. Once it has been edited here, merges the package's changes into it and keeps the edits. Once it has been rewritten here, never writes to it, and shows what changed in the package's version. |
| Generated | uxagent | Rewrites it from the config while it is untouched. If a person edited it, leaves it and says so. |
| Seeded | The project | Nothing, ever. Written once if absent. |

- **Copied:** the skills, scripts, and docs in `.uxagent/`. Editing one is how a project
  takes it over; there is no separate override folder.
- **Generated:** the skill and rule stubs, the agent entry files (`CLAUDE.md` and the
  like, when setup created them), and the uxagent block in `AGENTS.md`. Don't hand-edit
  them. Change the cause (a config value, a module) and run `npx uxagent setup`.
- **Seeded:** `.uxagent/config.json`, `design-system/README.md`, the files under
  `design-system/guidelines/`, the starter files in `ux/`, and the README in
  `.uxagent/context/learned/`. Edit these freely; they are the project's. In Prototype
  mode the root `ARCHITECTURE.md`, the root `README.md` (when the folder had none), and
  the README in `Code/` are seeded too.

A file that was already in the project where uxagent would write one is never
overwritten.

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
| In Prototype mode: what is being prototyped, a line per prototype, and what is inside one | The root `ARCHITECTURE.md` |

When you learn something the next agent should know, add a file to
`.uxagent/context/learned/`, in the folder for its subject (its `README.md` lists them).

## Changing what uxagent provides

- **Change a skill, a doc, or a script:** edit the project's copy in `.uxagent/`. Setup
  never replaces a changed file without being told to. It lists the changed files
  ("Modified vs source") and asks once what to do with them: merge uxagent's changes in,
  keep yours, or overwrite. `npx uxagent setup --reset <file>` puts uxagent's version of
  one file back.
- **Adapt a script to another stack:** rewrite the copy, then record it with
  `npx uxagent setup --adapted <file>`, so setup never writes to it. An update shows what
  changed in uxagent's version; after bringing that across by hand, record it with
  `npx uxagent setup --merged <file>`.
- **Opt out of a skill:** set it to `false` under `skills` in `.uxagent/config.json`, for
  example `{ "uxagent-pr": false }`, then run `npx uxagent setup`. Its copy, its script,
  and its stubs are removed. A module turned off under `modules` works the same way.
- **Add a skill of the project's own:** put it in the agent tool's own folder
  (`.claude/skills/<name>/`, `.cursor/skills/<name>/`) as usual. uxagent never touches a
  file it did not write, so a project's own skill of the same name wins over the packaged
  one.

## Updating

Commit your work, update the `uxagent` package with the project's package manager, then
run `npx uxagent setup`. It replaces the copied and generated files that are untouched.
For the copied files that were changed here it asks: merge uxagent's changes in, keep
them as they are, or overwrite them. A merge goes through git; where the project and
uxagent changed the same lines, the file gets ordinary conflict markers to settle. For a
file that is kept, or that was rewritten here, it shows what changed. Seeded files are not
changed. Review the result with `git diff` before committing it. `/uxagent-setup` walks
through all of this. `npx uxagent setup --check` reports what a run would change without
changing anything, and `npx uxagent setup --help` lists the rest.

## Single source of truth

When guidance could live in two places, put it in one and link from the other. In the
package, rules live in `context/`, procedures in `skills/` (which link to the rules
rather than restating them), and facts about third-party tools in `reference/tooling.md`.
Entry points keep at most a one-line reminder plus a link.

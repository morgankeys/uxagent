# Repo structure

How uxagent is laid out in a project. Load this before making changes that span folders,
and before editing any file you did not create.

## What uxagent adds

uxagent adds three folders, a block in `AGENTS.md`, and some generated stubs. The
project's code stays where it was. `npx uxagent setup` writes all of it, and is the one
command that installs, checks, and resets. `apps` in `.uxagent/config.json` lists each app that
uses the design system, and an app's `path` says where its styles and components live.

- `.uxagent/`: what uxagent reads and records in this project. It does not move.
  - `config.json`: the mode, the two content folders, the apps (each with its folder,
    its stack, and its command for each role), Figma links, modules, and the token and
    validator settings.
  - `setup-status.md`: setup progress, written by `/uxagent-setup`.
  - `.library/`: uxagent's own zone. Its skills (`skills/`) and its docs (`context/`,
    `reference/`, `prompts/`), written by setup from the installed package and rewritten
    on every update. These are the files agents read. Never edit one: setup stops on an
    edited file until the edit is kept another way or dropped (see "Changing what
    uxagent provides").
  - `customizations/`: the project's zone. Setup never writes, resets, or removes
    anything here, apart from seeding the one README in `context/` on a first run.
    - `skills/<name>/` and `scripts/<name>/`: this project's own version of a uxagent
      skill or script, made by `npx uxagent customize`. Where one exists, it is the one
      agents read and the one the command runs.
    - `context/`: conventions this project has learned, in a folder per subject
      (`design-system/`, `ux/`, `codebase/`). Read these along with the library's
      `context/`.
    - `reference/`, `prompts/`: reference docs and prompts the project adds.
  - `lock.json`: what setup wrote here, and at which uxagent version. Commit it; never
    edit it.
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
- `.claude/skills/`, `.agents/skills/`, `.cursor/rules/`: generated stubs, for the agent
  tools listed under `agents` in the config. Claude Code reads `.claude/skills/`; Cursor,
  Copilot, Gemini, and Antigravity share `.agents/skills/`. Each stub points at a skill
  in `.uxagent/.library/`, or in `.uxagent/customizations/` when the project has
  customized that skill.
- `node_modules/uxagent/`: the installed package: the launcher behind `npx uxagent`, the
  setup, update, and customize commands, and the scripts behind every other command,
  which run from there. Never edit it. Read skills and docs from `.uxagent/`, never from
  the package.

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

## Whose file is it

| Kind | Owner | What `npx uxagent setup` does on a later run |
| --- | --- | --- |
| Library | uxagent | Replaces it whenever uxagent's version changes. If it was edited here, stops, changes nothing, and says how to keep the edit or drop it. |
| Generated | uxagent | Rewrites it from the config while it is untouched. If a person edited it, leaves it and says so. |
| Customization | The project | Nothing, ever. |
| Seeded | The project | Nothing, ever. Written once if absent. |

- **Library:** the skills and docs in `.uxagent/.library/`. Don't edit them.
- **Generated:** the skill and rule stubs, the agent entry files (`CLAUDE.md` and the
  like, when setup created them), and the uxagent block in `AGENTS.md`. Don't hand-edit
  them. Change the cause (a config value, a module) and run `npx uxagent setup`.
- **Customization:** everything in `.uxagent/customizations/`. The project's to edit.
- **Seeded:** `.uxagent/config.json`, `design-system/README.md`, the files under
  `design-system/guidelines/`, the starter files in `ux/`, and the README in
  `.uxagent/customizations/context/`. Edit these freely; they are the project's. In
  Prototype mode the root `ARCHITECTURE.md`, the root `README.md` (when the folder had
  none), and the README in `Code/` are seeded too.

uxagent's scripts are not files in the project at all: they run from the installed
package, so installing a new uxagent updates them.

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
| Conventions learned while working, including stack quirks that cost someone time | `.uxagent/customizations/context/` |
| In Prototype mode: what is being prototyped, a line per prototype, and what is inside one | The root `ARCHITECTURE.md` |

When you learn something the next agent should know, add a file to
`.uxagent/customizations/context/`, in the folder for its subject (its `README.md` lists
them).

## Changing what uxagent provides

- **Change what a skill or a command does here:** make it the project's own first.
  `npx uxagent customize skills/<name>` copies the skill into
  `.uxagent/customizations/skills/<name>/` and points the agent tools at that version;
  `npx uxagent customize scripts/<name>` does the same for the script a command runs.
  Then edit the project's version. A skill and its script are customized separately.
  uxagent's later changes do not reach a customization: after an update, setup names the
  ones uxagent changed, and the project brings across what it wants by hand.
  [`/uxagent-customize`](../skills/uxagent-customize/SKILL.md) walks through all of it.
- **Add to uxagent's docs:** docs are added to, not edited. Put the project's own
  context, reference doc, or prompt in a new file under `.uxagent/customizations/`, and
  give it a row in the project's part of `AGENTS.md`, outside the uxagent section.
- **An edit in `.uxagent/.library/`** stops setup. Keep it by customizing the skill, or
  drop it with `npx uxagent setup --reset <file>`; setup prints both commands.
- **Opt out of a skill:** set it to `false` under `skills` in `.uxagent/config.json`, for
  example `{ "uxagent-pr": false }`, then run `npx uxagent setup`. Its files in the
  library and its stubs are removed, and its command goes with it. A module turned off
  under `modules` works the same way.
- **Add a skill of the project's own:** put it in the agent tool's own folder
  (`.claude/skills/<name>/`, `.agents/skills/<name>/`) as usual. uxagent never touches a
  file it did not write, so a project's own skill of the same name wins over the packaged
  one.

## Updating

An update has two steps: install the new `uxagent` package with the project's package
manager, then run `npx uxagent setup`. `npx uxagent update` does both, and asks before it
installs. The first step updates the scripts, which run from the package. The second
rewrites `.uxagent/.library/` and the generated files that are untouched, and asks
nothing. Until it has run, every uxagent command says that the skills and docs are from
the older version. Nothing in `.uxagent/customizations/` is changed, and seeded files are
not changed; setup names each customized skill or script that uxagent changed its own
version of. Review the result with `git diff` before committing it.
[`/uxagent-update`](../skills/uxagent-update/SKILL.md) walks through all of this.
`npx uxagent setup --check` reports what a run would change without changing anything,
and `npx uxagent setup --help` lists the rest.

## Single source of truth

When guidance could live in two places, put it in one and link from the other. In the
package, rules live in `context/`, procedures in `skills/` (which link to the rules
rather than restating them), and facts about third-party tools in `reference/tooling.md`.
Entry points keep at most a one-line reminder plus a link.

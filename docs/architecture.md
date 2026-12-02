# How uxagent is built

For people and agents working on the uxagent package itself. Read this before changing
anything. The options of `.uxagent/config.json` are in [`configuration.md`](configuration.md).

uxagent is an npm package that installs design-system guardrails and agent skills into a
repo: an existing codebase (Production mode) or a new prototype workspace (Prototype
mode). One command, `npx uxagent setup`, installs it, updates it, checks it, and resets
it. One skill, `/uxagent-setup`, walks a person through the rest.

## Words

- **The package:** this repo, as published to npm.
- **The project:** a repo that has uxagent installed. Never "the prototype" or "the kit";
  a project may be a long-lived production codebase.
- **Reference copy:** the package's copy of a file that setup copies into a project.
- **App:** one codebase in the project that uses the design system: an entry under `apps`
  in `.uxagent/config.json`, with a `name`, a `path`, a `stack`, and its `commands`.
- **Role:** one of an app's commands, named by what it does (`dev`, `build`, `lint`,
  `check`, `stories`, `stories-build`, `connect`). Generating tokens and validating are
  not roles: they are `npx uxagent design-tokens` and `npx uxagent design-validator` in
  every project.

## The copy model

Everything a project uses is copied into the project, under `.uxagent/`: the skills, the
docs agents read, and the scripts behind the commands. The copies are what agents read and
what runs. The package keeps the reference copy of every file, and setup uses it to
install, to reset a file, and to merge an update into a file the project changed.

So a project can change anything uxagent gave it by editing its own copy, and nothing
breaks when the package is updated: setup replaces what nobody touched, merges into what
was edited, and leaves alone what was rewritten. There is no override folder, no eject,
and no restore.

## The package

```
bin/uxagent.mjs             entry: runs the launcher
src/cli/index.mjs           the launcher: finds a command in the manifest and runs the right copy of its script
src/cli/ask.mjs             how a command asks for a decision (exported as uxagent/ask)
src/cli/notice.mjs          the update notice
src/config/defaults.mjs     modes, modules, roles, stack facts, default paths, the config setup writes
src/config/load.mjs         loadConfig(): the only reader of .uxagent/config.json (exported as uxagent/config)
src/registry/registry.mjs   the only reader of the component registry (exported as uxagent/registry)
src/setup/                  the setup command; it always runs from the package
  index.mjs                 options, questions, and what a run prints
  detect.mjs                what a first run finds: a bare folder, a codebase, an old prototyping-kit
  desired.mjs               what setup wants in a project: copies, generated files, blocks, seeds
  plan.mjs                  plan() works out every change; apply() writes it; --reset, --adapted, --merged; the report
  lock.mjs                  the lock file, and the state of a copied file with its two thresholds
  merge.mjs                 an update of a changed file: its base, the three-way merge, .uxagent/base/
  git.mjs                   the few questions setup asks git; each answers "no" when there is no git
  packages.mjs              the packages scripts need, and adding them
  prototype.mjs             Prototype mode's first run: collisions, the first commit, the old kit's steps
  status.mjs                the setup checklist, the status file, and setup --status
  reference.mjs             where the package is, its version, what it ships, blob hashes
src/index.mjs               the package's main export: the config loader
scripts/<skill name>/       one script per skill that has one; index.mjs exports cli
agents/                     what agents in a project read
  manifest.json             every skill, routing row, and Cursor rule, with its module
  README.md                 the index of what is here (not copied)
  skills/<name>/SKILL.md    one folder per skill; checklist.md is in skills/uxagent-setup/
  context/  reference/  prompts/
templates/                  what setup seeds or renders
  design-system/  ux/       seeded into the two content folders
  uxagent/                  seeded into .uxagent/ (the learned-context README)
  prototype/                seeded into a prototype workspace's root: ARCHITECTURE.md, README.md, Code/README.md
  github/                   the pull request template (workflow module) and the CI workflow (ci module)
  agents-block.md           the uxagent block in AGENTS.md
  cursor/rules/             Cursor rule templates
schema/config.schema.json   the JSON schema of .uxagent/config.json
test/<area>/                node --test suites, one folder per area
test/docs/                  the doc checks (npm run test:docs)
docs/                       for people working on the package; not shipped
```

The folders under `agents/` and `scripts/` are mirrored exactly in `.uxagent/`
(`agents/skills/x` becomes `.uxagent/skills/x`, `scripts/x` becomes `.uxagent/scripts/x`),
so a relative link between two packaged files resolves in both places.
`agents/README.md` and `agents/manifest.json` are not copied.

### Code conventions

- ES modules, Node 22.22 or later, no build step, and no runtime dependencies. Stylelint
  and the PostCSS packages are dev dependencies here, for the tests. A project owns its
  own copies (see "The script contract").
- **No project paths in code.** Ask `loadConfig()`. Use `config.paths.*` (relative to the
  project root, forward slashes) and `config.abs(rel)`. If a path is missing, add it to
  `resolvePaths()` in `src/config/load.mjs`.
- **Apps come from the loader.** `config.apps` is always a normalized list. Use
  `config.app(name)` for exactly one app (the one named, or the only one, or an error that
  lists the names), `config.selectApps(name)` for the one named or all,
  `config.sourceFolders(name)`, and `config.sourceGlobs(pattern, name)`. Nothing outside
  `src/config/` reads the raw `apps` key. A command that works on one app takes
  `--app <name>`.
- Every command prints what it did and what to do next, in words a person can follow
  without the skill.
- Tests live in `test/<area>/*.test.mjs` and build their projects in temp folders.

## A project after setup

### Production mode

Installed around a codebase that is already there. The code stays where it is.

```
.uxagent/                   everything uxagent runs and reads; it does not move
  config.json               the one config file
  lock.json                 what setup wrote, at which version, from which reference copy
  base/<blob id>            the reference copy each changed copied file started from
  token-review-log.json     which files' token uses were reviewed; written by design-tokens review --mark
  setup-status.md           setup progress: rows added by setup, filled in by /uxagent-setup
  skills/<name>/            every skill that is on
  scripts/<name>/           the script of every skill that is on and has one
  context/  reference/  prompts/    the docs, copied whole whatever the modules
  context/learned/          conventions this project has learned (the project's own)
design-system/              paths.designSystem
  README.md                 what the system is, and "In this codebase": how the code implements it
  tokens/                   Figma export zips, unpacked/<collection>/, tokens.css, manifest.json, styles.json
  guidelines/               one file per topic; components.md is the component registry
  assets/  supplemental/
  token-usage.json          the token usage map
  deviations-backlog.md     written by the validator
  token-usage-review.md     written by the token use review
  platform-components/      component ports for the platform export
  export/                   DESIGN.md (committed) and platforms/ (ignored)
ux/                         paths.ux
  users/                    example users and organizations
  flows/  patterns/         placeholders until those formats exist
  content/guidelines.md     the content guidelines
  assets/
AGENTS.md                   a marked uxagent block; the rest is the project's
CLAUDE.md  GEMINI.md  .github/copilot-instructions.md    entry files that point at AGENTS.md
.claude/skills/  .cursor/skills/  .agents/skills/        a stub per skill, pointing into .uxagent/
.cursor/rules/ux-<name>.mdc                              Cursor rules
.gitignore                  a marked uxagent section
node_modules/uxagent/       the setup command, the launcher, and every reference copy
```

Skill stubs go where each agent tool reads skills (`SKILL_DIRS` in `src/setup/desired.mjs`):
`.claude/skills/` for Claude Code, `.cursor/skills/` for Cursor, and `.agents/skills/` for
Copilot, Gemini, and Antigravity, which share it. Only the tools listed under `agents` in the config
get stubs, rules, and entry files; `AGENTS.md` is always written.

The `workflow`, `lint`, and `ci` modules are off in this mode, so there is no pull request
template, no CI workflow, and no `uxagent-pr` skill until the project turns them on.

### Prototype mode

A workspace made for prototyping, which starts with no code. It has everything above,
with every module on, plus:

```
Code/                       one folder per prototype; a short README until the first one
  <name>/                   a prototype, added by npx uxagent stack-setup; an app in the config
ARCHITECTURE.md             prose about the workspace; points at the config for stacks and commands
README.md                   for the workspace's owner, when the folder had none
.github/pull_request_template.md  .github/workflows/ci.yml
package.json                created when setup adds uxagent and the validator's packages
```

`design-system/` and `ux/` stay at the root in this mode. The config has
`"mode": "prototype"` and `"apps": []` until the first prototype. The `.gitignore` section
also ignores `node_modules/`, `.env`, and `.DS_Store`. Setup ends its first run with a git
repository whose first commit is the setup, or says exactly why it did not.

## What setup writes

Every file setup writes is one of four kinds, and the lock records which.

| Kind | Examples | Owner | What a later `npx uxagent setup` does |
| --- | --- | --- | --- |
| **Copied** | `.uxagent/skills/*`, `.uxagent/scripts/*`, `.uxagent/context/*` | uxagent, until the project changes it | Replaces it while untouched. Changed here: lists it under "Modified vs source" and asks once whether to merge uxagent's changes in, keep it, or overwrite it. Declared adapted: never writes it, and shows what changed upstream. |
| **Generated** | skill stubs, Cursor rules, the entry files setup created | uxagent | Rewrites it from the config while untouched. Changed by a person: leaves it and says so. |
| **Seeded** | `.uxagent/config.json`, `design-system/README.md`, `design-system/guidelines/*`, the files in `ux/`, the Prototype mode root files | the project | Nothing, ever. Written once when absent and never seeded before, so a seed the project deleted stays deleted and a seed a later version adds still arrives. |
| **Marked block** | the uxagent block in `AGENTS.md`, the section in `.gitignore`, a pointer to `AGENTS.md` in an agent entry file the project already had | the project, outside the markers | Rewrites the text between `uxagent:start` and `uxagent:end` on every run. Text outside the markers is never touched. |

Three promises hold for every kind:

- Setup never writes outside the project root.
- A file at a copied or generated path that uxagent did not write is never touched, by an
  update or by any reset. That is how a project's own skill of the same name wins; its
  routing row is dropped from the `AGENTS.md` block too.
- A recorded file that is no longer wanted (its skill opted out, its module or agent tool
  turned off, the package dropped it) is deleted when untouched. When it was changed, it is
  kept, reported once, and dropped from the lock: it is the project's from then on.

A fact about one project never goes in a package file. It goes in the config (mode,
paths, apps with their stack and commands, Figma links, modules, token and validator
settings), in `design-system/README.md` and `design-system/token-usage.json`, or in
`.uxagent/context/learned/`.

## The lock and updates

`.uxagent/lock.json` (`src/setup/lock.mjs`) records the uxagent version that last ran
setup and, one line per file:

- `copied`: each copied file with `ref`, the git blob id of the reference copy it was
  written from; `"state": "adapted"` when declared; and, for a file the project changed,
  `settled`, the blob id of the uxagent version the project last decided about it against;
- `generated`: each generated file with the blob id of the text setup wrote;
- `blocks` and `seeded`: lists of paths.

The id is what `git hash-object` gives, so once a project has committed its copies,
`git cat-file -p <ref>` returns the reference copy.

### The three states of a copied file

Only a declared `adapted` is stored. The others are worked out on each run by `classify()`
in `src/setup/lock.mjs`, which holds the two thresholds, `MIN_REMAINING = 0.5` and
`MAX_CONFLICTS = 3`.

| State | Means | Recognized by | On update |
| --- | --- | --- | --- |
| untouched (`stock`) | as setup wrote it | its content matches `ref`; a difference in line endings alone does not count | replaced; keeps its line endings |
| `edited` | small changes | it differs, at least half of the base's lines are still in it, and the merge conflicts in at most three places | three-way merged; where both sides changed the same lines, conflict markers labelled `your version` and `uxagent <version>` |
| `adapted` | rewritten for the project | declared with `--adapted`; or under half of the base's lines remain; or the merge would conflict in more than three places; or, for that run, its base cannot be found or it is not text | never written; setup shows up to 40 lines of what changed upstream, with the `git diff --no-index` command for the rest |

### The base of a changed file

The merge base is the reference copy the lock records. `.uxagent/base/<blob id>` holds it
for every copied file that no longer matches it; setup checks each against its own hash
on every read, removes one no file needs, and the project commits the folder. A base is
taken from the installed package (when the file is not behind), from `.uxagent/base/`,
or from the blobs in the project's git repository, and is never reconstructed. A merge
records the new reference as the file's base, conflicts included.

### What an update needs

- **Clean files.** Setup checks only the files the run would change in place. A file about
  to be merged must be committed exactly as it is. When the run moves to another uxagent
  version, every tracked file it changes must be unmodified too, so `git diff` shows the
  upgrade alone. Otherwise setup stops with exit code 2 before changing anything and names
  the files. A first install and `--reset` are not checked; `--check` adds a note instead.
- **Git.** Outside a git repository nothing is merged: untouched files are replaced and
  changed ones are left alone, with what changed upstream.
- **Conflict markers** are unfinished work. While a file holds setup's markers, `setup` and
  `setup --check` report it and exit 1, and setup does not merge into it again. The
  launcher says so when a project's script does not parse.

### The decision about a modified file

A copied file the project changed is the project's to decide about, once per version of
uxagent's file. `reconcile()` in `src/setup/plan.mjs` is where it happens.

- `setup --check` prints "Modified vs source: N file(s)" with every changed file and its
  state, and exits 1 while one is undecided.
- `setup` prints the same list and asks one question for all the undecided files,
  answered with `--modified <merge|keep|overwrite>`; with no terminal it exits 3.
  - `merge`: the three-way merge of the table above, for every file that can be merged.
    A file that cannot be merged because of what it is (rewritten, too many conflicts,
    not text, or nothing changed upstream) is kept. One that cannot be merged for a
    reason that can change (no git, or its base not found) stays undecided, so the next
    run tries again.
  - `keep`: nothing is written, and what changed upstream is shown.
  - `overwrite`: the shipped version replaces the file. Like a merge, it needs the file
    committed as it is.
- The answer is recorded as `settled` on the file's lock entry: the id of the shipped
  version it was made against. A file is undecided when it has no `settled`, or when
  `settled` is not the version shipped now. A merge sets it too, so a merged file is not
  asked about again until uxagent's version changes.
- A file declared with `--adapted` is always settled. A file with conflict markers is an
  unfinished merge, not a new decision. A generated file a person changed (a stub, a
  Cursor rule, an entry file) is listed and left alone; it is never merged or asked about.

`setup --merged <file>` records that uxagent's current version of a file was brought
across by hand: its `ref` becomes the shipped one, saved as its base, and the change is
no longer shown. `setup --adapted <file>` marks a file as adapted and keeps its `ref`.
`setup --reset <file>` puts uxagent's version back and clears the mark.

### The update notice

Every command but `setup` prints one line on stderr when the lock's uxagent version is not
the installed one and a reference copy differs from the one the lock records
(`src/cli/notice.mjs`). It compares versions first, so an ordinary run hashes nothing, and
it never throws.

## The setup command

`npx uxagent setup` is the only installer, and it always runs from the package.
`plan()` in `src/setup/plan.mjs` compares what `desired()` wants with the project and the
lock, and `apply()` writes the difference. Every question is asked before anything is
written. `setup --check` is a plan that is reported and not applied.

### What a first run detects

| It finds | It does |
| --- | --- |
| `.uxagent/config.json` here or in a folder above | Updates that project. `--mode` is ignored with a note. |
| An old prototyping-kit workspace (`Agents/skills` and `Docs/Design system`) | Asks `--kit <migrate\|keep>`. `migrate` prints the steps to move the kit into a new prototype workspace by hand and exits 1 with nothing changed. `keep` treats the folder as an existing codebase and leaves the kit's files alone. |
| An existing codebase (a source folder, a manifest of another language, or a `package.json` with a dependency other than uxagent) | Installs in Production mode around it. `--mode prototype` is refused. The app's path is `src`, `app`, or `lib`, whichever exists. When `design-system/` is in use, asks `--design-system <folder>`. |
| A bare folder | Asks `--mode <prototype\|production>`. Prototype sets up a prototype workspace, refusing with a list of every collision when anything is where the workspace's own files go. |

Every bare run also adds rows to `.uxagent/setup-status.md` for checklist items it does not
have, and offers to add the packages the copied scripts need.

### Options

| Invocation | Does |
| --- | --- |
| `setup` | Detects the situation, then installs or updates |
| `setup --check` | Reports what a run would change, and every file modified here ("Modified vs source"). Changes nothing |
| `setup --status` | Shows setup progress against the checklist. Changes nothing |
| `setup --reset <file>...` | Puts copied or generated files, or folders of them, back as shipped |
| `setup --reset` | Puts every copied and generated file back; leaves the config, the status file, learned context, `ux/`, and `design-system/` alone; lists what it will overwrite and asks |
| `setup --adapted <file>...` | Marks copied files as adapted |
| `setup --merged <file>...` | Records that uxagent's current version was brought across by hand |
| `setup --mode <prototype\|production>` | Answers the mode question |
| `setup --packages <add\|skip>` | Answers the packages question. Asked on every run while a package is missing |
| `setup --design-system <folder>` | Answers where the design-system sources go. Refused in Prototype mode |
| `setup --kit <migrate\|keep>` | Answers the old-kit question |
| `setup --modified <merge\|keep\|overwrite>` | Answers what to do with the copied files that were modified here and are undecided |
| `setup --yes` | Confirms `--reset` |
| `setup --help` | Lists the options |

`UXAGENT_PACKAGE` names where to install uxagent itself from (a tarball, a folder, or a git
URL) when it is not the npm registry.

### Exit codes

| Code | `setup` | `setup --check` |
| --- | --- | --- |
| 0 | Done | Up to date. Modified files that were decided about, and packages not installed, do not count |
| 1 | Conflict markers remain, adding packages failed, the old kit was answered `migrate`, or Prototype mode was refused (code here, or a collision) | Something would change, a modified file is undecided, a file holds conflict markers, or uxagent is not set up |
| 2 | Nothing changed: a bad option or answer, a config the loader refuses, a path that is not a copied file, or files that must be committed first | |
| 3 | A question needs an answer and there is no terminal. Nothing changed | |

## Asking

A command never blocks an agent on a prompt. When a decision is needed and stdin is a
terminal, it asks. When it is not, it prints each question with the flag that answers it
and exits with code 3, having changed nothing; the skill asks the user and reruns with the
flags. A command asks everything before it changes anything, so with no terminal it lists
every open question at once.

The helper is `src/cli/ask.mjs`, exported as `uxagent/ask`. Every script that needs a
decision uses it: `setup`, `create-prototype`, `stack-setup`, and `design-add-components`.
Exit code 3 means only this.

## Skills and scripts

### Two rules

1. **Every script has a skill.** A command is the script of the skill it is named after:
   `scripts/<skill name>/`, run as `npx uxagent <skill name>` without the `uxagent-`
   prefix. There is no command without a skill, so an agent always has the instructions
   for what a command does, and a person always has a command for what a skill automates.
2. **Skills use scripts.** Anything deterministic (reading files, converting, checking,
   writing a known format) is in the script. The skill adds judgment and conversation:
   what to ask, what the output means, what to decide. A skill never re-implements what its
   script does; it runs the script and reads the result. A script can be adapted to the
   project's stack, and the skill says when and how.

### The skills

Skills are named by area: `uxagent-` for setting uxagent and the project up, `design-` for
the design system, `figma-` for work that goes through Figma, and `ux-` for UX work (none
ships yet). There are 13 skills; 10 have a command.

| Skill | Module | Command |
| --- | --- | --- |
| `uxagent-setup` | `core` | `setup` (runs from the package, not `scripts/`) |
| `uxagent-create-prototype` | `core` | `create-prototype [name]` |
| `uxagent-stack-setup` | `core` | `stack-setup` |
| `uxagent-editor-setup` | `core` | `editor-setup` |
| `design-tokens` | `tokens` | `design-tokens`, `design-tokens review`, `design-tokens rename-namespace` |
| `design-validator` | `validator` | `design-validator` |
| `design-add-components` | `validator` | `design-add-components` |
| `design-catalog` | `catalog` | `design-catalog` |
| `design-export` | `export` | `design-export [targets]`, `design-export port-report <file>` |
| `figma-connect` | `figma` | `figma-connect [component]` |
| `figma-import` | `figma` | none |
| `figma-styles` | `figma` | none |
| `uxagent-pr` | `workflow` | none |

Three skills have no script, and why:

- `figma-import` builds a code component from a Figma component or frame. Reading the
  design needs the Figma MCP server, and building the component is judgment throughout. It
  uses `design-catalog`, the validator, and `figma-connect`.
- `figma-styles` records Figma's saved styles in `design-system/tokens/styles.json`.
  Reading the styles needs the Figma MCP server, and Figma is what knows which variables
  belong together, so guessing from token names would defeat the point. Its output is
  checked by scripts: the token build writes the style classes, and the validator's
  `style-partial` rule checks their use.
- `uxagent-pr` commits, pushes, and opens a pull request with plain `git` and `gh`, which
  are already the script.

### Modules

`core` is always on. The others are on unless the mode or `modules` in the config turns
them off. A module that is off installs none of its skills, scripts, stubs, routing rows,
or Cursor rules, and its checklist items are `n/a`. The docs are copied whatever the
modules, because they link to each other.

| Module | Carries | Production default |
| --- | --- | --- |
| `core` | `uxagent-setup`, `uxagent-create-prototype`, `uxagent-stack-setup`, `uxagent-editor-setup`, design-system conventions, guiding users, troubleshooting | always on |
| `tokens` | `design-tokens`, its token use review, the alpha guard | on |
| `validator` | `design-validator`, `design-add-components`, the backlog, the component checks | on |
| `figma` | `figma-connect`, `figma-import`, `figma-styles`, the Figma MCP setup | on |
| `catalog` | `design-catalog`, Storybook | on |
| `export` | `design-export` | on |
| `workflow` | `uxagent-pr`, the git workflow, the pull request template, GitHub settings | off |
| `lint` | the lint setup items (nothing is written for it) | off |
| `ci` | the CI workflow skeleton | off |

Every module is on in Prototype mode.

### The manifest

`agents/manifest.json` lists every skill, routing row, and Cursor rule, with its module.
Setup renders the `AGENTS.md` block, the stubs, and the rules from it, and the launcher
finds its commands in it. A skill entry has:

| Field | Means |
| --- | --- |
| `name` | The skill's folder under `agents/skills/`, and its script's folder under `scripts/` |
| `module` | The module that carries it |
| `command` | The command that runs its script, or `null` when it has no script |
| `summary` | The command's line in `npx uxagent --help` |
| `requires` | The packages its script imports, each pinned to the version in this package's `devDependencies`. The project owns them |

A route has `when`, `read` (a path under `agents/`, or `project:<path>` for a project file
written with the default layout), and optionally `note` and `skill`; a route with `skill`
is dropped when that skill is off or shadowed.

### The script contract

A script lives in `scripts/<skill name>/` with an `index.mjs` that exports
`async function cli(argv)` and returns an exit code. It may import:

- `node:` built-ins;
- files in its own folder;
- `uxagent/config` (the loader), `uxagent/ask` (the asking helper), and
  `uxagent/registry` (the component registry reader), and `uxagent/package.json` to find
  the installed package; nothing else from the package;
- packages listed under its skill's `requires`, which the project owns.

It must run unchanged from `scripts/<name>/` in the package and from
`.uxagent/scripts/<name>/` in a project. The package refers to itself by name, which Node
resolves in both places. A script that needs the installer runs it as a command, through
the bin of the package it imports `uxagent/config` from, and never imports it:
`create-prototype` runs `uxagent setup --mode prototype`, and `stack-setup` runs
`uxagent setup` after it records a prototype.

The launcher (`src/cli/index.mjs`) runs the project's copy when
`.uxagent/scripts/<skill name>/index.mjs` exists, and the package's copy otherwise, with a
note that the project has none. Before it loads a script it checks `requires` (and, for a
project's copy, that `uxagent` itself is installed) and exits 2 with the missing packages
and the command that adds them. A config error from any script exits 2 with the loader's
message.

Reference scripts are written for one stack: a Node project styled with CSS, CSS modules,
or Svelte, Vue, or Astro style blocks (the validator also reads inline styles in JSX). A
project on another stack adapts its copy and marks it with `setup --adapted`.

## The parts

### The token pipeline

`scripts/design-tokens/`, contract in `agents/skills/design-tokens/SKILL.md`. The build
unpacks each Figma export zip in `design-system/tokens/` into `unpacked/<collection>/`
(committed, so a token change is a readable diff), writes every variable as
`--<namespace>-<name>` in `tokens.css`, and writes `manifest.json`, which the validator
reads for Figma scopes. The namespace is `tokens.namespace` (default `ds`); a prefix an
export declares never overrides it. Each collection's default mode goes under `:root`, and
other modes under `[data-<namespace>-<collection>="<mode>"]` or where the settings put
them. The alpha guard (`guard.mjs`) fails the build when a translucent colour lost its
alpha. `design-tokens rename-namespace` rewrites a prefix through the apps' code and the
design-system and UX folders (guidelines, backlog, review findings), skipping the token
folder and the export folder, which are rebuilt.

`design-tokens review` (`review.mjs`) lists the token uses for the agent's review to
judge, and judges nothing. Its default scope is the uncommitted changes, or the last
commit when there are none; `--since <ref>`, `--full`, `--unchecked`, and file or folder
names pick another. `--mark` records the files a run covered in
`.uxagent/token-review-log.json`: one line per file with the git blob id of the content
that was checked, the day, and a fingerprint of what each token it used meant (its
export entry and its usage-map group). A file is owed a check when it has no entry, its
content changed, or a fingerprint no longer matches; `--status` shows that. For a file
the log knows, a run lists what changed since its last check, so recording the run stays
true. A file listed only in part and never checked in full is not recorded. The script
never writes the log except with `--mark`.

### Compound styles

A Figma text, effect, colour, or grid style is a compound style: several properties that
belong together. `/figma-styles` records them in `design-system/tokens/styles.json`
(`config.paths.styles`), each property naming its token after the prefix. The token build
appends one class per style to `tokens.css`, `.<namespace>-<style>` (`styles.mjs`), and
the validator's `style-partial` rule flags a rule block that sets part of a style from its
tokens and not the rest. The contract is "Compound styles" in
`agents/reference/design-in-code.md`.

### The validator

`scripts/design-validator/`, contract in `agents/reference/design-in-code.md`. The style
rules run on Stylelint (`plugin.mjs`, configured by `stylelint-config.mjs`); the component
checks read imports (`components.mjs`). Both write `design-system/deviations-backlog.md`
(`backlog.mjs`), which carries each entry's `Rationale:` line forward from run to run,
matched by file, rule id, and detail. Scoping
errors (`unscoped-style`, `global-component-leak`) fail the run; deviations fail it only
with `--strict`. Exit codes: 0, 1 a scoping error (or any deviation with `--strict`), 2
could not run. `editor-config.mjs` is the Stylelint config editors load.

Stylelint reads stylesheets and the style blocks of `.svelte`, `.vue`, and `.astro` files.
An inline style in JSX is a JavaScript object, which Stylelint does not read, so
`inline-styles.mjs` handles those. It finds every `style={{ … }}` in the apps' `.jsx` and
`.tsx` files with a scanner (no parser package), writes the entries whose key and value
are literals as CSS, one rule per style object, and lints that CSS with the same plugin
under the JSX file's name. The scoping rules are left out (`INLINE_RULES` in
`settings.mjs`), and each finding gets the line of its entry. Entries it cannot read
(computed values, spreads) are never evaluated: they are counted, and the summary says
how many. The contract is "Inline styles in JSX" in `agents/reference/design-in-code.md`.

### Component checks

Part of the validator, in `scripts/design-validator/components.mjs`. A component rendered
from a package that is not on `validate.components.allow` is a `third-party-component`
deviation. A local component with no row in the registry
(`design-system/guidelines/components.md`) is listed after the summary and never fails the
run. `design-validator --components-json` prints the component checks alone, which
`design-add-components` reads to propose registry rows and allowlist entries. The
contract is "Component checks" in `agents/reference/design-in-code.md`.

Every script that reads the registry (the validator, `design-catalog`, `figma-connect`,
`design-add-components`) reads it through `uxagent/registry`, so they agree on what a row
is. An inventory table has a Component column and a Code column; every such table in the
file is read, and `design-add-components` adds rows to the first. Tables inside code
fences and HTML comments are not read. `design-add-components` keeps the code that writes
rows, and edits the file line by line.

### The export

`scripts/design-export/`, contract in `agents/skills/design-export/SKILL.md`. One command,
six targets: `design-md` (a portable `design-system/export/DESIGN.md`; `--lint` checks it on
request with Google's linter, `@google/design.md` pinned in `design-md/design-md.mjs`) and five platform packages
in `design-system/export/platforms/` (`lovable`, `replit`, `bolt`, `v0`, `figma-make`). No
target means all six. An export is the end of the pipeline: every run replaces what is in
the export folder, an edit to an exported file is not kept, each exported file says when
it was exported (`stamp.mjs`; `SOURCE_DATE_EPOCH` fixes the time), and git ignores the
folder apart from its README. Packages hold a component
library only when ports exist in `design-system/platform-components/`; writing those is the skill's job. Exit codes: 0, 1 a
package failed or the lint found errors, 2 could not do what was asked or nothing to
export yet.

## Prototype mode

`setup --mode prototype` is the one implementation of a prototype workspace
(`src/setup/prototype.mjs` and the Prototype branch of `desired()`), seeded from
`templates/prototype/`, which mirrors the workspace root. The prototypes folder is
`config.paths.prototypes`, `PROTOTYPES_DIR` in `src/config/defaults.mjs`; no other code
names it.

- `npx uxagent create-prototype <name>` (`scripts/uxagent-create-prototype/`) checks the
  name, asks about packages, makes the folder, and runs `uxagent setup --mode prototype`
  in it. With no name it does the same in the current folder. It refuses to make a
  workspace inside a uxagent project.
- `npx uxagent stack-setup` (`scripts/uxagent-stack-setup/`) adds a prototype: it
  scaffolds `Code/<name>/` with `create-vite` (pinned in `stacks.mjs`) for `react` (the
  default), `vue`, or `plain`, replaces the demo page with a blank starter that passes the
  validator, installs it, records the app with its `stack` and `dev`, `build`, and
  `check`, adds its global stylesheet and build output to `validate`, and runs setup. The
  token `@import` is written commented out until `tokens.css` exists. In Production mode
  it exits 2. `stack-setup --remove <name>` undoes it: after a yes (`--yes`), it deletes
  `Code/<name>/`, removes the app and its `validate` lines, and runs setup. It deletes only
  a folder directly under the prototypes folder.
- `UXAGENT_PACKAGE` names where to install uxagent from (a tarball, a folder, or a git
  URL). `create-prototype` runs before uxagent is installed anywhere, so it is how an
  unpublished version is tried.

## Changing the validator

The validator and its contract, `agents/reference/design-in-code.md`, change together. A
change to a contract rule changes `scripts/design-validator/` and `test/design-validator/`
in the same commit, with a fixture that fails without it. Rule ids (`ds/<id>`) are matched
against backlogs in projects, so never rename one; a new rule gets a new id. The same
holds for setup checklist item ids and stub ids. `npm run test:docs` fails when the
contract and `scripts/design-validator/settings.mjs` list different rules, or disagree on
which are scoping errors.

## Writing the docs

The docs in `agents/` and `templates/` are read in two places, this repo and a project's
`.uxagent/` folder, and they describe a project whose layout is configurable.

1. **Write default paths literally.** `design-system/guidelines/color.md`, `ux/users/`.
   The uxagent block in `AGENTS.md` tells agents to substitute the configured folder when
   `paths.designSystem` or `paths.ux` is not the default.
2. **Links between packaged files are relative Markdown links**, and stay inside what is
   copied together: among `agents/skills/`, `context/`, `reference/`, and `prompts/`, or
   inside `scripts/`. In a project `scripts/` sits beside the other four, and in the
   package above them, so a link across cannot work in both.
3. **A packaged file names a project file as inline code, not a link:**
   `` `ux/content/guidelines.md` ``.
4. **A seeded file never contains a package path.** It names a skill (`/uxagent-setup`,
   "the `design-tokens` skill") or a document by title. Links between seeded files in the
   same tree (`design-system/` to `design-system/`) stay relative; across trees, use
   inline code.
5. **No project facts in the package.** Say where in the project a fact goes.
6. **Name an app's commands by role**, and uxagent's own commands in full
   (`npx uxagent design-validator`). In prose the first is "the validator". There is no
   `validate` or `tokens` role.
7. **Don't assume uxagent set the repo up.** In Production mode the stack, linters, CI,
   and git conventions were there first. Text that belongs only to a repo uxagent set up
   is part of the `workflow`, `lint`, or `ci` module; a `core` document says "if the
   project uses uxagent's git workflow" or similar.
8. **`Code/` is Prototype mode's.** Only the files that are about a prototype workspace
   (its template and the two prototype skills and scripts) name it freely. Anywhere else,
   the passage that names it says it is about Prototype mode.
9. **Don't write the old template's layout.** The old prototyping-kit had `Docs/`,
   `Agents/`, `Export/`, and its own scripts; none exists in a project. Its material lives
   at `design-system/`, `ux/`, and `.uxagent/`, its commands are `npx uxagent` commands,
   and the kit itself is named only as the "old prototyping-kit" that setup detects.
10. **Keep it short and plain.** The readers are agents and designers. Don't restate a
    rule another file owns; link to it. No history.
11. **Adding, renaming, or removing a file under `agents/`** means updating
    `agents/manifest.json`, and `agents/README.md` for a skill, in the same change. A new
    placeholder in a seeded file gets a stub row in
    `agents/skills/uxagent-setup/checklist.md`.

### What the doc checks enforce

`npm run test:docs` runs three scripts in `test/docs/`.

`links.mjs`: every relative link and `#anchor` in every tracked Markdown and Cursor rule
file resolves (anchors as GitHub makes them; code is skipped), and a link from a copied
file stays inside the folders copied with it (rule 2).

`docs-agree.mjs`:

- The manifest lists exactly the skills in `agents/skills/`; each `SKILL.md` has a
  frontmatter `name` equal to its folder and a `description`.
- Every manifest entry names a known module; every route reads a file that exists (a
  `project:` path is looked up in `templates/`); every skill has a routing row that reads
  its `SKILL.md` and is named in `agents/README.md`; every Cursor rule has a template.
- Every skill has a `command`. A command is the skill's name without `uxagent-`, has a
  script at `scripts/<skill name>/index.mjs` (except `setup`) and a `summary`, and is
  listed by the launcher. A `null` command has no script and no `requires`. Every folder
  in `scripts/` belongs to a skill with a command, and no command is named twice.
- `agents/` has no folder but the four that are copied, and no `context/learned/`.
- Every `{{doc:…}}` in a template names a file under `agents/`.
- The validator contract and `scripts/design-validator/settings.mjs` list the same rules
  and agree on which are scoping errors.
- The setup checklist's item ids are unique, its modules known, its `Needs` name items,
  and each stub belongs to an item.
- Every step in the seeded CI workflow is a role or a uxagent command.
- No tracked file under `agents/`, `templates/`, `scripts/`, or `schema/` names the old
  template's folders or scripts, a removed command (`uxagent init`, `sync`, `doctor`,
  `eject`, `restore`, `setup --sync`), or `.uxagent/overrides`, or names `Code/` outside
  rule 8.

`configuration.mjs`: every property in `schema/config.schema.json` is named in
[`configuration.md`](configuration.md), every top-level option has a table row there, and
every option row names a property the schema has.

## Checks

```bash
npm test
```

```bash
npm run test:docs
```

`npm test` runs every suite in `test/`: the launcher, the loader, setup (install, update,
upgrade, prototype, status, packages, asking), and each script. CI
(`.github/workflows/ci.yml`) runs both, then packs the package, installs it in a bare repo,
and sets it up in both modes.

## Trying the package in a real project

Pack this tree, then install the tarball in a scratch folder outside the repo.

```bash
npm pack --pack-destination /tmp/uxagent-try
```

Production mode, in a copy of a real codebase or a small one made for the purpose:

```bash
cd /path/to/scratch/codebase
git init && git add -A && git commit -m "Before uxagent"
npm install -D /tmp/uxagent-try/uxagent-<version>.tgz
npx uxagent setup --mode production --packages add
git add -A && git commit -m "Set up uxagent"
npx uxagent design-validator
npx uxagent setup --check
npx uxagent setup --status
```

Prototype mode, from an empty folder:

```bash
export UXAGENT_PACKAGE=/tmp/uxagent-try/uxagent-<version>.tgz
npm exec --yes --package="$UXAGENT_PACKAGE" -- uxagent create-prototype my-idea --packages add
cd my-idea
npx uxagent stack-setup --name shop --stack react
npx uxagent design-validator --strict
npx uxagent setup --check
```

To try an update, change the version in `package.json` and a skill or script file, pack
again, install the new tarball over the project, and run `npx uxagent setup`. Its report
and `git diff` should name the same files.

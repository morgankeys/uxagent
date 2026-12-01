# uxagent rebuild: implementation plan

This plan turns the decisions in the README review into work packages that agents can
pick up one at a time. It is the single source of truth for the rebuild. If something
here disagrees with `docs/architecture.md`, `AGENTS.md`, or a skill file, this plan wins
until the package that rewrites that file has landed.

**If you are an agent assigned a work package:** read sections 1 to 4 in full, then your
package in section 5. Do not start from the code and work backwards; the code describes
the old model.

Contents:

1. Ground rules
2. What we are building
3. Target design
4. Conventions for the build
5. Work packages
6. Status
7. Decisions made during the build
8. Deferred work

---

## 1. Ground rules

1. **Do not edit `README.md`.** The owner maintains it by hand and will revise it after
   the build. Do not "fix" it to match the code, and do not add checks that depend on
   its content. If your change makes the README wrong, list that in your hand-back.
2. **Stay inside your package's scope.** Each package lists what it owns. If you find a
   problem outside it, write it in your hand-back instead of fixing it. Other agents are
   editing the rest of the repo at the same time.
3. **Work in the worktree you were started in, commit there, and do not push.** A new
   worktree can start from an older commit, so first bring it up to date with
   `git merge --ff-only claude/magical-euler-objw0k`, and check that the status table in
   section 6 shows the packages you depend on as merged. The coordinator merges your
   branch. Make small commits with imperative subjects under 72
   characters. End every commit message with these two lines, exactly:

   ```
   Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
   Claude-Session: https://claude.ai/code/session_01DyhNfUdPYFHhov7cbcQbMF
   ```

4. **Both checks pass before you hand back.** Run `npm ci` first (a fresh worktree has no
   `node_modules`), then:

   ```bash
   npm test
   ```

   ```bash
   npm run test:docs
   ```

   Never skip, delete, or weaken a test to get green. A test for behaviour your package
   removes is deleted in the same commit as the behaviour, and you say so in the
   hand-back. Behaviour you add gets tests.
5. **No new runtime dependencies** without saying why in the hand-back. Node 22.22 or
   later, ES modules, no build step.
6. **Never write outside a project's root, and never overwrite a file the tool did not
   write.** This rule survives the rebuild unchanged. Projects trust the tool with their
   repo.
7. **Write plainly.** Skills and docs are read by designers and agents. Short sentences,
   no history ("this used to be"), no restating a rule another file owns.
8. **When the plan is silent, decide, and record it.** Add a line to section 7 with what
   you chose and why. Do not stop to ask unless the choice would change another
   package's interface.
9. **When the plan is wrong, say so.** If you find the plan can't work as written, stop
   that part, finish what is unaffected, and explain in the hand-back.

### Hand-back format

End your work with a report in this shape:

- **Done:** what now works, in a few lines.
- **Commits:** branch name and the list of commit subjects.
- **Checks:** the last lines of `npm test` and `npm run test:docs`.
- **Decisions:** anything you settled that the plan left open (also added to section 7).
- **Not done or changed from the plan:** with the reason.
- **For other packages:** interfaces you created that others must use, and problems you
  saw outside your scope.
- **README impact:** statements in `README.md` your change made true or false.

---

## 2. What we are building

uxagent is an npm package that installs design-system guardrails and agent skills into a
repo. Today it keeps its skills and code inside `node_modules/uxagent/` and writes stubs
that point there. The rebuild changes the model:

- **Everything a project uses is copied into the project**, under `.uxagent/`. The copies
  are the ones that run. The package keeps a reference copy of every file, used to
  install, reset, and upgrade.
- **One command and one skill do all installing, upgrading, checking, and resetting:**
  `npx uxagent setup` and `/uxagent-setup`.
- **Two modes:** Prototype and Production.
- **Every script has a skill, and skills use scripts wherever a script can do the job.**
  The package must be useful to someone running commands by hand, and scripts are what
  keep agents predictable.
- **Skills are named by area:** `uxagent-`, `design-`, `figma-`, `ux-`.

Background, if you want the reasoning: the review doc records every decision, but you do
not need it to do the work. Everything decided is restated below.

---

## 3. Target design

### 3.1 Folders in an installed project

```
.uxagent/                   everything uxagent runs and everything that changes as it runs
  config.json               the one config file
  lock.json                 what setup wrote here, and from which reference copy
  base/<id>                 the reference copy each changed file started from (see 3.5)
  setup-status.md           setup progress
  skills/<name>/            every skill (copied from the package)
  context/                  agent context (copied from the package)
  context/learned/          conventions agents learn in this project (project-owned)
  reference/  prompts/      supporting docs (copied from the package)
  scripts/<name>/           every feature script (copied from the package)
design-system/              tokens, styling, brand, components, how the UI is built
  README.md                 what the system is, and how this codebase implements it
  tokens/                   token exports from Figma, unpacked sources, compound styles
  guidelines/               one file per topic; components.md is the component registry
  assets/  supplemental/
  token-usage.json          the token usage map
  deviations-backlog.md     written by the validator (tokens and components)
  platform-components/      component ports for the platform export
  export/                   DESIGN.md and platforms/
ux/                         users, flows, patterns, content
  users/                    example users and organizations
  flows/  patterns/         placeholders until those formats exist
  content/                  content guidelines
  assets/
AGENTS.md                   gets a marked uxagent block; the rest is the project's
.claude/skills/ .cursor/skills/ .agents/skills/ .cursor/rules/   stubs that point into .uxagent/
node_modules/uxagent/       the setup command, the launcher, and reference copies
```

`paths.designSystem` and `paths.ux` in the config can move the two content folders.
`.uxagent/` does not move.

In Prototype mode the project is a workspace that starts with no code. It also has
`Code/`, which holds one folder per prototype (and only a short README until the first is
created), a root `ARCHITECTURE.md`, and a root `README.md` for the workspace's owner when
the folder had none. Setup seeds all three from `templates/prototype/`. `design-system/`
and `ux/` stay at the root in this mode.

### 3.2 The package

```
bin/uxagent.mjs             entry
src/cli/                    the launcher: finds the command, runs the right copy; the asking helper
src/config/                 defaults and the loader; the only reader of .uxagent/config.json
src/setup/                  the setup command: detect, install, upgrade, check, reset, status
agents/                     copied to .uxagent/ (skills/, context/, reference/, prompts/)
  manifest.json             every skill, route, and rule, with its module and command
scripts/<name>/             feature scripts, copied to .uxagent/scripts/<name>/
templates/                  starter files seeded into a project once
schema/config.schema.json
test/                       node --test; one folder per area
docs/                       for people working on the package
```

The directory structure under `agents/` and `scripts/` is mirrored exactly in
`.uxagent/`, so a relative link between two packaged files resolves in both places. A
link must stay among `agents/skills/`, `context/`, `reference/`, and `prompts/`, or inside
`scripts/`: `scripts/` sits beside those four in a project, and above them in the
package, so a link from one side to the other cannot work in both.
`agents/README.md` and `agents/manifest.json` are not copied.

### 3.3 Skills and commands

A script takes its skill's name. The command is `npx uxagent <skill name>`, without the
prefix when the prefix is `uxagent-`.

| Group | Skill | Command | Comes from |
| --- | --- | --- | --- |
| Setup | `uxagent-setup` | `uxagent setup` | `ux-setup` skill; `init`, `sync`, `doctor`, `setup`, `eject`, `restore` commands |
| Setup | `uxagent-create-prototype` | `uxagent create-prototype` | new |
| Setup | `uxagent-stack-setup` | `uxagent stack-setup` | new |
| Setup | `uxagent-editor-setup` | `uxagent editor-setup` | `editor-setup` skill; script is new |
| Workflow | `uxagent-pr` | none (plain `git` and `gh`) | `pr` skill |
| Design system | `design-tokens` | `uxagent design-tokens` | `design-tokens` and `token-usage-review` skills; script is new |
| Design system | `design-validator` | `uxagent design-validator` | `design-validator` skill; `validate` command; gains component checks |
| Design system | `design-add-components` | `uxagent design-add-components` | new |
| Design system | `design-catalog` | `uxagent design-catalog` | `component-catalog` skill, Storybook only |
| Design system | `design-export` | `uxagent design-export [targets]` | `design-system-export` and `export-design-md` skills; `export` command |
| Figma | `figma-connect` | `uxagent figma-connect [component]` | a step inside `component-catalog` |
| Figma | `figma-import` | none yet (needs the Figma MCP) | new |
| Figma | `figma-styles` | none yet (needs the Figma MCP) | new |

Thirteen skills. There is no example skill, no import-from-another-project skill, and no
separate install, upgrade, or doctor skill. `ux-review` and `uxagent-review-branch` are
deferred (section 8).

### 3.4 Config: `.uxagent/config.json`, version 2

```json
{
  "$schema": "../node_modules/uxagent/schema/config.schema.json",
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

This is what a new config holds. A `null` is a question setup still has to answer; a key
that equals its default is left out. The loader refuses a key it does not know, an older
`version` (one error; nothing converts it), and a file with no `version`.

- `mode` is `"prototype"` or `"production"`. It replaces `preset`. Left out, it is
  `production`.
- `paths` has `designSystem` and `ux` only.
- `apps` replaces `paths.source` and the top-level `commands`. Production mode has one
  app. Prototype mode has one per folder under `Code/`, and none until a stack is set up
  (`"apps": []`). Left out, there is one app, `app`, in `src`. An app's `name` is what
  `--app` takes; its `path` is its folder (`"."` is the project root).
  `loadConfig()` always returns `config.apps` as a normalized array; nothing else reads
  the raw key. A script that works on one app takes `--app <name>` and needs it only
  when there is more than one. The loaded config has the helpers for this:
  `config.app(name)` (the one named, or the only one, or an error that lists the names),
  `config.selectApps(name)` (the one named, or all), `config.sourceFolders(name)`, and
  `config.sourceGlobs(pattern, name)`.
- `stack` is where the project's framework, language, and styling approach are recorded.
  Skills that need "the stack recorded at setup" read it here.
- The `tokens` and `validate` command roles are gone. They are uxagent commands now:
  `npx uxagent design-tokens` and `npx uxagent design-validator`. The remaining roles
  are per app.
- `commands` values keep their meaning: `null` is not wired yet, `"n/a"` is never.
- `figma: false` still means the project does not use Figma.
- `tokens.namespace` is the prefix every design token variable gets. It defaults to
  `ds` (`--ds-color-primary`) and is the only place the prefix is set: the token script
  and the validator both read it from here. The `namespace` key in
  `design-system/token-usage.json` is gone. A new config has it as `null`, which means
  "not chosen yet": `ds` is in effect, and the `tokens-namespace` setup item is open
  until a prefix is written down. A prefix that an export declares for itself never
  overrides it. Changing it later is done with the token script's rename command, which
  rewrites the variable names in the project's source.
- `tokens.css` is the generated stylesheet (default: `tokens.css` in the tokens folder).
  The validator never checks it. Every other key under `tokens` is one of the token
  script's own settings (`webNames`, `webNamePrefix`, `collections`). The loader does
  not check those; it hands them over as `config.tokens.settings`, with the namespace in
  effect, next to `config.tokens.namespace` and `config.tokens.css`.
- `validate.manifest` is the token manifest the token script writes and the validator
  reads (default: `manifest.json` in the tokens folder). `validate.tokenFiles` lists
  generated token CSS other than `tokens.css`. `validate.namespace` is gone.

Modules, each on or off:

| Module | Carries | Prototype default | Production default |
| --- | --- | --- | --- |
| `core` | setup, conventions, guiding users, troubleshooting, editor setup (the skill and its setup item) | always on | always on |
| `tokens` | the token pipeline | on | on |
| `validator` | the validator, the backlog, component checks | on | on |
| `figma` | Figma MCP, capture button, the three `figma-` skills | on | on |
| `catalog` | Storybook | on | on |
| `export` | DESIGN.md and platform packages | on | on |
| `workflow` | git workflow, `uxagent-pr`, the PR template, GitHub settings, the `.gitignore` item | on | off |
| `lint` | lint setup items (nothing is written for it) | on | off |
| `ci` | the CI skeleton and its setup item | on | off |

The `repo` module is split into `workflow`, `lint`, and `ci`. The `dev-pages` module is
removed. In Production mode the setup skill offers the three that are off; nothing
changes without a yes.

### 3.5 The lock file: `.uxagent/lock.json`

Records the uxagent version that last ran setup and, for every file setup copied, the
hash of the reference copy it was written from (its git blob id, so the copy can be found
again in the project's own history). A file is in one of three states. Only a declared
`adapted` is written in the lock; the other two are worked out on each run:

| State | Means | On upgrade | Recognized by |
| --- | --- | --- | --- |
| `stock` | untouched | replaced | its hash matches the recorded reference hash (a difference in line endings alone does not count) |
| `edited` | small changes | three-way merged; ordinary conflict markers where both sides changed | hash differs, at least half of the reference's lines are still in the file, and the merge conflicts in at most three places |
| `adapted` | rewritten for another stack | never written; setup shows what changed upstream and the skill brings it across | declared by the skill or `--adapted <file>`; or under half of the reference's lines remain; or the merge would conflict in more than three places; or, for that run, its base cannot be found or it is not text |

The merge base of a changed file is the reference copy the lock records for it. Setup
keeps it in `.uxagent/base/<id>`, one file per changed copy, named by the blob id and
checked against it on every read. It is committed with the project. An untouched file is
its own base and has none saved. A base is taken, in order, from the installed package
(when the file is not behind), from `.uxagent/base/`, and from the blobs in the project's
git repository. It is never reconstructed. A merge records the new reference as the
file's base, conflicts included: the markers are the unfinished part. A file setup did not
write keeps its old base until `setup --merged <file>` says the change was brought across.

It also records the files setup generates (stubs, Cursor rules, entry files) with the
hash of the text it wrote, and lists seeded files (written once, then the project's) and
the marked blocks setup maintains inside files the project owns.

There is no eject and no restore. Editing a copied file is how a project takes it over.

### 3.6 The setup command

`npx uxagent setup` is the only installer. It always runs from the package, never from a
project copy.

| Invocation | Does |
| --- | --- |
| `setup` | Detects the situation, then installs or updates |
| `setup --check` | Reports what would change. Changes nothing. Exits non-zero if anything would, or while a copied file holds conflict markers. A file left alone is reported, and is not a change |
| `setup --reset <file>` | Restores one copied or generated file, or a folder of them, from its reference copy |
| `setup --reset` | Restores every skill, script, and stub. Leaves the config, setup status, learned context, `ux/`, and `design-system/` alone. Lists what it will overwrite and asks first |
| `setup --status` | Shows setup progress against the checklist |
| `setup --adapted <file>` | Marks a copied file, or a folder of them, as adapted |
| `setup --merged <file>` | Records that uxagent's current version of a copied file was brought into the project's by hand, so its change is no longer shown |
| `setup --mode <prototype\|production>` | Answers the mode question without a prompt |
| `setup --packages <add\|skip>` | Answers the packages question |
| `setup --design-system <folder>` | Answers where the design-system sources go, when `design-system/` is in use |
| `setup --kit <migrate\|keep>` | Answers the old-kit question |
| `setup --yes` | Confirms `--reset` |

What it detects on a first run:

| It finds | It does |
| --- | --- |
| A bare directory | Asks: Prototype or Production. Prototype sets up a prototype workspace here, which is what `create-prototype` does in a new folder |
| An existing codebase | Installs in Production mode around the code that is there. `--mode prototype` is refused: a prototype workspace starts with no code |
| An old prototyping-kit (`Agents/skills` and `Docs/Design system`) | Asks whether to migrate. Migrating is done by hand: setup prints what goes where and changes nothing. If not, treats it as an existing codebase and leaves the kit's files alone |
| `.uxagent/config.json` | Updates |

**Prototype mode.** `setup --mode prototype` is the one implementation of a prototype
workspace, and `npx uxagent create-prototype <name>` is a wrapper that makes the folder
and runs it. It needs a folder with no code and nothing where the workspace's own files
go: a content folder (`design-system/`, `ux/`, `Code/`, `.uxagent/`) that has anything in
it, or any file setup would write, is a collision. It lists every collision and writes
nothing. `.gitignore` (it gains a marked section) and an existing README (it is kept) are
not collisions. The config gets `mode: "prototype"` and `"apps": []`. Then setup leaves a
git repository with the setup as its first commit, or says exactly why it did not.
`npx uxagent stack-setup` adds a prototype: it scaffolds `Code/<name>/`, records the app
with its `stack` and `commands`, and runs setup.

**Asking.** A script never blocks an agent on a prompt. When a decision is needed and
stdin is a terminal, the script asks. When it is not a terminal, the script prints the
question and the flag that answers it, and exits with code 3. The skill reads that, asks
the user, and reruns with the flag. Use this one pattern everywhere a script needs a
decision. The helper is `uxagent/ask`. A command asks everything before it changes
anything, so with no terminal it lists every open question at once.

**Linting packages.** The project owns Stylelint and its parsers; uxagent does not
depend on them at runtime. Each script declares what it needs in the manifest. Setup
checks whether those packages are installed and, if not, asks before adding them as dev
dependencies (same asking pattern). A script whose packages are missing says which and
how to add them, and exits non-zero: the launcher checks before it loads the script.

**Upgrade.** Runs through git: it needs a clean working tree, and the user reviews the
result as a normal diff. See the states in 3.5. "Clean" is about the files the run would
change in place, not the whole tree: a file about to be merged must be committed exactly
as it is, and when the run moves to another uxagent version, every tracked file it changes
must be unmodified. Otherwise setup stops before changing anything and names the files.
In a folder that is not a git repository nothing is merged: untouched files are replaced
and changed ones are left alone, with what changed upstream. A run that leaves conflict
markers in a file exits 1.

**Update notice.** Every `npx uxagent` command but `setup` prints one line to stderr when
the lock's uxagent version is not the installed one and a reference copy differs from the
one the lock records. Versions are compared first, so an ordinary run hashes nothing.

### 3.7 The script contract

A feature script lives in `scripts/<skill name>/` with an `index.mjs` that exports
`async function cli(argv)` and returns an exit code. It may import:

- `node:` built-ins;
- files inside its own folder;
- `uxagent/config` (the loader), `uxagent/ask` (the asking helper), and `uxagent/registry`
  (the component registry reader), and nothing else from the package;
- packages it declares under `requires` in the manifest, which the project owns.

A script that needs the installer runs it as a command (`uxagent setup`), through the bin
of the package it imports `uxagent/config` from. It does not import it.

A script must run unchanged from `scripts/<name>/` in the package and from
`.uxagent/scripts/<name>/` in a project. The package refers to itself by name
(`uxagent/config`), which Node resolves in both places.

The launcher runs the project's copy when `.uxagent/scripts/<name>/index.mjs` exists, and
the package's copy otherwise, with a note that the project copy is missing. It finds its
commands in the manifest: a skill's `command`, `summary`, and `requires`.

Reference scripts are written for one stack: a Node project styled with CSS, CSS
modules, or Svelte, Vue, or Astro style blocks. They can be adapted; a skill says when
one needs adapting and does it.

Every command prints what it did and what to do next, in words a person can follow
without the skill.

### 3.8 Things that moved

| Old | New |
| --- | --- |
| `ux/config.json` | `.uxagent/config.json` |
| `ux/uxagent.lock.json` | `.uxagent/lock.json` |
| `ux/setup-status.md` | `.uxagent/setup-status.md` |
| `ux/context/` | `.uxagent/context/learned/`, with a folder per subject |
| `ux/overrides/`, `eject`, `restore` | gone |
| `ux/architecture.md` | its UI content goes to "In this codebase" in `design-system/README.md`; stack facts go to `apps[].stack` in the config; in Prototype mode setup also writes a root `ARCHITECTURE.md` that points to both |
| `ux/personas/` | `ux/users/` |
| `design-system/guidelines/content.md` | `ux/content/` |
| `design-system/figma/tokens/` | `design-system/tokens/` |
| `design-system/figma/assets/` | `design-system/assets/` |
| `design-system/exports/` | `design-system/export/` |
| `paths.source`, top-level `commands` | `apps[]` |
| `preset: existing` / `greenfield` | `mode: production` / `prototype` |
| the `repo` module | `workflow`, `lint`, `ci` |
| the `dev-pages` module and everything about dev-only pages | gone |
| `node_modules/uxagent/agents/...` in stubs and `AGENTS.md` | `.uxagent/...` |
| the `uxagent/stylelint` export | import `.uxagent/scripts/design-validator/editor-config.mjs` |
| `src/validate/` | `scripts/design-validator/` |
| `src/export/` | `scripts/design-export/` |
| `src/install/`, `src/setup/scan.mjs` | `src/setup/` |
| the `validate` and `tokens` command roles | `npx uxagent design-validator`, `npx uxagent design-tokens` |

Other facts settled in the review:

- Token exports are found in Figma's Dev Mode, not the variables panel. Fix the note in
  `agents/reference/tooling.md`.
- The deviations backlog records both token and component findings and stays in
  `design-system/`.
- `"Do not store real user data"` stays a note. No check.
- The package will be published to npm as `uxagent`.

---

## 4. Conventions for the build

- **Rule ids are stable.** Validator rule ids (`ds/<id>`) and setup checklist item ids
  are matched against files in projects. Never rename one. New ones get new ids.
- **No project paths in code.** Ask `loadConfig()`. If a path is missing from the
  resolved paths, add it there.
- **Adding, renaming, or removing a file under `agents/`** means updating
  `agents/manifest.json` and the checks in `test/docs/` in the same commit.
- **A new placeholder in a seeded file** gets a stub row in the setup checklist in the
  same commit.
- **The validator and its contract change together** (`agents/reference/design-in-code.md`).
- **Tests build their projects in temp folders** and live in `test/<area>/*.test.mjs`.
- **Docs that ship name default paths literally** (`design-system/tokens/`), link to
  other packaged files with relative links, and name project files as inline code.
- **Nothing is published yet and there are no installed projects to migrate.** Do not
  write migration code from the old layout, apart from the old-kit question in WP9.

---

## 5. Work packages

The spine is serial: each package starts from the merged result of the one before.
Side packages run beside the spine and own files the spine does not touch.

| ID | Package | Depends on | Track | Suggested model |
| --- | --- | --- | --- | --- |
| WP1 | Rename and restructure | none | spine | Opus |
| WP2 | Folders and templates | WP1 | spine | Opus |
| WP3 | Config v2 and `.uxagent/` state | WP2 | spine | Fable |
| WP4 | Copy model and the setup command | WP3 | spine | Fable |
| WP5 | Upgrade through git | WP4 | spine | Fable |
| WP6 | Token pipeline script | none (integrates after WP4) | side | Opus |
| WP6b | Token script against a real export | WP6 | side | Opus |
| WP6c | Connect the token script | WP3, WP6b | side | Sonnet |
| WP7 | Export consolidation | WP2 | side | Sonnet |
| WP8 | Component checks | WP1 | side | Opus |
| WP9 | Prototype mode | WP4 | after spine | Fable |
| WP10 | Figma skills and the catalog | WP4 | after spine | Opus |
| WP11 | Small scripts and new skills | WP4 | after spine | Sonnet |
| WP12 | Contributor docs and final checks | all | last | Opus |

### WP1. Rename and restructure

**Goal:** put every file under its final name and in its final place in the package,
with no change in behaviour. After this package, nothing later has to rename a skill, a
command, or a source folder.

**Owns:** `agents/**`, `src/cli/`, moving `src/validate/` and `src/export/`, the tests
that follow those moves, `templates/cursor/`, `agents/manifest.json`, `test/docs/`.

**Do:**

1. Rename skills and their folders, frontmatter names, manifest entries, routes, stubs,
   and every reference:
   - `ux-setup` → `uxagent-setup`
   - `editor-setup` → `uxagent-editor-setup`
   - `pr` → `uxagent-pr`
   - `component-catalog` → `design-catalog`
   - `design-system-export` and `export-design-md` → one skill, `design-export`. Merge
     the two skill files into one: it asks which targets, then runs the command.
     DESIGN.md is one target among six. Keep the DESIGN.md writing steps as they are for
     now; WP7 replaces them.
   - `token-usage-review` → folded into `design-tokens` as a "Review token use" part of
     that skill. Keep its content; `design-tokens` becomes the one skill for the
     pipeline and the review.
   - `design-tokens` and `design-validator` keep their names.
2. Move code into script folders that meet the contract in 3.7:
   - `src/validate/` → `scripts/design-validator/`, with `index.mjs` exporting `cli`.
   - `src/export/` → `scripts/design-export/`, with `index.mjs` exporting `cli`.
   Until WP3, they may still import the config loader by relative path. Leave a
   `TODO(WP3)` at each such import.
3. Rename the commands: `validate` → `design-validator`; `export <sub>` →
   `design-export <sub>` (subcommands unchanged for now). `init`, `sync`, `doctor`,
   `eject`, `restore`, and `setup` stay as they are until WP4.
4. Remove the dev-only pages feature completely: the `dev-pages` module, its context
   doc, its Cursor rule, its checklist item (`stack-dev-guard`) and stub rows, its
   route, and every mention.
5. Give each skill in the manifest a `command` field: the command name, or `null` for a
   skill with no script. Add a docs check that every non-null `command` is one the
   launcher knows, and that every command the launcher knows belongs to a skill.
   `init`, `sync`, `doctor`, `eject`, and `restore` are exempt until WP4; mark the
   exemption with `TODO(WP4)`.
6. Add `scripts` to `files` in `package.json`.
7. Update `agents/README.md`, the routing table, the Cursor rules, and
   `test/docs/` for the new names.

**Do not:** change what any command does, move project paths (WP2), touch the installer's
logic (WP3, WP4), or create the new skills that do not exist yet.

**Done when:** both checks pass; `grep` finds no old skill or command name outside
`README.md` and this plan; `node bin/uxagent.mjs design-validator --help` and
`design-export --list` behave as `validate` and `export platforms --list` did.

### WP2. Folders and templates

**Goal:** the content folders a project gets match 3.1, and every packaged doc names the
new paths.

**Owns:** `templates/ux/`, `templates/design-system/`, path resolution in
`src/config/load.mjs`, the setup checklist's stub table, path mentions across `agents/`.

**Do:**

1. `design-system/figma/tokens/` → `design-system/tokens/`;
   `design-system/figma/assets/` → `design-system/assets/`;
   `design-system/exports/` → `design-system/export/`. Remove the now-empty `figma/`
   template folder, folding anything useful from its README into
   `design-system/README.md`.
2. `ux/personas/` → `ux/users/`. Add `ux/flows/README.md` and `ux/patterns/README.md`
   as short placeholders that say the format is not defined yet. Move the content
   guideline to `ux/content/`, and update the guideline index and the export code that
   reads guidelines so content is still found.
3. Split `templates/ux/architecture.md`. Its sections on styling rules, validation, the
   component catalog, and token maintenance become an "In this codebase" part of
   `templates/design-system/README.md`. Its stack, quick-start, structure, and workflow
   sections become `templates/prototype/ARCHITECTURE.md`, which WP9 will seed in
   Prototype mode; for now nothing seeds it. Move every stub marker with its text, and
   update the checklist stub table and the scan so each marker is found in its new file.
   Item ids do not change.
4. Add `paths.ux`, defaulting to `ux`.
5. Correct the Figma export note: the export is found in Dev Mode. Add layout and
   accessibility to wherever the recommended guideline set is listed.
6. Update every path in `agents/`, `templates/`, the schema descriptions, and the tests.

**Do not:** move `ux/config.json`, the lock file, the status file, or `ux/context/`
(WP3). Do not change `paths.source` or `commands` (WP3). WP8 is working in
`scripts/design-validator/`, its tests, the `design-validator` skill, and
`agents/reference/design-in-code.md` at the same time: in those files change only the
path strings this package moves, and no code. Leave `scripts/design-export/` reading
its paths from the config; WP7 follows this package and handles anything else there.

**Done when:** both checks pass; a project set up from a temp folder has the 3.1 layout
for `design-system/` and `ux/`; no packaged doc names an old path.

### WP3. Config v2 and `.uxagent/` state

**Goal:** the config, lock file, and status file live in `.uxagent/`, and the config has
the version 2 shape in 3.4.

**Owns:** `src/config/`, `schema/config.schema.json`, every reader of the config, the
lock and status paths, config mentions across `agents/` and `templates/`.

**Do:**

1. Move the three files (3.8). The loader finds a project by walking up to
   `.uxagent/config.json`.
2. Implement version 2: `mode`, `apps`, `stack`, the module split with per-mode
   defaults, `paths.ux`, `tokens`, `validate.components.allow`. Remove `preset`,
   `paths.source`, top-level `commands`, the `tokens` and `validate` roles, and
   `agentFiles`.
3. `loadConfig()` returns `config.apps` normalized, plus helpers the scripts need (for
   example the list of source folders). Update the validator and export scripts to use
   them, and add `--app <name>` where a script works on one app.
4. Export the loader as `uxagent/config` from `package.json` and switch the scripts to
   import it by that name (clearing the `TODO(WP3)` marks).
5. Seed `.uxagent/context/learned/` with a README that explains the folder and its
   per-subject layout (`design-system/`, `ux/`, `codebase/`). Point the "a convention
   this project has learned" route at it.
6. Add the `tokens` key to the config and the schema: `namespace` (default `ds`), `css`
   (the generated stylesheet), and room for the token script's own settings, passed
   through untouched. Make `tokens.namespace` the one source of the prefix: the
   validator and the usage map read it from the config, the `namespace` key and its
   `<prefix>` placeholder leave `token-usage.json`, and the `tokens-namespace`
   checklist item and its stub are updated to match (the id stays). **Do not edit
   `scripts/design-tokens/`**: WP6b is changing it. WP6c connects it afterwards.
7. Rewrite the docs that explain commands by role: `tokens` and `validate` are now
   literal uxagent commands; the other roles are per app.
8. Write `validate.components.allow` into a new config (WP8 added it to the defaults and
   the schema only) and clear the `TODO(WP3)` in the validator's `componentSettings()`.
9. Update the schema, the setup checklist (config stubs now point into
   `apps[0].commands` and so on), the scan, and the tests.

**Do not:** change how files get into the project (WP4). `init` and `sync` keep working,
now writing to the new locations.

**Done when:** both checks pass; a temp project has `.uxagent/config.json` at version 2
and nothing uxagent-owned left in `ux/`; a config with two apps validates both, or one
with `--app`.

### WP4. Copy model and the setup command

**Goal:** the model in section 2. Skills, docs, and scripts are copied into `.uxagent/`,
the launcher runs the project's copies, and `npx uxagent setup` is the only installer.

**Owns:** `src/setup/` (new; absorbs `src/install/` and `src/setup/scan.mjs`),
`src/cli/`, `templates/agents-block.md`, the stub and Cursor-rule templates,
`.github/workflows/ci.yml`, the `uxagent-setup` skill and checklist, `test/setup/`.

**Do:**

1. Copy `agents/{skills,context,reference,prompts}` and `scripts/` into `.uxagent/`,
   mirroring the structure, recording each file in the lock with its reference hash.
   Honour modules and per-skill opt-out: a skill that is off is not copied.
2. Point the stubs, the `AGENTS.md` routing table, and the Cursor rules at `.uxagent/`.
   Write stubs for each agent in `agents`. Check what each of the four supported agents
   reads for skills today; if any reads a generic folder, write stubs there too, and
   record what you found in section 7.
3. The launcher (3.7): run the project copy when present, the package copy otherwise.
4. Build `setup` (3.6): detection, the mode question, install, `--check`, `--reset`,
   `--status`, `--adapted`, `--mode`, and the asking pattern with exit code 3. Remove
   `init`, `sync`, `doctor`, `eject`, `restore`, the overrides folder, and the ejected
   file kind. The checklist scan becomes `setup --status`.
5. On an update, for now: replace files whose state is `stock`, leave any other file
   alone, and report it. WP5 adds merging.
6. Linting packages (3.6): move Stylelint and the PostCSS packages from `dependencies`
   to `devDependencies`, declare them as `requires` of `design-validator` in the
   manifest, check and offer to install them in setup, and make the validator fail
   clearly when they are missing.
7. In a bare directory in Production mode, and in any Production project, the setup
   skill offers the `workflow`, `lint`, and `ci` modules.
8. Update the CI workflow's "installs and sets up a bare repo" job to the new command.
9. Rewrite the `uxagent-setup` skill around the new command: it runs the script first,
   then walks the user through whatever the script reported.

**Notes from WP3, which built what you start from:**

- `templates/uxagent/` seeds `.uxagent/` (today only `context/learned/`). A reset must
  never touch `context/learned/`.
- Template variables are `{{sourceFolders}}`, `{{sourceGlobs}}`, and the flag `hasApps`.
  Module flags are `workflow`, `lint`, and `ci`. The PR template seeds with `workflow`,
  the CI workflow with `ci`. A Cursor rule whose `globs:` renders empty is not written.
- `initialConfig()` and `initialApp()` are in `src/config/defaults.mjs` and are not
  exported through `uxagent/config`. WP9's stack setup will need to record an app from a
  script, so export what it needs.
- Messages that name `init` (the "no config found" error in the loader and the
  validator, and hints printed by `init`) must name `setup`.
- `tooling.md` and the `design-validator` skill still say nothing is copied into the
  project. That stops being true with this package.
- `src/setup/scan.mjs` reads `config.raw` for config stubs. It is the only reader of the
  raw file outside `src/config/`.
- WP6c is editing `scripts/design-tokens/index.mjs`, the `design-tokens` skill, and the
  token rows of the setup checklist while you work. Leave those rows' wording alone.

**Do not:** implement three-way merge (WP5), the Prototype skeleton or
`create-prototype` (WP9). For now the Prototype answer to the mode question may print
that Prototype mode arrives with WP9 and exit.

**Done when:** both checks pass; in a temp folder, `npm pack`, install the tarball, and
`npx uxagent setup --mode production` produces the 3.1 layout; `npx uxagent
design-validator` runs the copy in `.uxagent/scripts/`; editing a copied skill and
rerunning setup leaves it alone and reports it; `--reset` restores it; `--check` exits
non-zero when anything would change.

### WP5. Upgrade through git

**Goal:** upgrading is safe for files people changed.

**Owns:** the update path in `src/setup/`, the update notice in `src/cli/`,
`test/setup/upgrade.test.mjs`.

**Do:**

1. Require a clean working tree for an update (not for a first install). Say why when
   it is not clean.
2. Classify each copied file as `stock`, `edited`, or `adapted` (3.5). Record a declared
   `adapted` in the lock; compute the rest each run.
3. `edited` files get a three-way merge with `git merge-file`. The merge base is the
   reference copy the file was written from. Find it by its recorded hash: first as a
   git blob in the project's repo, then by any other means you can make reliable. If no
   base can be found, treat the file as `adapted` for that run. Try the merge in memory
   first: when it conflicts in many places, write nothing and take the adapted path.
4. `adapted` files are never written. Setup prints what changed upstream between the
   recorded reference and the new one, so the skill can bring the change across.
5. The update notice (3.6): one line on stderr from any command when the lock and the
   reference copies differ. It must be cheap; hash only when the version changed.
6. `--reset` with no file lists what it will overwrite and asks first.
7. Update the `uxagent-setup` skill: how it walks a user through conflicts and adapted
   scripts.

**Done when:** both checks pass; tests cover each state, a conflicting merge, a missing
base, a dirty tree, and the notice.

### WP6. Token pipeline script

**Goal:** `npx uxagent design-tokens` turns Figma token exports into CSS variables and a
token manifest, with no agent involved.

**Owns:** `scripts/design-tokens/**` and `test/design-tokens/**` only. Do not edit the
skill, the manifest, the launcher, or the config code; list what they need in your
hand-back and the coordinator wires them.

**Read first:** `agents/skills/design-tokens/SKILL.md` (the whole file; it specifies the
pipeline and the alpha rule), and "Figma variables export" and "Style Dictionary" in
`agents/reference/tooling.md`, and "Token usage" in `agents/reference/design-in-code.md`
(what the validator reads from the manifest).

**Do:**

1. `index.mjs` exporting `cli(argv)`, per 3.7. No dependencies: read zip files with
   `node:zlib` and a small central-directory reader of your own.
2. Unpack each export zip in the tokens folder into `unpacked/<collection>/`, one folder
   per collection (several collections share a filename).
3. Convert the DTCG JSON to CSS custom properties under a namespace
   (`--<namespace>-...`), kebab-casing Figma names. Resolve aliases to `var()`
   references. Decide units by rule: numbers that are sizes become `px`, weights and
   ratios stay unitless; make the rule a table in one place.
4. **Alpha is the rule that must not break.** A colour with `alpha < 1` is written as
   `rgb(r g b / a)` from its components, never from the six-digit hex. The script
   asserts after writing that every source token with `alpha < 1` carries alpha in the
   output, and exits non-zero listing any that do not.
5. Write the token manifest: for each variable its type, collection, Figma scopes,
   description, and alias target.
6. Write a generated-file header in the CSS. Never hand-edit; rerun.
7. A `review` subcommand that lists the token references changed since a git ref (the
   scripted half of the token usage review; the judging stays in the skill).
8. Take its inputs as options with defaults, so it runs before the config work lands:
   `--tokens <dir>`, `--out <css file>`, `--manifest <file>`, `--namespace <name>`.
   The coordinator connects them to the config later.
9. Tests with fixture exports built in the test (including translucent colours, shared
   filenames across collections, aliases, and modes if the export has them).

**Done when:** both checks pass; the script runs end to end on a fixture; the alpha
assertion is tested in both directions.

### WP6b. Token script against a real export

**Goal:** the token script handles what a real Figma export contains. WP6 was written
from descriptions of the format; the owner has since shared a real one.

**Owns:** `scripts/design-tokens/**` and `test/design-tokens/**` only.

**Reference:** the owner shared a real export from one of their projects as an example.
Its location is in the assigned agent's brief. It shows the format; nothing about that
project belongs in this repo. Tests build small fixtures with the same shapes.

**What the real export has that the script does not handle yet:**

1. `$extensions["com.figma.codeSyntax"].WEB`, for example `var(--acme-sys-spacing-ui-xxs)`.
   When a variable declares a web name, that is its CSS name. The derived kebab name is
   the fallback.
2. `$extensions["com.figma.aliasData"]` on a token whose `$value` is already resolved:
   `targetVariableName` and `targetVariableSetName` name the variable it aliases in
   another collection. Write `var()` when the target is in the export, and record the
   alias in the manifest. Today these are written as literal values.
3. A root-level `$extensions["com.figma.modeName"]` in each mode file. Prefer it to the
   file name.
4. `components` as an array, `com.figma.type`, and `com.figma.hiddenFromPublishing`.
   Decide what a hidden variable means for the output and say so.
5. Names. A real project needed a prefix per collection and dropped some leading groups
   (`Schemes/On Primary` in a Color collection becoming `--ds-sys-color-on-primary`).
   Add settings for this so a project does not have to edit the script: a prefix per
   collection, and leading groups to drop.
6. Modes. A real project wrote one mode on `:root` and switched the others with media
   queries (window size for spacing and type; colour scheme for colour). Add a setting
   that maps a collection's modes to a selector or a media query. The data-attribute
   selectors stay the default.
7. Font weights given as names (`SemiBold`) and other string values a browser needs as
   numbers. Keep the mapping in the unit table's file.
8. The prefix. The default namespace is `ds`, set by `namespace` in the settings; the
   script no longer reads it from the usage map or fails without one. A web name an
   export declares supplies the part after the namespace only: the export's own prefix
   is swapped for the configured one. A rename command rewrites `--old-` to `--new-`
   across the folders it is given, with a dry run, for a project that changes its
   prefix later.

Settings are a plain object the build takes. Until the config lands, read them from a
JSON file given with `--settings <file>`, and mark where the config's `tokens` key will
plug in with `TODO(WP3)`. Run the finished script on the real zips and report what a
project would still have to adapt.

**Done when:** both checks pass; the script runs on the real zips, and the hand-back
lists what a project would still have to adapt.

### WP6c. Connect the token script

**Depends on:** WP3 and WP6b.

**Owns:** `scripts/design-tokens/index.mjs` (config wiring only), the `design-tokens`
skill, `test/design-tokens/`.

1. Replace the defaults marked `TODO(WP3)` with values from the config (`uxagent/config`):
   the tokens folder, the stylesheet, the manifest, the namespace, the settings object,
   and the source folders for the rename command. Options still win over config.
2. Rewrite the pipeline part of the `design-tokens` skill around
   `npx uxagent design-tokens`. The command unpacks, builds, and runs the alpha guard,
   so the skill no longer has an agent install a converter. Cover the settings, modes,
   the unit table, the rename command, when a project should adapt the script, and that
   the review starts from `npx uxagent design-tokens review --since <ref> --json`.
3. Add a test that runs the real validator on a manifest the token script wrote.
4. Update the setup checklist's token items for a pipeline that ships with the package.
5. Pass `config.tokens.settings` through `normalizeSettings()` in place of the
   `--settings` file read (the option stays and wins), and give `rename-namespace` the
   folders from `config.sourceFolders()` when none are named. The loader already strips
   `css` and never returns a null namespace. Two messages in the script still tell the
   user to set `namespace` in the usage map; they should name `tokens.namespace` in
   `.uxagent/config.json`.
6. Document `"hidden": true` in the manifest part of the validator contract. The
   skill's guidance on settings comes from the WP6b decisions in section 7: run with no
   settings first; fix name clashes with `prefix`, `dropGroups`, and `exclude`; place
   modes with `modes` and `defaultMode`; adapt the script only for conversions that
   depend on another variable, extra project checks, or several output files.

### WP7. Export consolidation

**Goal:** one export script with six targets, DESIGN.md among them, writing to
`design-system/export/`.

**Owns:** `scripts/design-export/**`, `test/design-export/**`, the `design-export`
skill.

**Do:**

1. `design-export [targets...]`: no targets means all six; `--list` lists them.
   `design-md` is a target like the others. Fold `collect`, `lint`, `port-report`, and
   `inventory` into flags or subcommands that still make sense; keep what the skill
   uses.
2. The script writes DESIGN.md itself: the filled-in guideline sections plus token
   tables, in a fixed order, in Google's DESIGN.md format. The skill may offer to polish
   the prose afterwards.
3. Rewrite the `design-export` skill: ask which targets, run the script, handle
   component ports as today.

**Done when:** both checks pass; DESIGN.md is produced with no agent, and the existing
DESIGN.md lint passes on a fixture.

### WP8. Component checks

**Goal:** the validator also checks components.

**Owns:** `scripts/design-validator/**`, `test/design-validator/**`,
`agents/reference/design-in-code.md` (the contract), the `design-validator` skill.

**Do:**

1. A scan that reads imports in JS, TS, Svelte, Vue, and Astro files and reports any
   component that is not from this codebase and not on `validate.components.allow`. New
   rule id; findings go in the deviations backlog like any other.
2. Report components in the source folder that are not in the registry
   (`design-system/guidelines/components.md`), as input for the skill.
3. The style rules stay CSS-only.
4. The skill gains the judgment step: for custom UI the scan surfaces, decide whether an
   existing component could be used, and write that as the rationale.
5. Contract and tests in the same commits.

**Done when:** both checks pass; fixtures cover an allow-listed package, a package that
is not, and a local component.

### WP9. Prototype mode

**Goal:** `npx uxagent setup` in a bare folder can produce a working prototype
workspace.

**Owns:** `templates/prototype/`, the Prototype and old-kit branches of `src/setup/`
(marked `TODO(WP9)`), `scripts/create-prototype/`, `scripts/stack-setup/`, their two
skills, their tests, and the parts of the setup checklist and status scan that are about
Prototype mode.

**Do:**

1. `templates/prototype/`: the skeleton. `design-system/` and `ux/` come from the same
   templates Production uses; add an empty `Code/`, the `ARCHITECTURE.md` from WP2 seeded
   at the root, and a README for a prototype's owner. Nothing is cloned from another repo.
2. Prototype mode in setup: the mode answer installs the skeleton. Module defaults for
   the mode are already in the config code. The five `ARCHITECTURE.md` stubs become live
   in Prototype mode (`NOT_SEEDED` in the status scan becomes a mode check).
3. `uxagent-create-prototype` (skill and script): creates a new folder and stops if it
   exists; run in an existing folder, it lists every path that would collide and writes
   nothing. Then it installs in Prototype mode.
4. `uxagent-stack-setup` (skill and script): offers two or three stacks from the React,
   Vue, and plain Node families, with pros and cons and a default suited to general
   prototyping. The default must be one the reference scripts work with unchanged.
   Scaffolds into `Code/<name>/` and records the app in the config. The skill asks about
   goals and recommends. Use the asking helper (`uxagent/ask`).
5. Several prototypes: each is an app under `Code/`. Check that the validator, the token
   script, and the status scan behave with none, one, and two.
6. Old kits: the migrate question from 3.6. Keep it small.

**Know before you start:** two checks forbid what this package needs, and you will have
to change them deliberately, not weaken them: the docs check rejects `Code/` and
`prototyping-kit` in shipped files as leftovers of the old template, and the status
test rejects the word "prototype" and `Code/` in the checklist. Narrow each to what it
is really guarding against.

### WP10. Figma skills and the catalog

**Owns:** the `design-catalog` skill, new `figma-connect`, `figma-import`, and
`figma-styles` skills, `scripts/design-catalog/`, `scripts/figma-connect/`, the changes
those need in `scripts/design-tokens/` and `scripts/design-validator/` (with the
contract), their tests, and the Figma rows of the setup checklist.

1. `figma-connect`: the one owner of Code Connect setup and troubleshooting, with a
   script that scaffolds and checks mappings for one component or all. Remove Code
   Connect from `design-catalog`, which may suggest it as a next step.
2. `design-catalog` is Storybook only, with a script for the scripted part (the
   component inventory: what is registered, what has a story).
3. `figma-import`: builds the components asked for, in the app's recorded stack and
   source folder, and calls `figma-connect` for those only. With no stack recorded, it
   asks. No script yet; it needs the Figma MCP.
4. `figma-styles`: reads Figma's saved styles for compound settings that variables
   miss (a type style's size, weight, and line height), and records them in
   `design-system/tokens/styles.json`. The token script writes a utility class per
   style; a validator rule flags a style's settings used apart. The skill needs the
   Figma MCP; the token and validator parts are scripted and tested.

### WP11. Small scripts and new skills

**Owns:** new `design-add-components` skill and `scripts/design-add-components/`, and
`scripts/editor-setup/` for the existing `uxagent-editor-setup` skill, with tests.

1. `design-add-components`: scan the source folders, propose rows for the component
   registry and entries for `validate.components.allow`, and write what the user
   accepts. The validator already reports unregistered local components and
   third-party ones; reuse what it finds rather than scanning twice.
2. `editor-setup`: write the editor recommendations and settings the skill describes
   (for VS Code and Cursor: recommended extensions, and the Stylelint settings that
   point at the project's copy of the validator's editor config). Installing an
   extension stays a person's step.

### WP12. Contributor docs and final checks

Rewrite `docs/architecture.md` and `AGENTS.md` for the new model, including the two
rules (every script has a skill; skills use scripts). Sweep for leftovers of the old
model. Draft the "Configuration options" text from the schema for the owner to place in
the README; do not edit the README.

---

## 6. Status

| ID | State | Branch or commit | Notes |
| --- | --- | --- | --- |
| WP1 | merged | `ff2a7ca` | Skills, scripts, and commands under their final names; dev-only pages removed; `command` per skill with a docs check |
| WP2 | merged | `4f079d3` | Content folders match 3.1. Five `ARCHITECTURE.md` stubs are n/a until WP9 seeds that file |
| WP3 | merged | `638726c` | Config v2 in `.uxagent/`; `uxagent/config` export; apps, modes, split modules, `tokens.namespace` |
| WP4 | merged | `63e5683` | `npx uxagent setup` is the only installer; skills, docs, and scripts are copied into `.uxagent/`; `uxagent/ask` |
| WP5 | merged | `698ccfd` | Updates merge into edited files through git; rewritten files are never written; `.uxagent/base/`; `setup --merged`; the update notice |
| WP6 | merged | `e717272` | The token pipeline script |
| WP6b | merged | `d15c736` | Real export shapes, settings, `ds` default, `rename-namespace` |
| WP6c | merged | `55976f6` | Token script reads the config; skill, checklist rows, and docs rewritten |
| WP7 | merged | `e916630` | One export script, six targets; the script writes and lints DESIGN.md |
| WP8 | merged | `f2e170e` | Component checks in the validator |
| WP9 | merged | `9170a5b` | Prototype mode in setup; `create-prototype` and `stack-setup` (React default, Vue, plain; create-vite 9.4.0); three `ARCHITECTURE.md` stubs live in Prototype mode |
| WP10 | merged | `d4b34e2` | `figma-connect` (skill and script), `design-catalog` Storybook only with an inventory script, `figma-import` and `figma-styles` skills, style classes in the token build, `style-partial` rule |
| WP11 | merged | `e0e8650` | `design-add-components` and the `editor-setup` script; the validator gains `--components-json` |
| WP12 | merged | `7ba6d33` | Architecture doc, `AGENTS.md`, and `docs/configuration.md` describe the build, with a docs check against the schema; leftovers swept; checked end to end from a packed tarball |
| WP13 | merged | `926ef25` | One shared registry reader, uxagent/registry |

---

## 7. Decisions made during the build

Add a line when you settle something the plan left open: date, package, decision, reason.

- 2026-12-01, plan: stack facts are recorded in the config (`apps[].stack`), not only in
  prose, so skills and scripts can read them.
- 2026-12-01, plan: packaged context and learned context share `.uxagent/context/`;
  learned notes sit in `learned/` so a reset never touches them.
- 2026-12-01, owner: the token prefix defaults to `ds` and is a config setting
  (`tokens.namespace`). The tool must be able to carry a prefix change through a
  codebase.
- 2026-12-01, plan: the `repo` module is split into `workflow`, `lint`, and `ci` so the
  CI skeleton can default differently per mode.
- 2026-12-01, WP6: each `<Mode>.tokens.json` in a collection zip is one mode. The
  default mode goes under `:root` (`--default-mode <collection>=<mode>`, else the first of
  Default, Mode 1, Light, Baseline, Base, else alphabetical); other modes go under
  `[data-<namespace>-<collection>="<mode>"]`, so collections switch independently.
- 2026-12-01, WP6: the collection name is the zip's file name. Variable names do not
  include it; two collections that produce the same name fail the build.
- 2026-12-01, WP6: an alias whose target is in no exported collection, or a name clash,
  stops the build before anything is written, rather than dropping the token silently.
- 2026-12-01, WP6: defaults until the config lands are `design-system/tokens/` for the
  zips, `tokens.css` and `manifest.json` in that folder, and the namespace from
  `design-system/token-usage.json`. Strings are written as quoted CSS strings; boolean
  variables are skipped and reported. A line height of 4 or less stays unitless.
- 2026-12-01, WP6: the manifest stays the flat object `design-in-code.md` documents, with
  no metadata key. The script refuses to overwrite a CSS file without its generated
  header, or a JSON file that is not a manifest.
- 2026-12-01, WP6: exit codes are 0 done, 1 the export or the alpha guard failed, 2 the
  command could not run (options, missing inputs, a file it will not overwrite).
- 2026-12-01, WP1: the context doc and the Cursor rule that went with `component-catalog`
  are renamed `design-catalog` too, so a skill, its rules, and its rule file share a name.
  The tooling section "Component catalog" keeps its heading, so links to
  `tooling.md#component-catalog` stay.
- 2026-12-01, WP1: `design-export` with a target or an option where the subcommand would be
  runs `platforms`, so `design-export --list` and `design-export v0` work as the plan's
  "done when" asks. The subcommands still work. A bare `design-export` still prints usage;
  WP7 makes it mean every target.
- 2026-12-01, WP1: the token use review moves to the `tokens` module with `design-tokens`
  (it was in `validator`). It is invoked as `/design-tokens review [since <ref> | full]`.
  Its findings file in projects is still `design-system/token-usage-review.md`; moving it
  is a path change, not a rename.
- 2026-12-01, WP1: a skill's `command` is `null` until its script exists, even when 3.3
  names a future command. Today: `uxagent-setup` is `setup` (the scan command),
  `design-validator` and `design-export` are their own names, and `design-tokens` (WP6),
  `design-catalog` and `uxagent-editor-setup` (WP11), and `uxagent-pr` are `null`. The
  package that adds a script sets the field and registers the command in `src/cli/`.
- 2026-12-01, WP1: `scripts/design-validator/index.mjs` re-exports `cli` and `validate`
  from `validate.mjs`; `scripts/design-export/index.mjs` is the old `cli.mjs`. Tests moved
  to `test/design-validator/` and `test/design-export/`. The DESIGN.md marker reads
  `GENERATED by /design-export`.
- 2026-12-01, WP8: a component from a package is an import whose specifier is not this
  codebase (relative, a `$`, `@/`, `~/`, `#` or tsconfig/jsconfig `paths` alias, or a
  `workspace:`/`file:`/`link:`/`portal:` dependency) and whose binding the same file
  renders as a tag (`<Name>`, `<ns.Part>`, Vue kebab-case). Type-only imports, names
  ending in `Provider`, and the framework's own packages (`react`, `vue`, `svelte`,
  `astro`, `next`, `nuxt`, `@sveltejs/kit`, ...) never count. Reason: the owner cares
  about rendered UI, and the tag test separates it from utilities, hooks, and classes
  without a parser.
- 2026-12-01, WP8: `third-party-component` is an ordinary deviation (backlog, exit 0,
  fails only with `--strict`), one entry per binding per file on the import's line.
  Exemptions cover it. It lives in `DEVIATION_RULES` (so the docs check sees it) and in a
  new `COMPONENT_RULES`; Stylelint runs `STYLE_RULES`, the rest.
- 2026-12-01, WP8: unregistered local components are printed after the summary and
  returned as `unregistered` from `validate()`; they never enter the backlog or change the
  exit code. A local component is a component file type or `.jsx`/`.tsx` with a PascalCase
  name (`index` takes its folder's name); it is registered when a registry row's Component
  cell is its name or its Code cell is its path.
- 2026-12-01, WP8: the component checks scan `apps[].path` when the config has `apps`,
  else `paths.source`, and honour `validate.ignore`. No separate `include` setting.
- 2026-12-01, WP2: the content guideline is `ux/content/guidelines.md`, resolved as
  `config.paths.contentGuideline`. The exports treat it as the `content` guideline (same
  place in the order); a `content.md` left in `design-system/guidelines/` takes its place.
- 2026-12-01, WP2: `ux/users/` keeps the old folder's layout (`user-list.md`, `users/`,
  `org-list.md`, `orgs/`), so the example stubs keep their markers and ids.
- 2026-12-01, WP2: `paths.ux` moves the UX content (`users/`, `flows/`, `patterns/`,
  `content/`, `assets/`, the README). The config, lock, status file, `context/`, and
  `overrides/` stay in `ux/` until WP3 moves them. `projectPath(paths, rel)` in
  `src/config/load.mjs` maps a default-layout path to the project's and knows that
  exception; the installer and the scan both use it. `templates/ux/context/` seeds to
  `paths.context`.
- 2026-12-01, WP2: resolved path keys now are `tokens`, `tokensUnpacked`,
  `designSystemAssets`, `export`, `users`, `uxAssets`, `flows`, `patterns`, `content`,
  `contentGuideline`. Gone: `figma`, `figmaTokens`, `figmaTokensUnpacked`, `figmaAssets`,
  `personas`, `assets`, `architecture`. The raw `paths.exports` override keeps its name;
  WP3 decides whether version 2 keeps it.
- 2026-12-01, WP2: the root `ARCHITECTURE.md` is written as `ARCHITECTURE.md` in the
  checklist's Where column. No setup writes it yet, so the scan counts its stubs
  (`stub-quick-start`, `stub-arch-tldr`, `stub-arch-stack`, `stub-arch-structure`,
  `stub-arch-workflow`) as n/a through `NOT_SEEDED` in `src/setup/scan.mjs`, even when a
  project has its own file of that name. WP9 replaces that with a mode check.
  `stack-commands` and `stack-architecture` name the file "if the project has one".
- 2026-12-01, WP2: the role table ("Commands") and "Gotchas" went to the Prototype
  `ARCHITECTURE.md` with the stack sections. In a Production project, stack quirks are
  learned conventions and go in `ux/context/`.
- 2026-12-01, WP2: until WP3, the stack is recorded in "In this codebase" in
  `design-system/README.md`: its intro asks for the stack in one line, with no new
  placeholder or stub. `TODO(WP3)` marks the places that say so (checklist `stack-choice`,
  the `uxagent-setup` skill, `repo-structure.md`). The `design-validator` skill got path
  changes only, since WP8 owns its prose.
- 2026-12-01, WP3: `ux/overrides/` moved to `.uxagent/overrides/`. It was the smaller
  change: with nothing of uxagent's left in `ux/`, `paths.ux` needs no list of exceptions.
  Eject and restore work as before until WP4 removes them. The starter file for
  `.uxagent/` is in `templates/uxagent/`.
- 2026-12-01, WP3: the loader is strict where a typo would otherwise be silently ignored.
  An unknown key at the top level, in `paths`, in an app, or in `validate` is an error
  that lists the keys; so is an unknown stack fact or command role. Keys that start with
  `$` are allowed. `version` is required. `paths.exports` is removed: nothing used it, and
  `design-export --out` covers the case.
- 2026-12-01, WP3: a missing `mode` is `production`, the mode that does less. `init`
  starts a bare folder in `prototype` mode and an existing codebase in `production`
  (3.8's mapping), and takes `--mode`. It writes one app at `src` (or the folder it
  finds) in both modes; WP9 changes what Prototype mode writes.
- 2026-12-01, WP3: a config with no `apps` key has one app, `app`, in `src`, so a minimal
  hand-written config works. `"apps": []` means no app yet: the validator then has
  nothing to check and says so, and the design-system Cursor rule is not written.
- 2026-12-01, WP3: `tokens` and `validate.manifest`. The loader returns
  `config.tokens = { namespace, css, settings }`: `css` is the config's own key, and
  `settings` is every other key as written, with the namespace in effect, ready for the
  token script. A `null` namespace means "not chosen": `ds` applies and the namespace stub
  stays open, so setup records a prefix even when it is the default. The manifest stays
  at `validate.manifest`, and a missing value now means `manifest.json` in the tokens
  folder, so the token script and the validator agree with no settings. `tokens.css` is
  always one of the validator's token files. The schema lists the token script's settings
  and allows no others; the loader does not check them.
- 2026-12-01, WP3: `design-validator` checks every app; `--app <name>` checks one. A run on
  one app rewrites the backlog entries for files in that app's folder and keeps the
  rest, so the backlog stays whole and the stale-backlog check in CI still holds. With an
  explicit `validate.include`, `--app` filters the findings by folder. `--strict` then
  counts that app only. The default globs (`**/*.{css,svelte,vue,astro}` under each app)
  live in the validator, not the loader.
- 2026-12-01, WP3: checklist stubs. A config stub is open while the value in the file is
  `null` or missing. `config:apps[].commands.dev` is read in every app; the stub is open
  while any app lacks it, and the scan names those apps (`config apps[web, docs].commands.dev`).
  `stub-cmd-tokens` and `stub-cmd-validate` are deleted with the roles they pointed at
  (stub ids are not recorded in projects). New: `stub-stack-framework`,
  `stub-stack-language`, `stub-stack-styling`. `stub-namespace-map` now points at
  `config:tokens.namespace`. `tokens-namespace` no longer needs `tokens-pipeline`; the
  pipeline needs the namespace instead.
- 2026-12-01, WP3: the module split. `workflow`: git workflow and its Cursor rule,
  `uxagent-pr`, `github.md`, the PR template, `project-github`, `stack-gitignore`.
  `lint`: the four `lint-*` items. `ci`: the CI workflow seed and `stack-ci`. `core`:
  `uxagent-editor-setup` and `stack-editor`. `repo-suggestions` keeps its id and offers
  the three modules.
- 2026-12-01, WP3: with the `validate` role gone, the seeded CI step is named
  `design-validator`, the validator's messages start with `design-validator:`, and the
  backlog header names `npx uxagent design-validator`. Docs call it "the validator".
- 2026-12-01, WP2: writing user-facing text has its own route to
  `ux/content/guidelines.md`; "copy" left the guidelines route.
- 2026-12-01, WP6b: the namespace defaults to `ds` and is a setting (`namespace`);
  `--namespace` wins. The script no longer reads it from `design-system/token-usage.json`
  (removed, not deferred), so the usage map's `namespace` must be kept in step by hand.
- 2026-12-01, WP6b: a prefix an export declares never overrides the configured namespace.
  A web name (`com.figma.codeSyntax.WEB`) supplies the part after the namespace: the
  export's own prefix is the first segment every declared web name shares, counted only
  when the names come from two or more collections or that segment is already the
  namespace (one collection alone cannot tell a project prefix from a group name).
  `webNamePrefix` names it explicitly (`""` for none); `webNames: false` ignores web names.
- 2026-12-01, WP6b: settings are one object: `namespace`, `webNames`, `webNamePrefix`, and
  `collections.<name>` with `prefix`, `dropGroups`, `exclude`, `webNames`, `defaultMode`,
  and `modes` (mode → selector, `"@media <query>"`, `{ media, selector }`, a list of
  those, or `null` to skip). Unknown keys, collections, or modes stop the run (exit 2).
  The default mode always goes under `:root`, and also where `modes` puts it; other modes
  default to the data attribute. Blocks are written in the order `modes` lists them.
- 2026-12-01, WP6b: an alias given by `com.figma.aliasData` becomes `var()` when its target
  collection is exported (matched by collection and path, or by a unique end of path,
  because alias data can use a shorter path than the export), and keeps Figma's resolved
  value when it is not. Unlike a `{...}` reference, a missing target is not an error.
- 2026-12-01, WP6b: two variables that end with one name in the same mode (two variables
  declaring one web name, say) stop the build; `exclude` in the settings resolves it.
- 2026-12-01, WP6b: variables hidden from publishing are written (other variables alias
  them) and marked `"hidden": true` in the manifest.
- 2026-12-01, WP6b: unit rules match the variable's Figma path, kebab-cased, not its CSS
  name, so names from settings or web names never change a unit. Rows can carry a
  `factor`. Weight names map to numbers for string variables scoped to font weight or
  style, or named weight.
- 2026-12-01, WP6b: the alpha guard checks every place a translucent colour is written,
  media queries included, and follows `var()` to the value it ends at, so aliases of
  translucent colours are guarded too.
- 2026-12-01, WP6b: the generated CSS records its namespace in the header. When the next
  build uses another one, it says so and names `design-tokens rename-namespace --from
  <old> --to <new> [--dry-run] <folder>...`, which rewrites whole `--<old>-` names only and
  skips generated token files, `node_modules`, and dot folders.
- 2026-12-01, WP6c: the token script finds its project the way the validator does, from the
  nearest `.uxagent/config.json` at or above the folder it runs in, and takes the project
  root from it. Option paths are relative to the folder it runs in; config paths to the
  project root. A config the loader refuses stops the run with exit 2 and the loader's
  message. With no config the script still builds, reviews, and renames from options and
  the old stock paths (`design-system/tokens/`), and a build says that no config was found
  and that the validator needs one. `rename-namespace` outside a project needs its folders
  named, since there is no list of source folders.
- 2026-12-01, WP6c: `--settings <file>` replaces the settings under `tokens` as a whole (it
  does not merge), but a file with no `namespace` keeps the config's. `--namespace` wins
  over both. When a run's namespace differs from `tokens.namespace`, the build says the
  validator reads the config and will not find the tokens. A build with `tokens.namespace`
  still `null` prints one line saying the default was used and where to write it down.
- 2026-12-01, WP6c: with no `tokens` settings, the script and the validator agree on both
  files: the stylesheet is `tokens.css` and the manifest is `manifest.json`, each in the
  tokens folder (`paths.tokens`), and each moves with `tokens.css` and `validate.manifest`.
  A test builds with the script and runs the validator on the result, for the stock layout
  and for moved files.
- 2026-12-01, WP6c: `rename-namespace` with no folders named covers each app's folder
  (`config.sourceFolders()`), not `design-system/`; the skill says to add the guideline
  folders by hand. Its next steps are: set `tokens.namespace`, rebuild, run the validator.
- 2026-12-01, WP6c: the skill keeps the heading "Critical: the alpha gotcha" so links to it
  (the checklist, `tooling.md`, the `AGENTS.md` block) keep working; the section now says
  the script does the conversion and the guard, and where in the script they are. The
  checklist item `tokens-alpha-guard` stays, and means "confirm the script's check ran and
  was not replaced".
- 2026-12-01, WP6c: `"hidden": true` is documented in the manifest contract as a record
  only. The validator does not treat a hidden token differently.
- 2026-12-01, WP7: `design-export [targets...]` takes six targets (`design-md`, `lovable`,
  `replit`, `bolt`, `v0`, `figma-make`); none means all six. Options: `--list`, `--out`,
  `--repo`, `--components`, `--lint`, `--no-lint`, `--force`, `--self-test`, `--help`. The one
  subcommand is `port-report <file>`. `platforms`, `design-md collect`, `design-md lint`, and
  `inventory` are gone: the script writes DESIGN.md itself, and a run lists the registry rows
  that are ready to port. The `design-md` pointer package under `platforms/` is gone too.
- 2026-12-01, WP7: exit codes are 0 done, 1 a package failed or the lint found errors,
  2 the command could not do what was asked (bad options, no project, a DESIGN.md it will
  not replace, or `--lint` when the linter cannot run), 2 nothing to export. A usage error is
  2, not 1.
- 2026-12-01, WP7: when the pinned linter cannot run (no network, no `npx`, a timeout), the
  run writes DESIGN.md, says "Lint did not run" with the reason and `design-export --lint`,
  and exits 0, because the file is correct by construction. Only `--lint` on its own exits 2
  then, since lint is all it was asked to do. Lint errors, or a failed repo check (marker,
  Components section, project paths), exit 1.
- 2026-12-01, WP7: DESIGN.md has no date or commit, so the same input gives the same bytes.
  Its marker carries a checksum of the file. The script replaces DESIGN.md only when it is
  missing or still matches its checksum; an edited file (a polish) or one without the marker
  is left alone with exit 2 and a `--force` hint, while the other targets are still written.
  Reason: rule 6 (never overwrite a file the tool did not write) extends to a file the tool
  wrote and a person then changed.
- 2026-12-01, WP7: DESIGN.md sections follow the format's order (Overview, Colors, Typography,
  Layout, Elevation & Depth, Shapes), then Motion, Voice & Content Strategy (the content
  guideline), Accessibility, any other guideline, Other tokens, Do's and Don'ts. Components
  are listed under `omitted`. No `motion` front-matter key: the pinned linter (0.4.0)
  ignores it and warns, so motion tokens are tables only. Token groups also appear as tables
  under "Design tokens" in their section. The `name` is "Design system", as in the platform
  packages.
- 2026-12-01, WP7: tokens map to DESIGN.md groups by type and path: color tokens to
  `colors` (alpha as 8-digit hex, default mode, aliases resolved); a path segment named
  radius/rounded/corner to `rounded`, space/spacing to `spacing`, duration/easing/motion to
  the motion table; Figma-style atoms (`<style>/size`, `weight`, `line-height`, `tracking`,
  `family`) and composite `typography` tokens to `typography`. Anything else goes in "Other
  tokens". A unitless line height above 4 is read as pixels.
- 2026-12-01, WP7: what stays out of DESIGN.md is in `design-md/portable.mjs`: sections about
  components, validation, lint, commands, the workflow, deviations, and "In this codebase";
  and lines naming a project folder, `uxagent`, an `npm`/`npx`/`git` command, a linter, the
  validator, the backlog, or a `ds/` rule id.
- 2026-12-01, WP7: a platform run replaces only the target folders it writes, not the whole
  platforms folder. `--out <dir>` is now the export folder: `<dir>/DESIGN.md` and
  `<dir>/platforms/<target>/`.
- 2026-12-01, WP7: the skill treats polishing DESIGN.md as optional and says first that the
  next export replaces it. It prefers fixing the wording in the guideline, which survives
  every run, and otherwise polishing once as a snapshot.
- 2026-12-01, WP9: one implementation of a prototype workspace. `setup --mode prototype`
  does everything; `create-prototype <name>` checks the name, asks about packages, makes
  the folder, and runs `uxagent setup --mode prototype --packages <answer>` in it as a
  command. With no name it runs that in the current folder. A test holds the two to the
  same end state. The script refuses to make a workspace inside a uxagent project, and
  removes a folder it made if setup wrote nothing.
- 2026-12-01, WP9: Prototype mode is strict where Production mode is gentle. It needs a
  bare folder (`--mode prototype` in a codebase or a kept kit workspace is refused), and it
  never writes into what is there: a content folder in use, or any file setup would write
  whole or add a section to, is a collision, and all are listed before anything is
  written. Two exceptions: `.gitignore` gains the marked section as in any project (a
  cloned empty repo usually has one, and it is hidden from a designer), and the README is
  only for a folder that has none, under any spelling. `--design-system` is refused in
  this mode: the layout is fixed.
- 2026-12-01, WP9: the first commit. After a Prototype first run setup starts a git
  repository if the folder is not in one (`main`, when git allows) and commits what it
  wrote: the files of the run, all of `.uxagent/`, and `package.json` with its lockfile.
  Other files that were in the folder are not committed. It does not commit to a
  repository that already has commits, or start one inside another repository, and it
  says so. When git is missing or has no name and email, it prints the reason and the
  commands. The exit code stays 0: the workspace is set up either way.
- 2026-12-01, WP9: the skeleton. `Code/` is seeded with a short README, not left empty,
  so git keeps the folder and the person who opens it learns what it is for. In Prototype
  mode the `.gitignore` section also ignores `node_modules/`, `.env`, and `.DS_Store`,
  because the workspace has a root `package.json` from its first minute. The folder name
  is `config.paths.prototypes` (`PROTOTYPES_DIR` in the defaults), so no script names it.
- 2026-12-01, WP9: stack facts live in the config only. `ARCHITECTURE.md` asks for prose
  (what is being prototyped, a line per prototype, what is inside one) and says the stack
  and commands are in `apps`. Its Quick Start and loops are the same in every prototype
  workspace, so they are written out, and the stubs `stub-quick-start` and
  `stub-arch-workflow` are deleted. Three stubs remain (`stub-arch-tldr`,
  `stub-arch-stack`, `stub-arch-structure`), with new markers. They are live in Prototype
  mode and `n/a` in Production: the scan asks whether the file is one of
  `prototypeSeeds()`, so the list of Prototype-only files is `templates/prototype/` itself.
  Gotchas left the template: stack quirks are learned context in both modes.
- 2026-12-01, WP9: the stacks `stack-setup` offers are `react` (React + TypeScript, CSS
  modules; the default), `vue` (Vue + TypeScript, scoped style blocks), and `plain` (HTML,
  CSS in `@scope` blocks, and TypeScript, no framework). All three are scaffolded by
  `create-vite`, pinned at 9.4.0, with `--template react-ts|vue-ts|vanilla-ts
  --no-interactive`. Checked on 2026-12-01 against vite.dev/guide ("Scaffolding Your First
  Vite Project": the command, the template list, `--no-interactive`, Node 20.19+ or
  22.12+), react.dev/learn/build-a-react-app-from-scratch (names
  `npm create vite@latest my-app -- --template react-ts`), vuejs.org/guide/quick-start
  (names `npm create vue@latest`, create-vue, Node `^22.18.0 || >=24.12.0`), and each
  tool's own `--help`. create-vue is Vue's official tool and has a `--bare` flag; it was
  not used because one scaffolder is one thing to pin and gives all three the same layout.
  React is the default because it is the most widely used: agents write it best, Figma's
  code tools and Storybook support it first, and a product team is most likely to take it
  over. npm is the package manager for every prototype.
- 2026-12-01, WP9: every stack passes the reference validator unchanged, and a test holds
  that. The scaffolder's demo page does not (19 scoping errors and 81 deviations in each
  template), so `stack-setup` replaces it with a blank starter page: one component with
  its styles where that stack scopes them, and a global stylesheet that holds only the
  token import. It records that stylesheet in `validate.globalStylesheets` and the build
  output folder in `validate.ignore`. Raising the scaffolder's version means checking the
  starter against the new templates (a comment in `stacks.mjs` says how).
- 2026-12-01, WP9: what `stack-setup` records. `stack` as three short values; `dev`,
  `build`, and `check` as `npm --prefix Code/<name> run <script>`, so they run from the
  workspace root; `check` is the type check from the scaffold's build script, added to the
  prototype's `package.json` as its own script. The other roles stay `null`. The name is
  lowercase letters, digits, and dashes, since it is also a folder and a package name.
- 2026-12-01, WP9: the token import. A CSS `@import` of a file that is not there stops the
  build, and the token stylesheet does not exist until the first token build. So the
  import line is written active when the file exists and commented out, with the reason,
  when it does not; the command's report and the skill say to remove the comment marks.
- 2026-12-01, WP9: failures in `stack-setup`. The scaffold is made in a temporary folder
  under `Code/` and moved into place in one step, so a failed scaffold leaves nothing. Once
  the folder is in place the app is recorded at once. A failed `npm install` or setup run
  after that keeps the prototype, exits 1, and prints the one command that finishes.
- 2026-12-01, WP9: old kits. The migrate answer prints the steps to move a kit workspace
  into a new prototype workspace by hand, and changes nothing (exit 1). Setup cannot tell
  which of the kit's files a person changed, and the owner expects the case to be rare.
- 2026-12-01, WP9: both new skills are in `core` and installed in both modes. A mode gate
  would have been a new idea in the manifest, and the launcher would tell a Production
  project that setup copies the script in when it never would. `stack-setup` in Production
  mode exits 2 and says where the stack is recorded instead.
- 2026-12-01, WP9: `UXAGENT_PACKAGE` names where to install uxagent itself from (a
  tarball, a folder, a git URL). `create-prototype` runs before uxagent is installed
  anywhere, and the package is not on npm yet, so without it the command cannot be tried.
- 2026-12-01, WP9: the two checks that forbade `Code/` and "prototype". Both guarded
  against text that takes every project to be a prototype with its code in `Code/`, as the
  old template's docs did. The docs check now lets the files that are only about a
  prototype workspace name `Code/`, and anywhere else requires the passage that names it
  to say it is about Prototype mode; the kit may be named only as "old prototyping-kit".
  The checklist test applies the same rule to "prototype". `Docs/`, `Agents/`, `Export/`
  and the kit's script names stay forbidden everywhere.
- 2026-12-01, WP9: a config with no app says what to do in each mode. In Prototype mode
  `config.app()` and the status scan say to run `npx uxagent stack-setup`.

- 2026-12-01, WP4: where each supported agent reads skills and instructions, checked
  against each tool's own documentation on 2026-12-01.
  Claude Code (code.claude.com/docs/en/skills, /memory): project skills only from
  `.claude/skills/<name>/SKILL.md`; it reads `AGENTS.md` itself only when the repo has no
  `CLAUDE.md` (v2.1.277 or later), and a `CLAUDE.md` that imports `@AGENTS.md` works in
  every version.
  Cursor (cursor.com/docs/context/skills, which now redirects to
  docs.grok.com/build/agents-window/skills and /rules, under the name "Grok Build"):
  `.agents/skills/` and `.cursor/skills/`, and for compatibility `.claude/skills/` and
  `.codex/skills/`; rules are `.cursor/rules/*.mdc`; it reads `AGENTS.md` at the root.
  Forum reports from early 2026 say older builds missed `.agents/skills/`.
  GitHub Copilot (docs.github.com, "About agent skills" and "Adding repository custom
  instructions"): `.github/skills`, `.claude/skills`, and `.agents/skills`; instructions
  from `.github/copilot-instructions.md` and `AGENTS.md`.
  Gemini CLI (geminicli.com/docs/cli/skills, /gemini-md): `.gemini/skills/` or its alias
  `.agents/skills/`; `GEMINI.md` by default, `AGENTS.md` only when `context.fileName`
  lists it; `GEMINI.md` can import a file with `@./file.md`.
  So three of the four read the generic folder `.agents/skills/`, and Claude Code does not.
- 2026-12-01, WP4: stubs are written to `.claude/skills/` for Claude Code, `.cursor/skills/`
  for Cursor, and `.agents/skills/` for Copilot and Gemini (one folder serves both). Cursor
  keeps its own folder because it works on every Cursor version and adds no top-level
  folder (`.cursor/` is there for the rules). `.github/skills/` and `.gemini/skills/` are
  not written: both tools document `.agents/skills/` as an equal location, and two more
  folders of identical stubs would be clutter. The cost: a tool that reads several of
  these folders (Cursor reads all three, Copilot two) sees the same skill name more than
  once, with identical content. The table is `SKILL_DIRS` in `src/setup/desired.mjs`; a
  folder is one line to add. A project's own skill of the same name wins in each folder
  separately.
- 2026-12-01, WP4: the entry files stay (`CLAUDE.md`, `GEMINI.md`,
  `.github/copilot-instructions.md`), because none of the three tools is sure to read
  `AGENTS.md` in every setup. `GEMINI.md` now imports it with `@./AGENTS.md`, as
  `CLAUDE.md` does with `@AGENTS.md`, so the routing table is loaded and not just linked.
- 2026-12-01, WP4: context, reference docs, and prompts are copied whole, whatever the
  modules. Modules and opt-outs decide skills, scripts, stubs, routing rows, and Cursor
  rules. Reason: the docs link to each other, and the setup skill compares a project with
  the workflow docs while that module is off. A skill of a module that is off is not in
  `.uxagent/skills/`; the setup skill reads the package's copy for that comparison.
- 2026-12-01, WP4: the lock (`.uxagent/lock.json`, `"lock": 1`). `copied` maps each copied
  file to `{ "ref": <git blob id of the reference copy it was written from> }`, plus
  `"state": "adapted"` when declared. `generated` maps each stub, Cursor rule, and entry
  file setup created to `{ "ref": <git blob id of the text setup wrote> }`. `blocks` and
  `seeded` are lists, as before. One line per file. The id is what `git hash-object`
  gives, so once a project has committed its copies, `git cat-file -p <ref>` returns the
  merge base with no other bookkeeping. `stock` and `edited` are not stored: they are
  worked out on each run by comparing the file with `ref` (`classify()` in
  `src/setup/lock.mjs`). A file left alone keeps its old `ref`.
- 2026-12-01, WP4: a recorded file that is no longer wanted is deleted when untouched; one
  that was changed is kept, reported once, and dropped from the lock, so it is the
  project's from then on. A file found at a copied or generated path that the lock does
  not record is never written, by an update or by any reset. A lost lock is rebuilt from
  the files that still match their reference copies.
- 2026-12-01, WP4: `setup --check` exits 1 only when a run would write, delete, or record
  something. Files left alone and packages that are not installed are reported and do not
  change the exit code: a project that took a file over must still get a green check.
  With no install at all it exits 1.
- 2026-12-01, WP4: every question is asked before anything is written. With no terminal,
  setup plans as far as it can, lists every open question together with its flag, and
  exits 3 having changed nothing, so one rerun can carry all the answers. The answer
  flags are `--mode`, `--packages <add|skip>`, `--design-system <folder>`,
  `--kit <migrate|keep>`, and `--yes`. `--mode` on a project that is already set up is
  ignored with a note. `init`'s `--agents`, `--source`, `--no-install`, and `--force` are
  gone: the config is edited and setup run again.
- 2026-12-01, WP4: the asking helper is a second module scripts may import from the
  package, `uxagent/ask` (`src/cli/ask.mjs`), beside `uxagent/config`. 3.7 said "nothing
  else from the package", but a script copied into a project cannot share a helper any
  other way, and every script must ask the same way. `uxagent/config` also exports
  `initialApp`, so a script can record an app with `updateConfig()`.
- 2026-12-01, WP4: the launcher reads its commands from the manifest. A skill's `command`
  runs `scripts/<skill name>/index.mjs`; `summary` is its line in `npx uxagent --help`;
  `requires` lists the packages its script imports, each pinned to the version in this
  package's `devDependencies`. A package that adds a script edits the manifest and adds
  the folder; `src/cli/` needs no change. The launcher checks `requires` (and, for a
  project's copy, that `uxagent` itself is installed) before it loads a script, and exits
  2 with the missing packages and the command that adds them. The scripts are unchanged.
- 2026-12-01, WP4: the packages question is asked on every bare `setup` run while a
  package is missing; a "skip" is not remembered, because the validator stays broken
  until they are added. `uxagent` itself is on the list when the project does not have it.
  They are added with the project's package manager as exact versions (`-D -E`). An
  installed package with another major version gets a note, nothing more.
- 2026-12-01, WP4: `--reset <file>` and `--adapted <file>` take one or more paths relative
  to the project root (or to the current folder), each a file or a folder. `--reset`
  takes any copied or generated file; `--adapted` takes copied files only. A path that is
  not one stops the command with exit 2 and nothing changed. `--adapted` keeps the
  recorded `ref`; `--reset <file>` clears the mark. `--reset` with no file asks with
  `--yes` only when it would overwrite a changed file.
- 2026-12-01, WP4: a bare `setup` run also adds the status file's rows (the old
  `setup --sync`), and `--status` is the read-only report. Both read the project's copy of
  the checklist once it is there.
- 2026-12-01, WP4: the `uxagent/stylelint` export is gone; an editor config imports the
  project's copy, `.uxagent/scripts/design-validator/editor-config.mjs`. The package's
  main export no longer re-exports `validate`: it would load Stylelint, which the package
  no longer depends on, and it would run the package's copy.
- 2026-12-01, WP4: the Prototype answer, and "migrate" in an old kit workspace, print
  that they are not built yet and exit 1 with nothing written. WP9 replaces both.
- 2026-12-01, WP5: what "a clean working tree" means for an update. Setup checks only the
  files the run would change in place (replace, merge into, delete, or rewrite its section
  of), after planning and before asking or writing. (a) A file about to be merged must be
  in git exactly as it is: tracked, nothing modified or staged, and the last commit's
  copy identical to the file on disk (compared by content, so a file git was told to stop
  watching does not pass). Untracked and ignored count as not committed. (b) When the lock's version differs from the installed one, every
  tracked file the run changes must be unmodified as well, so `git diff` shows the upgrade
  alone. It stops with exit 2, having changed nothing, and names each file. The whole tree
  is not required to be clean, because the standard flows start dirty: the skill edits the
  config and reruns setup, and a first session reruns setup before the first commit. Those
  runs replace only what setup itself wrote. A first install and `--reset` are not
  checked; `--check` never stops and adds a note instead.
- 2026-12-01, WP5: with no git repository (or no git), an update replaces untouched files
  and merges nothing, because nothing could undo a merge. An edited file is left alone
  with the reason and with what changed upstream.
- 2026-12-01, WP5: the two thresholds are `MIN_REMAINING = 0.5` and `MAX_CONFLICTS = 3`,
  beside `classify()` in `src/setup/lock.mjs`. "Remaining" is the share of the base's
  lines found in the file, wherever they are, counting only lines with a letter or digit
  and ignoring line endings. It needs no diff and is the same on every machine. Conflicts
  are counted by `git merge-file` on a merge tried in memory; with more than three,
  nothing is written. Three is what a person settles in one sitting; beyond that the file
  is a script that cannot run until someone untangles it.
- 2026-12-01, WP5: `.uxagent/base/<blob id>` holds the merge base of every copied file
  that is no longer identical to it. The git blob alone is not enough: after a merge the
  new base was never a file in the project, a shallow clone lacks old blobs, and a file
  edited before the first commit never had its base committed. Setup writes a base while
  it can still be had (from the package when the file is not behind, else from git),
  removes it when no file needs it, and treats one that fails its own hash as missing.
  `--adapted`, `--merged`, and `--reset <file>` keep the folder right for the files they
  name.
  Saving one is a change, so `setup --check` exits 1 for a file edited since the last
  run, until setup has run once. Still not covered: a file edited and then the package
  upgraded with no setup run in between, in a project that never committed the untouched
  file. That file takes the adapted path, and says why.
- 2026-12-01, WP5: `setup --merged <file>` is "I brought it across". It sets the file's
  recorded reference to the one the package ships now and saves that as its base. It
  keeps a declared `adapted`. It does not read the file for proof and says so. It refuses
  a file that still has conflict markers, and does nothing for an untouched one. A
  conflict needs no command: the merge already recorded the new reference, and setup sees
  when the markers are gone.
- 2026-12-01, WP5: conflict markers are labelled `your version` and `uxagent <version>`.
  Setup recognizes its own markers by those labels, reports the file on every run, exits 1
  from `setup` and `setup --check` while they are there, and does not merge into the file
  again. The launcher says so when a project's script does not parse.
- 2026-12-01, WP5: a recorded copied file that is missing is put back, as before, and the
  report now says it was missing. A file whose only difference is line endings counts as
  untouched and keeps its line endings when replaced; a merge keeps the file's line
  endings.
- 2026-12-01, WP5: the report shows up to 40 lines of each upstream diff and the
  `git diff --no-index` command for the rest. `--check` repeats it until `--merged`.
- 2026-12-01, coordinator: exit code 3 is reserved for "a decision is needed" (3.6).
  `design-export` used 3 for "nothing to export yet"; it now exits 2 for that.
- 2026-12-01, coordinator: docs outside WP7's files that still named the removed export
  subcommands were corrected in the WP3 merge.
- 2026-12-01, WP11: the editor script lives in `scripts/uxagent-editor-setup/`, not
  `scripts/editor-setup/`: the launcher and the docs check name a script folder after its
  skill (`uxagent-editor-setup`); the command is `editor-setup`.
- 2026-12-01, WP11: `design-add-components` reuses the validator's scan by running
  `design-validator --components-json` (through the launcher, so the project's copy runs)
  and reading its JSON. The flag runs only the component checks, writes no backlog, and
  takes `--app`. The report: the registry path, the allowlist, the unregistered
  components, and the packages with their components and files. The script declares no
  `requires`; the launcher checks the validator's packages when the script runs it. The
  script's own registry code only reads the table to find where a row goes.
- 2026-12-01, WP11: `design-add-components` writes only what a flag or an answer names:
  `--components <all|none|Name,Name>` (a name or a file path), `--packages <all|none|name,name>`
  (a family such as `@radix-ui/*`, which is proposed when two packages of one scope are
  rendered, or one package of it), `--all`, `--dry-run`, `--app`. With no terminal it
  prints the proposals and exits 3. A name the registry already lists, or a package the
  allowlist already covers, is not an error, so the same command can be run twice.
- 2026-12-01, WP11: a new registry row has the component name, `` `<Figma node link>` ``
  (the registry's own placeholder), and the code path from the project root; every other
  column is empty. The template's `<Name>` placeholder row is removed once a real row is
  added. Rows go after the last row of the first table with a Component and a Code column;
  a registry with no such table is left alone (exit 2), and a missing registry is created.
  Line endings and everything else in the file are kept. Reason: a Story id and a Code
  Connect status can't be known from code, and the catalog rules say not to guess.
- 2026-12-01, WP11: new checklist item `ds-components` (module `validator`, optional,
  needs `ds-validator`) for registering the components a project already has.
- 2026-12-01, WP11: `editor-setup` writes `.vscode/extensions.json` and
  `.vscode/settings.json` by inserting text into the JSON-with-comments files, never by
  rewriting them: comments, order, and spacing stay, nothing is removed, and a setting the
  file already has is left as it is (with a note when it differs). A file that is not
  valid JSON is left untouched with the reason, and the exit code is 1. It sets
  `stylelint.validate` (a language id per file type found), turns off the editor's own CSS
  checks, and sets `stylelint.configFile` to a plain root-relative path (the extension
  does not document variables for that setting; tooling.md says to test a path). With a
  Stylelint config file at the root it writes `stylelint.editor.config.mjs`, which imports
  the validator's editor config and extends that file; without one it points at the
  editor config directly. It never overwrites an existing file of that name. It sets no
  formatter and no format-on-save: the skill asks about those. `--editor` takes `vscode`
  or `cursor` (same files); any other editor is the skill's job.
- 2026-12-01, WP11: `test/cli/launcher.test.mjs` lists every command; it now includes
  `design-add-components` and `editor-setup`. Other packages that add a command change the
  same line.

- 2026-12-01, WP10: Code Connect and the Figma MCP server, checked against Figma's own
  docs on 2026-12-01 (developers.figma.com/docs/code-connect/ and its quickstart, config
  file, template files, template API, CLI reference, and CI/CD pages;
  developers.figma.com/docs/figma-mcp-server/ and its tools page). Template files
  (`.figma.ts`/`.figma.js`, a `// url=` comment, `figma.code` and `getEnum`/`getBoolean`/
  `getString`/`getInstanceSwap`) are the recommended way for every stack and "the only
  actively maintained" one; the React, HTML, SwiftUI, and Compose parsers are legacy and
  lost support on 17 August 2026. `parser` in `figma.config.json` is optional; `label` is
  free text and `language` sets highlighting (`jsx`, `tsx`, `html`, `swift`, `kotlin`, …).
  The CLI has `parse`, `preview`, `publish [--dry-run]`, `unpublish`, `create <node url>`
  (needs a token), and `migrate`. Plans: a Dev or Full seat on Professional, Organization,
  or Enterprise; Professional allows one active library and one active framework.
  Tokens need the scopes Code Connect: Write and File content: Read; CI publishing is
  recommended with a plan access token. **`tooling.md` said "Organization or Enterprise
  plan" and listed the parsers as the setup by stack; both are corrected.** MCP: the
  remote server (`https://mcp.figma.com/mcp`) is recommended; components and variants
  are read with `get_design_context`, `get_metadata`, and `get_context_for_code_connect`
  (remote only); styles with `get_variable_defs` (styles a selection uses),
  `search_design_system`, and `use_figma` (Plugin API, so every local style with its
  bound variables; remote only).
- 2026-12-01, WP10: `figma-connect` writes template files only, `.figma.ts` when the app
  records TypeScript or has a `tsconfig.json`, else `.figma.js`, next to the component,
  named after its registry row. The scaffold comes from the registry row and its property
  mapping (one `getEnum` per mapping line; a mapping whose Figma and code value counts
  differ becomes a `getString` with a TODO), so it needs no token, unlike `figma connect
  create`. It never overwrites a file, installs a package, edits `figma.config.json`, or
  publishes; setup gaps are reported as `todo` lines for the skill to fix. Exit codes: 0
  done, 1 the named component cannot be scaffolded (no Figma node link, no code, or a
  missing file) or `connect` failed, 2 could not run (no config, unknown component or
  app, `--connect` with several apps and no `--app`). `figma: false` exits 0 with nothing
  to do. A component's app is the one whose folder holds its code path.
- 2026-12-01, WP10: the skill points `connect` at `npx figma connect parse
  --exit-on-unreadable-files` (local; the docs do not say it needs a token, and the skill
  tells the agent to check). `publish --dry-run` needs the network and a token, so it is
  no longer the suggested CI check.
- 2026-12-01, WP10: `design-catalog` took the script WP1 had marked for WP11. It only
  reports (exit 0; `--check` exits 1 while a registered component with code has no
  story). A component file follows the validator's rule (component extensions plus
  `validate.componentExtensions`, or `.jsx`/`.tsx`, PascalCase, `index` takes its folder's
  name); stories and `.figma.*` files are excluded. A story is `<Name>.stories.<ext>` (or
  the code file's own base name) in the same folder. It honours `validate.ignore`.
- 2026-12-01, WP10: the registry parser is copied into `scripts/figma-connect/` and
  `scripts/design-catalog/` (about 80 lines each), because a script may import only its own
  folder; the validator has its own smaller reader. A shared reader (for example a
  `uxagent/registry` export beside `uxagent/config`) would serve the validator, both
  scripts, and WP11's `design-add-components`; that is an interface change for the
  coordinator to decide.
- 2026-12-01, WP10: `design-system/tokens/styles.json` is `{ "styles": { "<name>": {
  "figma", "kind", "description", "properties": { "<css property>": "<token after the
  prefix>" }, "unbound": { "<css property>": "<value>" } } } }`; keys starting with `$` are
  allowed anywhere (for `$comment`). The name is lowercase words joined by dashes and is
  the class name after the namespace; `kind` is `text`, `effect`, `color`, or `grid`.
  Tokens are written after the prefix, as in the usage map, so a namespace change leaves
  the file alone. `unbound` records settings Figma fixes without a variable; they are not
  written to the class and the build notes each one. The file is not seeded; the skill
  creates it. It is resolved as `config.paths.styles` (added to `resolvePaths()` in
  `src/config/load.mjs`), so it moves with `paths.designSystem`.
  `design-system/supplemental/` keeps values that are not variables at all; its seeded
  README and the tokens README now say where compound styles go.
- 2026-12-01, WP10: the token build reads `styles.json` before it unpacks anything (a
  malformed file is exit 2 with nothing changed), treats a style naming a token the build
  did not write as an export problem (exit 1, nothing written), and appends the classes
  after the token blocks, under a comment naming the file: `.<namespace>-<name> { /*
  <Figma name> */ <property>: var(--<namespace>-<token>); … }`. Plain classes, not
  `:where()`, not mixins. The header and the alpha guard are unchanged (the guard reads
  only custom properties, so the classes never trip it). The manifest is unchanged.
- 2026-12-01, WP10: `style-partial` is an ordinary deviation in `DEVIATION_RULES`, run by
  Stylelint. For each rule block (direct declarations only, as `token-unpaired` does) and
  each style: when a declaration sets one of the style's *trigger* properties from the
  style's token, every other property of the style must be set from its token in the same
  block, or one finding is written on that declaration naming the missing properties and
  the class. A trigger is a property whose token no other style uses for that property, so
  a shared family token ties a block to no style. Detail: `` `--ds-type-body-size` in
  `font-size` belongs to style `body-md`, which also sets `font-family`, `line-height`.
  Use the class `.ds-body-md`. `` The validator reads only what the rule needs from the
  file and stops (exit 2) when it is not an object of styles with `properties`; the token
  script does the full check.
- 2026-12-01, WP10: new setup item `figma-styles` (figma, default, needs `figma-mcp` and
  `tokens-pipeline`). Existing item and stub ids are unchanged; `catalog-stories`,
  `figma-connect-setup`, and `figma-connect-core` name the scripts in their "Done when".
- 2026-12-01, WP10: what stays unscripted in the two MCP skills, and why. `figma-styles`:
  reading the styles needs Figma; a script could call Figma's REST API with a token, but
  that adds a credential and network step the MCP already covers, and guessing compounds
  from token names without Figma would defeat the point (Figma is what knows which
  variables belong together). Its checking and output are scripted (token build,
  validator). `figma-import`: building a component is judgment throughout; it uses
  `design-catalog`, the validator, and `figma-connect`.
- 2026-12-01, WP13: the registry is read by one module, `src/registry/registry.mjs`,
  exported as `uxagent/registry` and allowed to scripts beside `uxagent/config` and
  `uxagent/ask`. It only reads. `parseRegistry(text)` and `readRegistry(file)` return
  `{ tables, inventory, rows, placeholders, mappings, names, paths }`; `isRegistered` and
  `isFigmaNodeLink` go with it. The validator, `design-catalog`, `figma-connect`, and
  `design-add-components` use it; their own parsers are gone. Writing stays in
  `design-add-components`, which edits the file line by line from the reader's line numbers.
- 2026-12-01, WP13: an inventory table is a table (header row, then a delimiter row) whose
  header has a Component and a Code column. Every such table is read, so a registry split
  into several (core and project components, say) lists all its rows; new rows go after the
  last row of the first. Reason: the four readers disagreed (every table, every table with a
  Component column, the first with both), and reading all inventory tables is the only
  choice that never reports a listed component as unregistered and never adds it twice.
  A table with a Component column but no Code column (a do/don't table) is not inventory.
- 2026-12-01, WP13: the reader follows the Markdown the registry renders as: HTML comments
  (inline, multi-line, or never closed) and fenced code blocks hide what is in them; `\|`
  is a pipe inside a cell; a delimiter cell needs one dash, not three; in the Component cell
  a link counts by its text, in the other cells by its target, and an autolink
  (`<https://…>`) is a link, not a placeholder. A placeholder (`<…>`) in one code path drops
  that path only. Any row whose Component cell is a placeholder is a placeholder row, and
  `design-add-components` removes those from the table it adds to (not only `<Name>`).
- 2026-12-01, WP13: `readRegistry` returns null only when the file does not exist; any other
  read error is thrown. A registry that exists but cannot be read is not reported as missing.
- 2026-12-01, WP13: `design-add-components` keeps each line's own ending when it adds rows;
  new rows take the ending of the table's last row, and a file that ends without a newline
  still does.
- 2026-12-01, WP12: the counts are 13 skills and 10 commands (`agents/manifest.json`).
  Three skills have no script: `figma-import` and `figma-styles` need the Figma MCP
  server, and `uxagent-pr` is plain `git` and `gh`. The architecture doc states both and
  why.
- 2026-12-01, WP12: `docs/architecture.md` names four kinds of file setup writes: copied,
  generated, seeded, and marked blocks in files the project owns. A block is rewritten
  between its markers on every run, so it is its own kind rather than "generated".
- 2026-12-01, WP12: `docs/configuration.md` is the option reference, written for users so
  the owner can lift it into the README. `test/docs/configuration.mjs` (run by
  `npm run test:docs`) fails when a schema property, at any depth, is not named there in
  inline code, when a top-level option has no table row, or when a table row names an
  option the schema lacks.
- 2026-12-01, WP12: the schema takes `$` keys (`patternProperties`) at the top level and in
  `paths`, an app, `tokens`, and `validate`, where the loader already took them and a test
  said so; it also states the `agents` default. A test holds the schema's stated defaults
  to the loader's. The loader still ignores unknown keys under `figma` and does not check
  `skills`; the schema refuses both. Left as it is and reported.
- 2026-12-01, WP12: in Prototype mode the validator's "no app" line says to run
  `npx uxagent stack-setup`. `create-prototype` in a folder already set up names
  `stack-setup` only when that folder is a prototype workspace.
- 2026-12-01, WP12: `design-validator --help` exists (it was refused with exit 2), and every
  command's usage line is written `npx uxagent <command>`.
- 2026-12-01, WP12: removed as unused: `PLATFORM_TARGETS` (export), `cssName` (tokens),
  `referenceFor` and `MIRROR` (setup), and a `command` and `summary` copied onto the
  `design-catalog` Cursor rule in the manifest. The export's internal "nothing to export"
  marker is the code `"NOTHING_TO_EXPORT"`, not 3.

- 2026-12-01, owner: `design-tokens review` no longer compares with `main` by default. Its
  default scope is the uncommitted changes, or the last commit when the tree is clean;
  `--since <ref>`, `--full`, `--unchecked`, and file or folder names pick another. A
  review log, `.uxagent/token-review-log.json`, records per file the content that was
  checked, the day, and a fingerprint of what each token it used meant; `--mark` writes it
  and `--status` reads it. Reason: a spot check during a session is the common case, and
  the log keeps what was skipped from being lost.
- 2026-12-01, coordinator: for a file the log knows, a run lists what changed since that
  file's last check, not only what the scope's commits changed, so that `--mark` never
  records a file whose earlier changes went unreviewed. A file listed only in part and
  never checked in full is not recorded. A token's fingerprint covers its export entry and
  its usage-map group, not the guidelines: a guideline edit would otherwise put every file
  that uses a token it names back on the owed list.
---

## 8. Deferred work

Not part of this build. Do not start these.

- UX patterns and flows: the formats, and anything that enforces them.
- `ux-review` skill, and a UX issues backlog in `ux/`.
- `uxagent-review-branch`: a branch that hides work-in-progress features from reviewers.
- Design-analysis skills that extract implicit choices from designs.
- Non-Node codebases.
- What happens to the separate `prototyping-kit` repo.

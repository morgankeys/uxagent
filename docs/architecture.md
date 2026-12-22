# How uxagent is built

For people and agents working on the uxagent package itself. Read this before changing
anything. The options of `.uxagent/config.json` are in [`configuration.md`](configuration.md).

uxagent is an npm package that installs design-system guardrails and agent skills into a
repo: an existing codebase (Production mode) or a new prototype workspace (Prototype
mode). Three commands look after the installation itself: `npx uxagent setup` installs
it, checks it, resets it, and brings a project in line with the installed package;
`npx uxagent update` installs a newer package and runs setup; `npx uxagent customize`
makes a skill or a script the project's own. Each has a skill of the same name.

## Words

- **The package:** this repo, as published to npm.
- **The project:** a repo that has uxagent installed. Never "the prototype" or "the kit";
  a project may be a long-lived production codebase.
- **The library:** `.uxagent/.library/` in a project: the package's skills and docs, as
  setup wrote them there. uxagent's zone.
- **A customization:** the project's own version of a skill or a script, in
  `.uxagent/customizations/`. The project's zone.
- **App:** one codebase in the project that uses the design system: an entry under `apps`
  in `.uxagent/config.json`, with a `name`, a `path`, a `stack`, and its `commands`.
- **Role:** one of an app's commands, named by what it does (`dev`, `build`, `lint`,
  `check`, `stories`, `stories-build`, `connect`). Generating tokens and validating are
  not roles: they are `npx uxagent design-tokens` and `npx uxagent design-validator` in
  every project.

## Two zones, and scripts in the package

What a project gets from uxagent is in three places, each with one owner.

- **Scripts run from the installed package.** `npx uxagent <command>` runs
  `scripts/<skill name>/` inside `node_modules/uxagent/`. Nothing is copied, so
  installing a new uxagent updates every script at once.
- **`.uxagent/.library/` is uxagent's.** Setup writes the package's skills and docs
  there, because agents read files in the repo, not in `node_modules/`. Setup rewrites it
  on every update and asks nothing. Nobody edits it: an edited file there stops setup
  until the project keeps the edit by customizing the skill, or drops it with a reset.
- **`.uxagent/customizations/` is the project's.** Setup never writes, resets, or removes
  anything in it. It holds the project's own version of any skill
  (`skills/<name>/`) or script (`scripts/<name>/`) it has customized, and the docs the
  project adds (`context/` for what it has learned, `reference/`, `prompts/`).

Only skills and scripts can be customized. Docs are added to, not edited. A skill or a
script is customized when its folder exists in `customizations/`; nothing else records
it, in the lock or anywhere. The launcher runs a customized script in place of the
package's, and setup points the stubs, the `AGENTS.md` routing table, and its own
checklist lookup at a customized skill, and turns each of that skill's files in the
library into a one-line pointer, so a link to it from another doc still leads somewhere.

**Nothing is merged.** uxagent's later changes do not reach a customization. The package
ships a change log (`changes/`, one file per release) that records what changed in every
skill and script. After an update, setup names each customization uxagent changed its own
version of, `customize <path> --changes` shows the changes from the log, and the project
brings across what it wants by hand. No older version of anything is kept in a project,
there are no states or thresholds, no conflict markers, and an update never waits for a
commit. The git history of a customized folder is the record of what the project changed.

**An update takes two steps:** install the new package, then run setup. Between them the
scripts are new and the library is old. Every command but `setup` and `update` says so
(`src/cli/notice.mjs`), and `setup --check` exits 1 until setup has run.

## The package

```
bin/uxagent.mjs             entry: runs the launcher
src/cli/index.mjs           the launcher: the built-in commands, and each skill's script from the package or from customizations/
src/cli/ask.mjs             how a command asks for a decision (exported as uxagent/ask)
src/cli/notice.mjs          the notice that the package is newer than the project's skills and docs
src/config/defaults.mjs     modes, modules, roles, stack facts, default paths, the config setup writes
src/config/load.mjs         loadConfig(): the only reader of .uxagent/config.json (exported as uxagent/config)
src/registry/registry.mjs   the only reader of the component registry (exported as uxagent/registry)
src/setup/                  setup, update, and customize; they always run from the package
  index.mjs                 the setup command: options, questions, and what a run prints
  update.mjs                the update command: install the newest package, then run its setup
  customize.mjs             the customize command: make, list, --changes, --compare, --take, --remove
  changes.mjs               the change log: reading it, writing an entry, and checking the current one
  detect.mjs                what a first run finds: a bare folder, a codebase, an old prototyping-kit
  desired.mjs               what setup wants in a project: the library, generated files, blocks, seeds
  plan.mjs                  plan() works out every change; apply() writes it; --reset; the report
  lock.mjs                  the lock file
  git.mjs                   whether a folder is in a git repository
  packages.mjs              the packages scripts need, the project's package manager, and adding them
  prototype.mjs             Prototype mode's first run: collisions, the first commit, the old kit's steps
  status.mjs                the setup checklist, the status file, and setup --status
  reference.mjs             where the package is, its version, what it ships, blob hashes, the two zones
  starters.mjs              starter design systems: listing them, the question, applying one's settings
  starter-checks.mjs        the files around a starter's default stack: what setup --check reads, what --starter-config add writes
src/index.mjs               the package's main export: the config loader
scripts/<skill name>/       one script per skill that has one; index.mjs exports cli
agents/                     what agents in a project read
  manifest.json             every skill, routing row, and Cursor rule, with its module
  README.md                 the index of what is here (not written into a project)
  skills/<name>/SKILL.md    one folder per skill; checklist.md is in skills/uxagent-setup/
  context/  reference/  prompts/
changes/<version>.json      the change log: what changed in each skill and script in that release
CHANGELOG.md                what changed in each release, for people; shipped, and written by hand
templates/                  what setup seeds or renders
  design-system/  ux/       seeded into the two content folders
  uxagent/                  seeded into .uxagent/ (the README of customizations/context/)
  prototype/                seeded into a prototype workspace's root: ARCHITECTURE.md, README.md, Code/README.md
  github/                   the pull request template (workflow module) and the CI workflow (ci module)
  agents-block.md           the uxagent block in AGENTS.md
  cursor/rules/             Cursor rule templates
starters/<name>/            a starter design system, described by its starter.json (see "Starters")
  seeds/                    its files, mirroring project paths; seeded in place of setup's own
  stacks/react/             the default stack: stack.json, the component files, templates
  stacks/generic/           the none stack: a description of each component
  figma/                    the starter's .fig, kept in the repo but left out of the package (setup downloads it)
  LICENSES.md               the third-party notices for what the starter copies; shipped
schema/config.schema.json   the JSON schema of .uxagent/config.json
tools/changes.mjs           npm run changes: writes the change-log entry for a release (not shipped)
tools/refresh-shadcn.mjs    npm run refresh-shadcn: the shadcn starter's pinned components and descriptions (not shipped)
tools/tailwind-figma.mjs    writes scripts/design-tokens/tailwind-figma.json from tools/tailwind-figma/Tailwind.tokens.json (not shipped)
test/<area>/                node --test suites, one folder per area
test/docs/                  the doc checks (npm run test:docs)
docs/                       for people working on the package; not shipped
```

The four folders under `agents/` are mirrored exactly in the library (`agents/skills/x`
becomes `.uxagent/.library/skills/x`), so a relative link between two packaged files
resolves in both places. `agents/README.md` and `agents/manifest.json` are not written
into a project.

### Code conventions

- ES modules, Node 22.22 or later, no build step, and no runtime dependencies. Stylelint
  and the PostCSS packages are dev dependencies here, for the tests, and optional peer
  dependencies: a project owns them (see "The script contract").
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
.uxagent/                   what uxagent reads and records; it does not move
  config.json               the one config file
  lock.json                 what setup wrote, and at which uxagent version
  token-review-log.json     which files' token uses were reviewed; written by design-tokens review --mark
  setup-status.md           setup progress: rows added by setup, filled in by /uxagent-setup
  .library/                 uxagent's zone: written by setup, rewritten on every update, never edited
    skills/<name>/          every skill that is on (a pointer file for one the project customized)
    context/  reference/  prompts/    the docs, written whole whatever the modules
  customizations/           the project's zone: setup never writes here
    skills/<name>/          the project's own version of a skill
    scripts/<name>/         the project's own version of a script
    context/                conventions this project has learned
    reference/  prompts/    docs the project adds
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
.claude/skills/  .agents/skills/                         a stub per skill, pointing into .uxagent/
.cursor/rules/ux-<name>.mdc                              Cursor rules
.gitignore                  a marked uxagent section
node_modules/uxagent/       the launcher, setup, update, customize, every script, and the change log
```

Skill stubs go where each agent tool reads skills (`SKILL_DIRS` in `src/setup/desired.mjs`):
`.claude/skills/` for Claude Code, and `.agents/skills/` for Cursor, Copilot, Gemini, and
Antigravity, which share it. Cursor also reads `.cursor/skills/`, and gets no stubs there:
it would list every skill twice. A stub points at the skill in `.uxagent/.library/`, or in
`.uxagent/customizations/` when the project has customized it, never into
`node_modules/`. Only the tools listed under `agents` in the config get stubs, rules, and
entry files; `AGENTS.md` is always written.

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
| **Library** | `.uxagent/.library/skills/*`, `.uxagent/.library/context/*` | uxagent | Replaces it whenever uxagent's version changes. Edited here: stops before changing anything, names the file, and says how to keep the edit (customize the skill) or drop it (`--reset`). |
| **Generated** | skill stubs, Cursor rules, the entry files setup created | uxagent | Rewrites it from the config while untouched. Changed by a person: leaves it and says so. |
| **Seeded** | `.uxagent/config.json`, `design-system/README.md`, `design-system/guidelines/*`, the files in `ux/`, the README in `.uxagent/customizations/context/`, the Prototype mode root files | the project | Nothing, ever. Written once when absent and never seeded before, so a seed the project deleted stays deleted and a seed a later version adds still arrives. The one exception is the config when a person runs `setup --starter <name>` in a project with no design system yet: setup adds the starter's settings to it (see "Starters"). |
| **Marked block** | the uxagent block in `AGENTS.md`, the section in `.gitignore`, a pointer to `AGENTS.md` in an agent entry file the project already had | the project, outside the markers | Rewrites the text between `uxagent:start` and `uxagent:end` on every run. Text outside the markers is never touched. |

These promises hold for every kind:

- Setup never writes outside the project root, and never through a link that leaves it:
  a path that is, or goes through, such a link stops the run before anything changes.
- A marker that lost its partner (`uxagent:start` with no `uxagent:end`, or the reverse)
  stops the run too: with one astray, setup cannot tell its section from the project's
  text. `--check` reports it.
- A file with CRLF line endings is compared as if it had LF, and a rewritten section
  keeps the file's own endings.
- Setup never writes, resets, or removes anything in `.uxagent/customizations/`, apart
  from seeding the one README there on a first run.
- A file at a library or generated path that uxagent did not write is never touched, by
  an update or by any reset. That is how a project's own skill of the same name wins; its
  routing row is dropped from the `AGENTS.md` block too.
- A recorded file that is no longer wanted (its skill opted out, its module or agent tool
  turned off, the package dropped it) is deleted when untouched. When it was changed, it is
  kept, reported once, and dropped from the lock: it is the project's from then on.

A fact about one project never goes in a package file. It goes in the config (mode,
paths, apps with their stack and commands, Figma links, modules, token and validator
settings), in `design-system/README.md` and `design-system/token-usage.json`, or in
`.uxagent/customizations/context/`.

## The lock and updates

`.uxagent/lock.json` (`src/setup/lock.mjs`) records the uxagent version that last ran
setup and, one line per file:

- `library`: each file setup wrote into `.uxagent/.library/`, with `ref`, the git blob id
  of the content it wrote;
- `generated`: each generated file, the same way;
- `blocks` and `seeded`: lists of paths.

A file whose content still has its `ref` is untouched (a difference in line endings alone
does not count), and that is the only thing setup decides about a file. Nothing about a
customization is in the lock.

A lock written before the library had its own folder records its files under `copied`.
Setup treats those as files it no longer installs: the untouched ones are removed, and
the rest are reported and left.

### An update

Setup, run with a newer package installed:

1. Replaces every library file whose content changed, removes the ones the package
   dropped, and rewrites the generated files and marked blocks. It asks nothing, and does
   not look at what is committed.
2. Stops first, having changed nothing, when a library file was edited here
   (`describeEdited()` in `src/setup/plan.mjs`).
3. Names each customized skill or script that uxagent changed its own version of since
   the version in the lock, with the command that shows the changes
   (`customizationReport()` in `src/setup/index.mjs`). This is a report: it never changes
   an exit code.

`npx uxagent update` (`src/setup/update.mjs`) asks npm which version the `latest` tag
points to, or `next` when the installed version is a pre-release, and stops when that
version is older than the installed one. It shows the install command for that exact
version, asks, runs it with the project's package manager, and then runs the setup of the
version it just installed, as a command. It belongs to the version being
replaced, so it leaves the report to the new version's setup.

### The change log

`changes/<version>.json` is shipped, one file per release (`src/setup/changes.mjs`):

- `state`: every skill and script in that release (`skills/<name>`, `scripts/<name>`),
  with a hash of its folder;
- `changed`: the ones that differ from the previous release. Each has `added`, `removed`,
  or `files`: every changed file with a unified diff.

`npm run changes` (`tools/changes.mjs`) writes the entry for the version in
`package.json`. It finds the previous release among the entries, compares hashes, and
reads the old files from that release's git tag, `v<version>`, to make the diffs. So
**every release is tagged `v<version>`**, and the entry is written again after the last
change to a skill or script, before the release is packed. For the first release there is
nothing to compare with, and `changed` is empty.

`npm test` fails when the entry for the current version is missing, or was written before
the last edit to a skill or script (its hashes no longer match). The check needs no git.
When it fails, run `npm run changes` and commit the file.

How a release is tagged, staged on npm, and approved is in [`releasing.md`](releasing.md).

### The update notice

Every command but `setup` and `update` prints one line on stderr when the lock's uxagent
version is not the installed one (`src/cli/notice.mjs`): the package is newer than the
project's skills and docs, and `npx uxagent setup` finishes the update. It never throws.

## The setup command

`npx uxagent setup` is the only installer, and it always runs from the package
(`src/setup/index.mjs`).
`plan()` in `src/setup/plan.mjs` compares what `desired()` wants with the project and the
lock, and `apply()` writes the difference. Every question is asked before anything is
written. `setup --check` is a plan that is reported and not applied.

### What a first run detects

| It finds | It does |
| --- | --- |
| `.uxagent/config.json` here or in a folder above | Brings that project in line with the installed package. `--mode` is ignored with a note. |
| An old prototyping-kit workspace (`Agents/skills` and `Docs/Design system`) | Asks `--kit <migrate\|keep>`. `migrate` prints the steps to move the kit into a new prototype workspace by hand and exits 1 with nothing changed. `keep` treats the folder as an existing codebase and leaves the kit's files alone. |
| An existing codebase (a source folder, a manifest of another language, or a `package.json` with a dependency other than uxagent) | Installs in Production mode around it. `--mode prototype` is refused. The app's path is `src`, `app`, or `lib`, whichever exists. When `design-system/` is in use, asks `--design-system <folder>`. |
| A bare folder | Asks `--mode <prototype\|production>`, then `--starter <name\|none>` (see "Starters" below). Prototype sets up a prototype workspace, refusing with a list of every collision when anything is where the workspace's own files go. |

Every bare run also adds rows to `.uxagent/setup-status.md` for checklist items it does not
have, and deals with missing packages:

- **The packages the scripts need.** Around a codebase (Production mode) setup asks before
  adding them (`--packages <add|skip>`). A prototype workspace gets them without a
  question, on every run while one is missing; `--packages skip` leaves them out.
- **uxagent itself.** When it is not installed in the project (a bare `npx uxagent`, or a
  global install), setup says it will add it as a dev dependency, shows the command, and
  asks with the same flag. `skip` stops the run with nothing changed and prints the
  command: a project needs its own uxagent, so that its commands run the version that
  wrote its library.

On a first run in Production mode, in a folder that is not in a git repository, setup
offers to start one (`--git <init|skip>`). `init` runs `git init` and commits nothing.
Prototype mode starts the repository and makes the first commit without asking. That
commit holds the workspace's own folders whole (`.uxagent/`, the two content folders, and
the prototypes folder, each empty or absent before the run), so a starter's built tokens
and its Figma file are in it.

The package manager is told by the nearest lockfile, from the project up to the root of
its git repository (`packageManager()` in `src/setup/packages.mjs`), so a project inside
a pnpm, Yarn, or Bun workspace is not given npm. At the root of a pnpm or Yarn 1
workspace the command carries `-w` or `-W`. On Windows the package manager is run through
the shell (`runCommand()`). A project on Yarn Plug'n'Play has no `node_modules`, so setup
stops and says to set `nodeLinker: node-modules`.

### Options

| Invocation | Does |
| --- | --- |
| `setup` | Detects the situation, then installs, or brings the project in line with the installed package |
| `setup --check` | Reports what a run would change, and the gaps in the config around a starter's default stack. Changes nothing |
| `setup --status` | Shows setup progress against the checklist. Changes nothing |
| `setup --reset <file>...` | Puts library or generated files, or folders of them, back as uxagent writes them |
| `setup --reset` | Puts every library and generated file back; leaves the config, the status file, `customizations/`, `ux/`, and `design-system/` alone; lists what it will overwrite and asks |
| `setup --starter-config add` | Writes the missing files around a starter's default stack, from the starter. Never changes a file that exists |
| `setup --mode <prototype\|production>` | Answers the mode question |
| `setup --packages <add\|skip>` | Answers the packages question, and the one about uxagent itself. Asked on every run while a package is missing |
| `setup --git <init\|skip>` | Answers whether to start a git repository, on a first run in Production mode |
| `setup --design-system <folder>` | Answers where the design-system sources go. Refused in Prototype mode |
| `setup --kit <migrate\|keep>` | Answers the old-kit question |
| `setup --starter <name\|none>` | Answers the starter question, or applies a starter to a project that has no design system yet |
| `setup --starter-stack <default\|none>` | Answers how the starter's components get into code, for a starter that offers the choice |
| `setup --yes` | Confirms `--reset` |
| `setup --help` | Lists the options |

`UXAGENT_PACKAGE` names where to install uxagent itself from (a tarball, a folder, or a git
URL) when it is not the npm registry.

### Starters

A starter is a design system setup can copy into a project that has none: its settings,
its docs and tokens, its Figma file, and its components. It is a one-time scaffold.
The spec is [`specs/starters.md`](specs/starters.md); the code is `src/setup/starters.mjs`
and `src/setup/starter-checks.mjs`.

- **The question.** On a first run in a bare folder, in both modes, setup asks
  `--starter <name|none>` after the mode, with no default. The choices are the folders in
  `starters/` that have a `starter.json`, so a new starter is a new folder, its tests,
  and no change to setup. In an existing codebase it is not asked, but `--starter` works
  there all the same.
- **`starter.json`** has `name` (its folder), `title`, `summary`, and optionally `config`
  (settings filled in under the config's own keys), `seeds` (a folder of files that
  mirrors project paths, written with the default layout), and `figma` (its Figma file and
  checksum). Setup checks each one, and stops with what is wrong.
- **Applying one** fills its `config` into the config, records
  `"starter": { "name", "version" }`, and seeds its files with the rest of the seeds. A
  starter's file takes the place of setup's own seed at the same path
  (`design-system/README.md`). A file that is already there is left alone and reported:
  the project's version wins, and `/uxagent-setup` offers to reconcile the two. A config
  value the project had set is kept, and reported; a list is added to. A doc among the
  seeds can differ by stack: lines between `<!-- if:components -->` and `<!-- endif -->`
  are written unless the stack is `none`, which gets those after `<!-- else -->`.
- **Its tokens and Figma file**, on the same run. Token exports among the seeds
  (`design-system/tokens/*.zip`) are built into the token stylesheet with the package's
  own `design-tokens` script, when this run seeded one and the stylesheet isn't there
  yet; a failure is reported with the command to run, and nothing else stops. The Figma
  file is downloaded from `raw.githubusercontent.com` at the installed version's tag
  (`v<version>`, from `repository` in package.json) into `design-system/figma/`. It is
  written only when it matches `figma.sha256`, never over a file that is there, and only
  on the run that applies the starter. When the download fails (offline, a proxy, a
  version with no tag yet), setup carries on and prints the address to get it by hand.
  Tests pass `fetch` in through `cli`'s `io`, so they never use the network.
- **The stack** (`--starter-stack`), asked next when the starter has `stacks`, says how
  its components get into code, and is recorded as `starter.stack`. A stack's `config`
  takes the place of the starter's own settings (`none` sets `tokens.engine` back to
  `null`), and its `seeds` are added to the starter's.
  - `none`: the stack's seeds, a description of each component in
    `design-system/components/`, and a registry row for each, with no code.
  - `default`, in Production mode: the stack's `react` folder. Its `files/` mirror a
    shadcn app (`src/…` goes into the app's `path`, the rest beside it), its
    `templates/` are rendered (`components.json`, and the global stylesheet, which loads
    the theme once `theme.css` exists), and the registry gets a row for each component
    with its file. The global stylesheet goes under `validate.globalStylesheets`, and the
    app is recorded as TypeScript styled with Tailwind. Setup prints the install command
    for the packages in `stack.json` and doesn't run it: a bare folder has no framework
    yet.
  - `default`, afterwards: `setup --check` checks the config around the components
    (`src/setup/starter-checks.mjs`): `components.json`, the global stylesheet (Tailwind,
    `tw-animate-css`, the starter's supplemental styles, the theme's import, the dark
    variant), the supplemental stylesheet itself, `theme.css` and its generated header, `src/lib/utils.ts` exporting `cn`, the `@` alias in `tsconfig.json`,
    `tsconfig.app.json`, and Vite's config, Tailwind's Vite plugin, the packages in
    `stack.json`, and `tokens.engine`. In a prototype workspace each prototype is checked,
    one that isn't React for Tailwind only. Each gap is printed with the line that closes
    it. The files are the project's, so a gap never fails the check and no file that
    exists is changed. A theme that isn't generated yet, or an app with no `package.json`,
    is "still to come", not a gap. Setup offers to write the missing ones
    (`components.json`, the global stylesheet, `src/lib/utils.ts`, `tsconfig.json`, Vite's
    config) from the starter's files and templates; `setup --starter-config add` does, and
    nothing else.
  - `default`, in Prototype mode: only the registry rows. `stack-setup` reads
    `starter.stack` and gives every prototype it adds Tailwind and the fonts (`styling`
    in `stack.json`), the stylesheet, the Vite config
    (`templates/vite.config.<stack>.ts`), and a starter page written in Tailwind classes;
    a React one also gets the files, `components.json`, the `@` alias, and every package
    in `stack.json`, and each component's file is added to the Code cell of its registry
    row (`scripts/uxagent-stack-setup/registry.mjs`). A row the project changed is left
    and named, and `--remove` takes the paths out again. It reads the starter's folder as
    data, from the installed package.

  The shadcn starter's `stacks/` is written by `npm run refresh-shadcn`
  (`tools/refresh-shadcn.mjs`) from shadcn's repository at the commit pinned in
  `stack.json`: the components unchanged but for their `@/registry/…` imports, which
  become the CLI's default aliases, the packages they import at their newest versions,
  and a description of each read from its code.
- **Once.** The starter's files are planned only on the run that applies it, so a later
  run or an update never writes them again, and a starter file the project deleted stays
  deleted. `--starter` is refused (exit 2, nothing changed) once the config records a
  starter, or once the design system has tokens (an export zip, or the token stylesheet).
  On a later run with neither, it is applied like on a first run, and the config is
  updated.

### Exit codes

| Code | `setup` | `setup --check` |
| --- | --- | --- |
| 0 | Done | Up to date. Packages not installed, and customizations uxagent changed, do not count |
| 1 | A library file was edited here (nothing changed), adding uxagent itself was declined (nothing changed), adding packages failed, the old kit was answered `migrate`, or Prototype mode was refused (code here, or a collision) | Something would change, a library file was edited here, the installed package is not the version in the lock, or uxagent is not set up |
| 2 | Nothing changed: a bad option or answer, a config the loader refuses, or a path that setup does not write | |
| 3 | A question needs an answer and there is no terminal. Nothing changed | |

### The customize command

`npx uxagent customize` (`src/setup/customize.mjs`) runs from the package and uses
setup's plan.

| Invocation | Does |
| --- | --- |
| `customize` | Lists the customizations, and marks the ones the installed release changed (its change-log entry names them) |
| `customize scripts/<name>` | Copies the script's folder into `customizations/scripts/<name>/` |
| `customize skills/<name>` | Copies the skill's folder into `customizations/skills/<name>/` with its relative links rewritten to reach the library (`relink()`), then applies setup's plan so the library's files of that skill become pointers and the stubs and routing table follow. An edit that was made in the library is what the new version starts with |
| `customize <path> --changes [--since <version>]` | Shows the change log's entries for it: by default what the installed release changed |
| `customize <path> --compare` | Shows the project's version against uxagent's current one. A skill's rewritten links are not a difference |
| `customize <path> --take <file>` | Replaces one file with uxagent's current version. Asks (`--yes`) |
| `customize <path> --remove` | Deletes the project's version. For a skill, setup's plan writes the full skill back. Asks (`--yes`) |

A skill and its script are customized separately. `setup`, `update`, and `customize`
have no script and cannot be customized; their skills can. Customizing or removing the
validator's script changes where the editor's Stylelint config is, so the command says to
run `npx uxagent editor-setup` again, which corrects the path it wrote.

## Asking

A command never blocks an agent on a prompt. When a decision is needed and stdin is a
terminal, it asks. When it is not, it prints each question with the flag that answers it
and exits with code 3, having changed nothing; the skill asks the user and reruns with the
flags. A command asks everything before it changes anything, so with no terminal it lists
every open question at once.

The helper is `src/cli/ask.mjs`, exported as `uxagent/ask`. Every command that needs a
decision uses it: `setup`, `update`, `customize`, `stack-setup`, and
`design-add-components`.
Exit code 3 means only this.

## Skills and scripts

### Two rules

1. **Every script has a skill.** A command is the script of the skill it is named after:
   `scripts/<skill name>/`, run as `npx uxagent <skill name>` without the `uxagent-`
   prefix. The three commands that are part of the package itself (`setup`, `update`,
   `customize`) have a skill too, and their code is in `src/setup/`. There is no command without a skill, so an agent always has the instructions
   for what a command does, and a person always has a command for what a skill automates.
2. **Skills use scripts.** Anything deterministic (reading files, converting, checking,
   writing a known format) is in the script. The skill adds judgment and conversation:
   what to ask, what the output means, what to decide. A skill never re-implements what its
   script does; it runs the script and reads the result. A project can customize a
   script for its stack, and the skill says when.

### The skills

Skills are named by area: `uxagent-` for setting uxagent and the project up, `design-` for
the design system, `figma-` for work that goes through Figma, and `ux-` for UX work (none
ships yet). There are 15 skills; 12 have a command.

| Skill | Module | Command |
| --- | --- | --- |
| `uxagent-setup` | `core` | `setup` (`src/setup/`, not `scripts/`) |
| `uxagent-update` | `core` | `update` (`src/setup/`) |
| `uxagent-customize` | `core` | `customize` (`src/setup/`) |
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
them off. A module that is off installs none of its skills, stubs, routing rows, or
Cursor rules, and its checklist items are `n/a`. Its commands are still there: scripts
run from the installed package, so `npx uxagent --help` lists every command and each one
runs when someone types it. The docs are written whatever the modules, because they link
to each other.

| Module | Carries | Production default |
| --- | --- | --- |
| `core` | `uxagent-setup`, `uxagent-update`, `uxagent-customize`, `uxagent-create-prototype`, `uxagent-stack-setup`, `uxagent-editor-setup`, design-system conventions, guiding users, troubleshooting | always on |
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
| `summary` | The command's line in `npx uxagent --help`. The three built-in commands keep theirs in the launcher |
| `requires` | The packages its script imports, each pinned to the version in this package's `devDependencies`, and declared as an optional peer dependency. The project owns them |

A route has `when`, `read` (a path under `agents/`, or `project:<path>` for a project file
written with the default layout), and optionally `note` and `skill`; a route with `skill`
is dropped when that skill is off or shadowed. Setup writes a `read` path as the file in
the library, or in `customizations/` for a skill the project customized.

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
`.uxagent/customizations/scripts/<name>/` in a project that customized it. The package
refers to itself by name, which Node resolves in both places. A script that needs the
installer runs it as a command, through the bin of the package it imports
`uxagent/config` from, and never imports it: `create-prototype` runs
`uxagent setup --mode prototype`, and `stack-setup` runs `uxagent setup` after it records
a prototype.

The launcher (`src/cli/index.mjs`) runs the project's version when
`.uxagent/customizations/scripts/<skill name>/index.mjs` exists, and the package's
otherwise. Before it loads a script it checks `requires` from where the script is, and
exits 2 with the missing packages and the command that adds them. A customized script
also needs `uxagent` installed in the project, since it imports the loader from there. A
config error from any script exits 2 with the loader's message.

**The packages a script imports.** A script in `node_modules/uxagent/scripts/` imports
Stylelint and the PostCSS packages from the project's `node_modules`. uxagent declares the
four as optional peer dependencies, so a package manager that does not hoist (pnpm with
hoisting off, where in a workspace the store is at the root and the project's packages are
not above it) still links them beside uxagent. They stay the project's own dev
dependencies, at the versions the project chooses. Stylelint loads postcss-html by name
from where Stylelint is, so the validator's config gives it the path found from uxagent
instead. A test (`test/setup/packages.test.mjs`) fails if a script imports a package that
is not both in its skill's `requires` and an optional peer dependency, and CI runs the
validator in a pnpm workspace with hoisting off. Yarn Plug'n'Play is not tested.

**The validator's editor config** (`scripts/design-validator/editor-config.mjs`) is loaded
by the editor's Stylelint extension from a path in `.vscode/settings.json`, or from the
`stylelint.editor.config.mjs` that `editor-setup` writes. That path points into the
installed package (`node_modules/uxagent/…`, found from the project root upward, as in a
monorepo), or into the customized validator. `editor-setup` recognizes a path it wrote on
an earlier run and corrects it, so it is run again after the validator is customized or
given back.

Scripts are written for one stack: a Node project styled with CSS, CSS modules, or
Svelte, Vue, or Astro style blocks (the validator also reads inline styles in JSX). A
project on another stack customizes the script: `npx uxagent customize scripts/<name>`.

## The parts

### The token pipeline

`scripts/design-tokens/`, contract in `agents/skills/design-tokens/SKILL.md`. The build
reads each Figma export zip in `design-system/tokens/`, and once the export has no
problems unpacks it into `unpacked/<collection>/` (committed, so a token change is a
readable diff; a build that stops leaves it untouched, and a folder there with no zip is
still built, with a note), writes every variable as
`--<namespace>-<name>` in `tokens.css`, and writes `manifest.json`, which the validator
reads for Figma scopes. The namespace is `tokens.namespace` (default `ds`); a prefix an
export declares never overrides it. Each collection's default mode goes under `:root`, and
other modes under `[data-<namespace>-<collection>="<mode>"]` or where the settings put
them. The alpha guard (`guard.mjs`) fails the build when a translucent colour lost its
alpha. `design-tokens rename-namespace` rewrites a prefix through the apps' code and the
design-system and UX folders (guidelines, backlog, review findings), skipping the token
folder and the export folder, which are rebuilt. It lists, and does not rewrite, the mode
attributes and style classes that carry the prefix.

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
tokens and not the rest. The same file's `shadows` (Figma's effect styles) are written as
tokens instead, `--<namespace>-shadow-<name>` under `:root`, with a manifest entry each,
and with the Tailwind engine bridged to `--shadow-<name>`. The contract is "Compound
styles" in `agents/reference/design-in-code.md`.

### The validator

`scripts/design-validator/`, contract in `agents/reference/design-in-code.md`. The style
rules run on Stylelint (`plugin.mjs`, configured by `stylelint-config.mjs`); the component
checks read imports (`components.mjs`). Both write `design-system/deviations-backlog.md`
(`backlog.mjs`), which carries each entry's `Rationale:` line forward from run to run,
matched by file, rule id, and detail. Scoping
errors (`unscoped-style`, `global-component-leak`) fail the run; deviations fail it only
with `--strict`. Exit codes: 0, 1 a scoping error (or any deviation with `--strict`), 2
could not run. `editor-config.mjs` is the Stylelint config editors load.

With Tailwind (the contract is "Tailwind projects" in `design-in-code.md`), two more
passes run beside Stylelint. `classes.mjs` checks class names: `class-names.mjs` finds
them in markup, `cn()`/`cva()` calls and `@apply` (a small tokenizer, no parser package),
and `lib/tailwind.mjs` compiles them all with the app's own Tailwind 4 in one build, then
again with the semantic namespaces reset to `initial`; a class that only the first build
turns into CSS reads a Tailwind default (`primitive-class`). The class rules are opt-in,
`validate.tailwind.classes`. `theme.mjs` runs `design-tokens --check --json` and turns
its answer into `theme-drift` and `primitive-drift`, whose fix is in Figma or a rebuild;
they are printed apart from the code findings.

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
rows, and edits the file line by line. `stack-setup` edits only Code cells, in a workspace
started from a starter (`scripts/uxagent-stack-setup/registry.mjs`). `design-catalog`
takes every row whose code path exists as a registered component, whatever the file's
name; the PascalCase rule only finds files that are not in the registry.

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
  `Code/<name>/`, removes the app, its `validate` lines, and its starter components' paths
  in the registry, and runs setup. On Windows it starts npm through a shell
  (`commandLine()` in `index.mjs`), because `npm.cmd` cannot be started without one. It
  deletes only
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
`.uxagent/.library/` folder, and they describe a project whose layout is configurable.

1. **Write default paths literally.** `design-system/guidelines/color.md`, `ux/users/`.
   The uxagent block in `AGENTS.md` tells agents to substitute the configured folder when
   `paths.designSystem` or `paths.ux` is not the default.
2. **Links between packaged files are relative Markdown links**, and stay inside what is
   written together: among `agents/skills/`, `context/`, `reference/`, and `prompts/`. A
   skill never links to a file in `scripts/`: in a project the script is in
   `node_modules/` or in `customizations/`, so the skill names it in words ("`units.mjs`,
   in the script's folder"). `customize skills/<name>` rewrites a skill's links for its
   new place, which works because they are relative links and nothing else.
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
file resolves (anchors as GitHub makes them; code is skipped), and a link from a packaged
file stays inside the folders written with it (rule 2).

`docs-agree.mjs`:

- The manifest lists exactly the skills in `agents/skills/`; each `SKILL.md` has a
  frontmatter `name` equal to its folder and a `description`.
- Every manifest entry names a known module; every route reads a file that exists (a
  `project:` path is looked up in `templates/`); every skill has a routing row that reads
  its `SKILL.md` and is named in `agents/README.md`; every Cursor rule has a template.
- Every skill has a `command`. A command is the skill's name without `uxagent-`, has a
  script at `scripts/<skill name>/index.mjs` and a `summary`, and is listed by the
  launcher. The built-in commands (`setup`, `update`, `customize`) have a module the
  launcher names and no script folder. A `null` command has no script and no `requires`. Every folder
  in `scripts/` belongs to a skill with a command, and no command is named twice.
- `agents/` has no folder but the four that are written into the library, and no
  `context/learned/`.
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
upgrade, customize, the update command, prototype, status, packages, asking), the change
log (including that the entry for the current version is up to date), and each script. CI
(`.github/workflows/ci.yml`) runs both, then packs the package, installs it in a bare repo,
and sets it up in both modes. `.github/workflows/release.yml` runs both again when a
release is tagged, then stages the release on npm (see [`releasing.md`](releasing.md)).

## Trying the package in a real project

Pack this tree, then install the tarball in a scratch folder outside the repo.

```bash
mkdir -p /tmp/uxagent-try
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
npm exec --yes --package="$UXAGENT_PACKAGE" -- uxagent create-prototype my-idea --starter shadcn --starter-stack default --packages add
cd my-idea
npx uxagent stack-setup --name shop --stack react
npm --prefix Code/shop run build
npx uxagent design-validator
npx uxagent setup --check
```

Without a terminal, `create-prototype` stops for each answer it was not given, so pass
`--starter` (and `--starter-stack` with a starter) as above; `--starter none` gives the
workspace with no design system. With the shadcn starter, `design-validator --strict`
exits 1 on a fresh prototype: shadcn's own components carry about 65 known deviations,
and the starter seeds no exemptions for them (decision 6 in
[`specs/uxa-29-tailwind-validator.md`](specs/uxa-29-tailwind-validator.md)). With
`--starter none`, `--strict` exits 0.

Setup downloads the starter's Figma file from GitHub at the tag `v<version>`. Before that
tag is pushed the download fails with a 404 and setup says how to fetch it later; that is
expected for an unreleased version.

To try an update between two versions:

1. Tag the current commit `v<version>` in a scratch clone, and pack it.
2. In the clone, raise the version in `package.json`, change a skill and a script, run
   `npm run changes`, and pack again.
3. In a scratch project, install the first tarball and run setup. Customize the script
   and the skill that will change (`npx uxagent customize scripts/<name>`,
   `npx uxagent customize skills/<name>`), edit both, and commit.
4. Run `UXAGENT_PACKAGE=<second tarball> npx uxagent update --yes`.

The library and `git diff` should show the new version's files and nothing in
`.uxagent/customizations/`; setup should name both customizations; and
`npx uxagent customize <path> --changes` should show the diffs from step 2.

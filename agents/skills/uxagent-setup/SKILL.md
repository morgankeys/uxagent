---
name: uxagent-setup
description: Install, check, or reset uxagent in this project, then review how far the project is set up and walk the user through what's left, in a new repo or an existing codebase. Runs `npx uxagent setup` first and acts on what it reports (questions it needs answered, files it left alone, packages to add), then checks the project against the setup checklist (stack, token pipeline, validator, linters, Figma tools, component catalog, unfilled stubs), records progress in .uxagent/setup-status.md, and respects opt-outs. Use when the user invokes /uxagent-setup, has just installed uxagent, asks what still needs setting up or installing, wants to skip or re-enable a tool, wants a uxagent file put back as shipped, or when a uxagent file or command is missing. To update uxagent use /uxagent-update, and to change what a skill or command does here use /uxagent-customize.
---

# /uxagent-setup

Runs uxagent's setup command, deals with what it reports, then checks the project against
the setup checklist and walks the user through what is left, one step at a time.

Three things, kept apart on purpose:

- **`npx uxagent setup`**: the command that does all installing, checking, and
  resetting, and the second half of every update. It says what it did, what it left alone
  and why, and what to do next. `npx uxagent setup --help` lists its options; this skill
  does not repeat them.
- **[`checklist.md`](checklist.md)**: the canonical definitions: every item, who does it,
  which module it belongs to, what it needs first, and how to tell it is done. Never
  record progress in it.
- **`.uxagent/setup-status.md`**: this project's progress, one row per item id. The
  command adds the rows; this skill fills them in; people may edit it by hand.

This file holds the steps only. What each item means is in the checklist; how to do an
item is in the skill or doc its row links to.

**Read [`guiding-users.md`](../../context/guiding-users.md) before you start.** Setup is
often a user's first hour with uxagent, and many users have not set up a codebase before.
The command's output and the checklist are written to be exact: their ids, flags, and
role names are your working notes, not what you say to the user. Your job is to lead them
through it.

Safe to rerun at any point in a project. A run with nothing to do just reports that.

| Invocation | Does |
| --- | --- |
| `/uxagent-setup` | Run setup, check everything, say where things stand, then guide the user through the next step. |
| `/uxagent-setup status` | Check and show the full breakdown only. Change nothing but the status file. |
| `/uxagent-setup skip <item or tool>` | Opt out (step 5). |
| `/uxagent-setup include <item or tool>` | Undo an opt-out, or opt in to an `optional` item. |

## Steps

### 1. Run setup

```bash
npx uxagent setup
```

Run it from the project root, exactly like this, with no options of your own. It installs
uxagent when the project does not have it yet, and otherwise brings the skills and docs
in `.uxagent/.library/` in line with the installed uxagent package. With
`/uxagent-setup status`, skip this step.

It does not install a newer uxagent: that is [`/uxagent-update`](../uxagent-update/SKILL.md).

Read everything it prints, then act on it before going further:

| It printed | What to do |
| --- | --- |
| `Question:` blocks, and it exited with code 3 | It changed nothing and is waiting for answers. See "When setup asks" below. |
| "stopped before changing anything", with files in `.uxagent/.library/` | A file in uxagent's library was edited in this project. Setup does not overwrite it, and changed nothing. See "When a library file was edited" below. |
| "updated from uxagent X to Y", or "Since X, uxagent changed its own version of …" | A newer uxagent was installed and setup has just brought the project along. Carry on with [`/uxagent-update`](../uxagent-update/SKILL.md) from its step 3. |
| "Changed in this project, and left as it is" (or "as they are") | A stub, a Cursor rule, or an entry file setup wrote was edited here. Setup left it alone. Mention it; `npx uxagent setup --reset <file>` takes uxagent's version back if the user wants that. |
| "Left alone: … the project has its own … skill" | Nothing. The project's skill of that name wins; uxagent's is not offered to that tool. Mention it once if the user may not know. |
| "uxagent setup: stopped. Nothing was changed.", with an install command | uxagent itself is not installed in this project and adding it was declined. Nothing can be set up without it: see the question about it below. |
| "has a `<!-- uxagent:start -->` line with no …", or the same of `uxagent:end` | A marker of setup's section in `AGENTS.md`, `.gitignore`, or an entry file lost its partner, so setup cannot tell its section from the project's text. Nothing was changed. Show the user the file, remove the stray marker line or put the missing one back, and run setup again. Do not delete the text around it. |
| "This project uses Yarn Plug'n'Play" | The project keeps no `node_modules` folder, and uxagent's scripts run from it. Nothing was changed. Tell the user what it asks for (`nodeLinker: node-modules` in `.yarnrc.yml`, then `yarn install`) and let them decide: it changes how their project installs packages. |
| "git does not ignore node_modules/" | Packages were just installed and would show up as files to commit. Offer to add the line it shows to `.gitignore`. |
| "Note: this project is already set up, so `--…` was not used" | A first-run answer was given on a later run. Nothing is wrong; the note says how to make that change now. |
| "Not installed: …" | Some packages the scripts need are missing. The commands it names will not run until they are added; see the packages question below. |
| "a prototype workspace needs these places to itself" (or "this place"), or "Prototype mode needs a folder with no code in it" | A prototype workspace was asked for in a folder that cannot be one. Nothing was written. Read the user what it listed, and offer what it offers: a new folder ([`/uxagent-create-prototype`](../uxagent-create-prototype/SKILL.md)), or Production mode here. Never move or delete their files to make room unless they ask. |
| "is moved across by hand" | The user chose to migrate an old prototyping-kit workspace. Nothing was changed; the numbered steps say what goes where. Offer to do them with the user. |
| "Started the design system from the … starter" | A starter was applied. Its files are the project's now. Any "Kept this project's …" lines under it are settings the project had already, which the starter would have set differently: mention them. Then check "Left alone" for the starter's files (below). |
| "Left alone: … the … starter has its own version, but a file was already here" | The starter was applied over files the project already had, and setup didn't write over them. Offer to reconcile each one: read both (the starter's version is in the `uxagent` package's `starters/` folder, under `node_modules/`), say what differs, and ask whether to merge the starter's into theirs or keep theirs. Change nothing without a yes. |
| "Downloaded the … starter's Figma file", or "Could not download the … starter's Figma file" | The starter's Figma file is in `design-system/figma/`, or it couldn't be downloaded and the line after it says where to get it by hand. Either way, walk the user through importing it into Figma, as `design-system/starter.md` says, and record the new file's link as `figma.library`. |
| "Built … from the … starter's tokens", or "Could not build …" | The theme is ready, or the token build failed: run `npx uxagent design-tokens`, read what it prints, and fix that first, because the global stylesheet imports the theme. |
| "The components import these packages" | In Production mode the starter's components were copied into the app, but their packages are not installed: in a folder with no code there is no framework yet. Help the user add one (Vite or Next.js), then run the install line it printed. |
| "The config around the … starter has … gaps" (from `--check`) | The starter's components are in the project, but a file around them (components.json, the global stylesheet, the theme, `src/lib/utils.ts`, the tsconfig, Vite's config, or `package.json`) is missing something. Each gap is followed by the line that closes it. These files are the project's, so setup never changes them and the check still exits 0. Offer to make each change; change nothing without a yes. When it ends with "Optional: `npx uxagent setup --starter-config add` writes the missing files", offer that for the files it names: it writes only those, from the starter. Lines under "still to come" (no theme yet, no framework yet) need nothing now. |
| "This project already has a design system" | `--starter` was refused: a starter is applied only once, to a project with no design system. Nothing was changed. Say so; there is nothing to do. |
| "Not saved in git" | A new prototype workspace is set up, but its first commit was not made. The lines after it say why and give the commands to run. |
| An error about `.uxagent/config.json` | Fix the config as the message says, and run it again. |
| "Next: …" after a first install | The project is installed. Carry on with step 2. In a prototype workspace the first thing left is creating a prototype (`stack-choice`, in step 6). |

**When setup asks.** Each `Question:` block ends with an `Answer with:` line naming the
flag that answers it. Ask the user every open question, in plain words, in one message
when there is more than one. Never answer for them, and never guess. Then run the command
again with their answers, as the last lines of the output show. How to put each one:

- *What a new folder is for.* Ask what they are making and whether developers will build
  on it: a place to try ideas, or a product codebase with its own conventions.
  Recommend one with a one-line reason. A place to try ideas is a prototype workspace
  (Prototype mode): the design system and the UX content sit at the top, and all code goes
  under `Code/`, one folder per prototype.
- *A starter design system.* Asked in a folder with no code. Ask in plain words: "Do you
  already have a design system, in Figma or in code?" If they do, the answer is `none`;
  step 6 brings their tokens and Figma links in. If they don't, offer each starter the
  question lists in one line (shadcn/ui: React components on Tailwind, a neutral theme in
  Light and Dark, and a Figma file to copy), and say it is a one-time copy that is theirs
  to change after. There is no default: never pick one for them.
- *How the starter's components get into code* (`--starter-stack`). `default` is the
  starter's own stack (for shadcn/ui: React, TypeScript, Tailwind v4, and every component).
  `none` writes a description of each component (its parts, variants, states, and tokens)
  in `design-system/components/`, to build in any stack later. Recommend `default` unless
  the code will be in another stack; for a stack they describe in words (Vue with UnoCSS,
  say), answer `none` and adapt the descriptions with them afterwards.
- *Adding packages.* Say what they are for: the design-system check runs on a small set
  of standard CSS tools, added as development-only dependencies, which never ship with
  their product. Recommend adding them. If they decline, carry on; the check stays
  unavailable until they change their mind. A prototype workspace is not asked: setup
  adds them there.
- *uxagent is not installed in this project.* Setup was started from somewhere else (a
  bare `npx uxagent`, or a copy installed for the whole computer), and the project needs
  its own copy, so that its commands always run the version its skills and docs were
  written by. Read the user the command setup shows, and say it adds uxagent as a
  development-only dependency. If they say no, setup stops and changes nothing; there is
  no setting up without it.
- *Starting a git repository.* The folder is not one yet. Say what git gives them: every
  change you make can be looked at before it is kept, and undone afterwards. Setup only
  runs `git init`; it commits nothing. Recommend yes. Say that you can look after branches
  and commits for them later (the `workflow` module, which step 7 offers). If they say
  no, carry on, and record `project-git` as `opted out`.
- *Where the design-system files go.* Their repo already has a `design-system/` folder in
  use. Suggest a folder beside their docs, and say it can be moved later.
- *An old prototyping-kit workspace.* Say what you see, and what each answer does.
  Keeping sets uxagent up beside the kit's files and leaves them alone. Migrating changes
  nothing here: setup prints the steps for moving the kit's content into a new prototype
  workspace by hand.
- *Replacing files with a reset.* Read them the list. Those files hold changes made in
  this project; make sure the user wants them gone before you answer yes.

**When a library file was edited.** `.uxagent/.library/` is uxagent's: setup rewrites it
on every update, so it does not let an edit there pass. It names each edited file and
the two ways out, and changes nothing until one is taken:

- **A skill.** To keep the edit, make the skill the project's own:
  `npx uxagent customize skills/<name>`. The project's version starts with the edit, and
  agents read it from then on. To drop the edit, run the `npx uxagent setup --reset`
  command setup printed.
- **A doc** (context, reference, or a prompt). Docs are added to, not edited. Move what
  was added into a file of its own under `.uxagent/customizations/` (the folder of the
  same name as the doc's), give it a row in the project's part of `AGENTS.md`, then
  reset the doc.

Look at the edit first (`git diff` on the file, when it is committed), tell the user what
it changes, and ask which they want. Never choose for them: one answer keeps their work
and the other deletes it. [`/uxagent-customize`](../uxagent-customize/SKILL.md) has the
rest. Then run `npx uxagent setup` again.

### 2. See where setup stands

```bash
npx uxagent setup --status
```

It reads the checklist and the project's `.uxagent/config.json` and prints the facts that need
no judgment: the mode, which modules are off, the Figma decision, the token prefix, each
app with its recorded stack and which of its commands are wired, whether the packages the
scripts need are installed, how the status file compares with the checklist, which items
do not apply and why, and every open stub (a placeholder file with its line numbers, or a
config value still `null`, with the apps it is still `null` in). Then read
[`checklist.md`](checklist.md) in full.

Step 1 created `.uxagent/setup-status.md`, or added a row for any item the checklist has
gained. Items of a module that is off start as `n/a`. The command never changes an
existing row. If the report lists rows whose item is no longer in the checklist, tell the
user and delete those rows. If it lists rows that should be `n/a` (the module was turned
off since), set them.

### 3. Evaluate every item

Go through the checklist in order and settle each row's status from the project, not from
what the row said last time:

| Status | When |
| --- | --- |
| `done` | Its "Done when" holds right now. |
| `waiting` | Something it needs isn't `done`. Name what in Notes: the item id, and the person if it is a `user` item. A need that is `n/a` or `opted out` doesn't count. |
| `todo` | Everything it needs is `done`, and it isn't. |
| `opted out` | The user said to skip it. Only this skill's step 5, or the user's own edit, sets this. |
| `n/a` | It can never apply: its module is off in `.uxagent/config.json`, a `figma` item when `figma` is `false`, an item that needs one that is `n/a`, or a tool the stack can't use. Say why in Notes. |

Rules for the pass:

- **Recheck `done` rows.** Verify each against its "Done when" again. If it no longer
  holds, set it back to `todo` and say in the report what regressed. A stub the status report
  lists as open under a `done` item usually means this; the checklist's "Stubs" section
  says who owns each line of a shared file.
- ***Ask* items are the exception.** They can't be seen from the project. Keep a `done`
  the user already gave; ask only when the row is still `todo`, and batch those questions
  into one message.
- **Leave `opted out` alone.** Don't recheck it, and don't raise it again.
- **Prefer evidence to commands.** Read manifests, configs, and scripts first. Run an
  app's command for a role (`lint`, `build`, `stories-build`, `connect`), or
  `npx uxagent design-validator`, only when dependencies are already installed; otherwise
  judge from the files and say the command was not run. Never install anything during the
  check.
- **`project-install`** is `done` when `npx uxagent setup --check` exits 0: it reports
  what a run would change, and changes nothing.
- **Don't guess.** If you can't tell, the row stays `todo` with the open question in
  Notes.
- **Existing codebases.** The validator's first run may report many deviations and
  scoping errors. That is expected. Deviations go to the backlog and are never dropped;
  say plainly that working them down is gradual and not part of setup.

Write the result to `.uxagent/setup-status.md`: Status, today's date under Checked for every
row you verified, and Notes kept to one line (what is missing, what it waits on, or why it
was skipped). Keep Notes a person wrote unless they are now wrong.

### 4. Report

Write for the user in front of you, following
[`guiding-users.md`](../../context/guiding-users.md). The default is short and guided:

1. **Where things stand**, in a sentence or two of plain words: what is working already
   and roughly how much is left. On a first run, also say in one or two sentences what
   setup will involve and that you will do the technical parts.
2. **Anything that broke** since the last run (rows that were `done` and no longer are),
   and that you will fix it.
3. **What you need from them**, if anything is theirs to do right now: the first such
   step only, with what it is for and exactly how to do it. Mention how many more of
   their steps follow, not what they are.
4. **What you will do next** yourself, described by what it gives them.
5. **One clear next move**, then wait: either their step, or "shall I go ahead?"

Offer the full breakdown; show it when the user asks, with `/uxagent-setup status`, or when they
have shown they are comfortable with the detail. It lists, leaving out empty groups:
their steps, steps ready for an agent, steps waiting and what unblocks them, optional
tools not yet decided, content still stubbed (as counts, such as "7 of 10 guideline files
are placeholders"), and what was skipped. Describe each item in plain words and put its id
in backticks after it. With `/uxagent-setup status`, stop after the breakdown.

### 5. Opt-outs

The user can skip any `default` or `optional` item, a whole group ("no Figma tools"), or a
tool by name ("skip Storybook") at any point, including in answer to the report.

- Set the row to `opted out`, with the date and the user's reason in Notes. Set the items
  that need it to `n/a`.
- A `required` item can't be skipped. Say which rule depends on it (the checklist row
  links to it) and what breaks without it. The choice of tool is still open: any
  converter, validator language, or workbench that meets the contract counts.
- Skipping Figma altogether is not a row edit: set `figma` to `false` in
  `.uxagent/config.json`. Every `figma` item becomes `n/a`, and
  [`design-catalog.md`](../../context/design-catalog.md#not-using-figma) lists the
  placeholders that can then be deleted.
- Turning off a whole module (`modules` in `.uxagent/config.json`) is the user's call; run
  `npx uxagent setup` afterwards, which removes that module's skills and stubs (never a
  file that was changed in this project), and with them its commands, then mark its items
  `n/a`. Opting out
  of one skill works the same way: set it to `false` under `skills`.
- After an opt-out, offer to delete the placeholders that piece left behind (the status report
  shows them as open stubs), so they don't read as unfilled work. Where the checklist
  item says a role becomes `n/a`, set that role to `"n/a"` in each app's `commands`.
- `/uxagent-setup include <item>` sets the row back to `todo` and re-evaluates it.

### 6. Walk through what's left

Work in checklist order, one item at a time, and run `npx uxagent setup --status` again
after each. Before each one, say in a sentence what it is for; after it, say what changed.

- **Their steps (`user`):** give one action with exact directions, then wait. When they
  say it is done, verify what can be verified before marking it. If it didn't work, say
  what you see and what to try, without blame.
- **Your steps (`agent`):** say what you are about to set up and what it gives them, then
  do it by following the skill or doc the checklist row links to. Don't restate or
  improvise its procedure, and don't ask the user to run commands for you. Tokens go
  through [`design-tokens`](../design-tokens/SKILL.md); the validator through
  [`/design-validator`](../design-validator/SKILL.md); the workbench through
  [`/design-catalog`](../design-catalog/SKILL.md); Code Connect through
  [`/figma-connect`](../figma-connect/SKILL.md).
- **Shared steps (`both`):** these need a decision. Ask about what the user knows (what
  they are building, who will see it, whether developers will take it over), recommend
  one option with a one-line reason, and proceed with it unless they object.
- **The stack (`stack-choice`):**
  - *The project already has a stack.* Don't choose one. Read the manifest, the config
    files, and the code, then record what is there in the app's entry under `apps` in
    `.uxagent/config.json`: `path` (the folder its components and styles are in), and
    `stack` (`framework`, `language`, and `styling`, each a short plain value such as
    `"sveltekit"`, `"typescript"`, `"svelte style blocks"`). Wire the roles in the app's
    `commands` to the project's own scripts. A repo with several apps that use the design
    system gets an entry for each, with its own `name`. Don't change the stack to suit
    uxagent.
  - *A prototype workspace (Prototype mode).* Use
    [`/uxagent-stack-setup`](../uxagent-stack-setup/SKILL.md). It finds out what the user
    is making, recommends a stack, and runs the command that scaffolds the prototype in
    `Code/<name>/` and records it. Don't scaffold one by hand. `apps` is empty until the
    first prototype exists, so the items that need an app are `waiting` on this one.
  - *A bare repo in Production mode.* This is a choice and a scaffold. Never open with a
    list of frameworks: ask what they are building and recommend one. Scaffolders usually
    want an empty folder, so scaffold into a temporary folder and move the result in, or
    use the scaffolder's option for a non-empty folder. Either way, keep `.uxagent/`,
    `ux/`, and `design-system/` untouched, then record the app in the config as above.
  - The stack is recorded in the config and nowhere else. Skills that need it read
    `apps` there; "In this codebase" in `design-system/README.md` says how the code
    implements the design system, not what it is built with. A prototype workspace
    (Prototype mode) also has a root `ARCHITECTURE.md`: write prose there (what is being
    prototyped, a line per prototype, what is inside one), and never the stack or the
    commands again.
  - After changing `apps`, run `npx uxagent setup` again, so the `AGENTS.md` section and
    the editor rules name the right folders.
- **Default tools:** don't ask about each one. Before the first install, list the default
  set in a few plain lines (what each is for), say any of them can be skipped now or
  later, and ask once whether to go ahead with all of them.
- **Optional tools:** offer each once, with what it adds and what skipping costs.
- **Required items:** set them up without asking the user to decide, and say in a
  sentence what each guards against.
- **A script that does not fit the stack:** uxagent's scripts run from the installed
  package, and are written for a Node project styled with CSS, CSS modules, Svelte,
  Vue, or Astro style blocks, or Tailwind 4. Where a skill says its script needs changing for this
  stack, make the script the project's own first
  (`npx uxagent customize scripts/<name>`, see
  [`/uxagent-customize`](../uxagent-customize/SKILL.md)), and change that version, never
  the one inside `node_modules/`.
- **Tools in general:** before installing one, read its entry in
  [`tooling.md`](../../reference/tooling.md) for where to get it and its gotchas. Pin
  the version. If the user would rather use a different tool for the same job, use it and
  record it in "In this codebase" in `design-system/README.md`.
- **Secrets:** when a step needs a token (publishing Code Connect), tell the user which
  file it goes in (`.env` at the project root). Never ask them to paste it into the chat.
- **Branches and commits:** if the `workflow` module is on, follow
  [`git-workflow.md`](../../context/git-workflow.md). Use the branch the linked skill
  names (`tokens/<slug>` for the token pipeline, `chore/design-catalog` for the
  catalog), otherwise a `chore/setup-<slug>` branch per piece of work, and commit
  `.uxagent/setup-status.md` with the change that moved its rows. Mention once that work is saved
  in steps and can be undone; don't narrate git after that. If `workflow` is off, use the
  project's own branch and commit habits.
- **When a check finds problems** while you work: fix technical ones yourself; raise
  design ones with the user. The split is in the operating notes in the uxagent section
  of `AGENTS.md`. Never skip a check or switch it off to get past it.
- **Pace:** setup doesn't have to finish in one sitting. At a natural stopping point, say
  what is working now and that `/uxagent-setup` picks up where it left off.
- When every item an agent can do is `done`, `opted out`, or `n/a`, say so, say what the
  user can do with their project now, and list what still waits on them.

### 7. Production mode (the `workflow`, `lint`, and `ci` modules)

In Production mode (`mode: "production"` in `.uxagent/config.json`) the project's own git
workflow, PR process, linters, and CI stay in charge. Three modules are off until the
project asks for them, each on its own:

| Module | Turning it on adds |
| --- | --- |
| `workflow` | uxagent's git workflow rules, `/uxagent-pr`, the pull request template, and the GitHub settings item |
| `lint` | The lint setup items: Stylelint, Prettier, ESLint, and each app's `lint` role |
| `ci` | The CI workflow skeleton and its setup item |

While a module is off its items are `n/a`: don't set them up. Existing skills and files
are never replaced. A skill of a module that is off is not in `.uxagent/.library/skills/`;
to read one for the comparison below, use the one inside the package
(`node_modules/uxagent/agents/skills/`).

Offer `repo-suggestions` once, after the stack and the validator are in place:

1. Read how the project works today: branching and commit habits, PR template and
   review rules, CI config, linters, editor config.
2. Compare it with uxagent's reference: [`git-workflow.md`](../../context/git-workflow.md),
   [`github.md`](../../reference/github.md), and [`/uxagent-pr`](../uxagent-pr/SKILL.md).
3. Offer improvements as suggestions, one at a time, each with what it adds and what it
   would change. Where a whole module fits better than a single change, offer the module.
   The user accepts or declines each one. Change nothing without a yes, and don't raise a
   declined one again. To turn a module on, set it to `true` under `modules` in
   `.uxagent/config.json`, run `npx uxagent setup`, then check the status again.
4. Always include one suggestion: add `npx uxagent design-validator` as a step in the
   project's existing CI, so scoping errors fail a build. Show the exact step for their CI
   system before adding it.

## Updating uxagent, and changing what it provides

Both have their own skill:

- [`/uxagent-update`](../uxagent-update/SKILL.md) updates uxagent: it installs the new
  package, runs this command, and goes through what changed.
- [`/uxagent-customize`](../uxagent-customize/SKILL.md) makes one of uxagent's skills or
  scripts the project's own, so it can be changed here.

## Notes

- **The status file is a record, not the truth.** The project is. That is why every run
  rechecks `done` rows instead of trusting them.
- **Non-negotiable rules still apply during setup.** In particular, never weaken or
  replace the token script's alpha check to get a build through (the alpha rule in the
  uxagent section of `AGENTS.md`).
- **Adding to the checklist:** see "Changing this checklist" at the end of
  [`checklist.md`](checklist.md). A new placeholder in a seeded file gets a stub row in the
  same change.

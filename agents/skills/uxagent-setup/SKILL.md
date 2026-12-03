---
name: uxagent-setup
description: Install, update, check, or reset uxagent in this project, then review how far the project is set up and walk the user through what's left, in a new repo or an existing codebase. Runs `npx uxagent setup` first and acts on what it reports (questions it needs answered, files it left alone, packages to add), then checks the project against the setup checklist (stack, token pipeline, validator, linters, Figma tools, component catalog, unfilled stubs), records progress in .uxagent/setup-status.md, and respects opt-outs. Use when the user invokes /uxagent-setup, has just installed or updated uxagent, asks what still needs setting up or installing, wants to skip or re-enable a tool, wants a uxagent file put back as shipped, or when a uxagent file or command is missing.
---

# /uxagent-setup

Runs uxagent's setup command, deals with what it reports, then checks the project against
the setup checklist and walks the user through what is left, one step at a time.

Three things, kept apart on purpose:

- **`npx uxagent setup`**: the command that does all installing, updating, checking, and
  resetting. It says what it did, what it left alone and why, and what to do next.
  `npx uxagent setup --help` lists its options; this skill does not repeat them.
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
uxagent when the project does not have it yet, and otherwise brings the project's copies
up to date. With `/uxagent-setup status`, skip this step.

If the command is not found, the `uxagent` package is not installed here. Add it as a dev
dependency with the project's package manager, then run the command.

Read everything it prints, then act on it before going further:

| It printed | What to do |
| --- | --- |
| `Question:` blocks, and it exited with code 3 | It changed nothing and is waiting for answers. See "When setup asks" below. |
| "Modified vs source: N file(s)" | Copied files that were changed in this project. See "When files were modified here" below. |
| "stopped before changing anything", "Merged ...", "conflicts for you to settle", or "What changed in uxagent's version" | The project is being updated. See "Updating uxagent" below. |
| "Left alone: … the project has its own … skill" | Nothing. The project's skill of that name wins; uxagent's is not offered to that tool. Mention it once if the user may not know. |
| "Not installed: …" | Some packages the scripts need are missing. The commands it names will not run until they are added; see the packages question below. |
| "a prototype workspace needs these places to itself", or "Prototype mode needs a folder with no code in it" | A prototype workspace was asked for in a folder that cannot be one. Nothing was written. Read the user what it listed, and offer what it offers: a new folder ([`/uxagent-create-prototype`](../uxagent-create-prototype/SKILL.md)), or Production mode here. Never move or delete their files to make room unless they ask. |
| "is moved across by hand" | The user chose to migrate an old prototyping-kit workspace. Nothing was changed; the numbered steps say what goes where. Offer to do them with the user. |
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
  and commits for them later (the `workflow` module, which step 6 offers). If they say
  no, carry on, and record `project-git` as `opted out`.
- *Where the design-system files go.* Their repo already has a `design-system/` folder in
  use. Suggest a folder beside their docs, and say it can be moved later.
- *An old prototyping-kit workspace.* Say what you see, and what each answer does.
  Keeping sets uxagent up beside the kit's files and leaves them alone. Migrating changes
  nothing here: setup prints the steps for moving the kit's content into a new prototype
  workspace by hand.
- *Replacing files with a reset.* Read them the list. Those files hold changes made in
  this project; make sure the user wants them gone before you answer yes.
- *Files that were modified here.* See the next part.

**When files were modified here.** Setup lists every copied file that differs from
uxagent's under "Modified vs source", with its state. It never replaces one without being
told to. For the ones marked "undecided" it asks once what to do (`--modified`), and
remembers the answer until uxagent's version of that file changes again.

1. Look at what changed in each undecided file (its diff and history in git), and at
   "What changed in uxagent's version" when `npx uxagent setup --check` prints it.
2. Tell the user which files were changed here and what each answer does, then put the
   question to them:
   - **merge**: uxagent's changes are merged in with git and the project's edits stay.
     Where both changed the same lines, the file gets conflict markers to settle. Offered
     only when uxagent's version has changed and the file can be merged. Recommend it
     when it is offered.
   - **keep**: nothing is written. Right when the change is deliberate and uxagent's
     version has not changed, or when the user wants to bring uxagent's changes across by
     hand.
   - **overwrite**: uxagent's version replaces the project's. Right when nobody meant to
     change the file. What was committed can be brought back with git.
3. One answer covers every undecided file. When the files need different answers, settle
   the exceptions first, one file at a time: `npx uxagent setup --reset <file>` takes
   uxagent's version of one, and `npx uxagent setup --adapted <file>` records a script
   that was rewritten for this project's stack, which setup then never writes to or asks
   about. Then answer the question for the rest.
4. After a merge, carry on with "Updating uxagent" below.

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
  `npx uxagent setup` afterwards, which removes that module's skills, scripts, and stubs
  (never a file that was changed in this project), then mark its items `n/a`. Opting out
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
- **A script that does not fit the stack:** the scripts in `.uxagent/scripts/` are this
  project's copies, written for a Node project styled with CSS, CSS modules, or Svelte,
  Vue, or Astro style blocks. Where a skill says its script needs adapting, change the
  copy, never the one inside `node_modules/`, then record it:
  `npx uxagent setup --adapted <file>`.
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
are never replaced. A skill of a module that is off is not in `.uxagent/skills/`; to read
one for the comparison below, use the copy inside the package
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

## Updating uxagent

An update goes through git: the command changes files, and git shows what it did and can
undo it. The command decides what happens to each file. This section is how to act on
what it reports.

Before you start, tell the user in a sentence what is about to happen: uxagent's files
get the new version, their own changes to those files are kept, and where the two cannot
be combined you will ask.

### Run the update

1. Commit what is uncommitted, following the project's commit habits. Ask first if the
   changes are not yours. Setup stops, and names the files, when one it would change is
   not committed.
2. Update the `uxagent` package with the project's package manager.
3. Run `npx uxagent setup` (step 1 of this skill).

Any uxagent command prints one line when the installed package is newer than the
project's copies. That line is the cue to do this.

### Read the report

| It printed | What it means | What to do |
| --- | --- | --- |
| "stopped before changing anything" | A file it would change is not committed, so git could not give it back. Nothing was changed. | Commit the files it lists, then run it again. |
| "Updated ..." | Files nobody changed here now hold the new version. | Nothing. |
| "Modified vs source", with files marked "undecided", and a `Question:` | Files changed here that nothing has been decided about. Nothing was changed. | "When files were modified here", in step 1. |
| "Merged uxagent's changes into ..." | The file had edits made in this project, and the answer was merge. uxagent's changes went in around them. | "Check each merged file" below. |
| "Merged, with conflicts for you to settle" | The project and uxagent changed the same lines. The file holds both versions, marked. | "Settle each conflict" below. |
| A file under "Modified vs source" with "uxagent's version has changed since", then "What changed in uxagent's version" | The file was kept as it is: by the user's answer, or because it was rewritten here and cannot be merged. Setup shows what changed in uxagent's version instead. | "Bring a change into a kept file" below. |
| A file under "Modified vs source" marked "(edited)" and nothing more | It was changed here, and uxagent's version did not change. | Nothing. |
| "Put back ..., which was missing" | A copied file had been deleted here. | Nothing, unless it was deleted on purpose: then turn its skill off in the config instead (step 5, "Opt-outs"). |

### Check each merged file

1. Read `git diff <file>`. It shows what the update added around the project's edits.
2. Check that each edit made here still does what it was for, now that the text around it
   changed. A merge can be clean line by line and still wrong: the project calls
   something that uxagent renamed, or adds a step to a list that uxagent reordered.
3. Fix what no longer fits. For a script, run its command once to see that it loads.

### Settle each conflict

A file with conflict markers is unfinished: a script does not run, and a skill misleads.
The report names each file and how many places it has.

1. Open the file and find each marked place. It begins at a line that says
   `<<<<<<< your version`. The project's lines come first. After a line of `=======` come
   uxagent's new lines, down to a line that begins `>>>>>>> uxagent`.
2. Work out why each side changed. `git log -p -- <file>` shows the project's change and
   the commit message that explains it.
3. Write the lines the file should have. Usually that is uxagent's new lines with the
   project's change made again on top. Keep a change that records a decision made in this
   project. Take uxagent's when it fixes a bug in the same lines.
4. If you cannot tell which is right, ask the user. Show both versions in plain words,
   say what each would do, and recommend one.
5. Delete the three marker lines of that place. When you are done, search the file for
   `<<<<<<<` to be sure none is left.
6. For a script, run its command once to see that it loads.

There is nothing to record afterwards. Setup sees that the markers are gone.

### Bring a change into a kept file

Setup does not merge into a file the user chose to keep, and cannot merge into one that
was rewritten here: one marked with `--adapted`, one that keeps under half of uxagent's
version, or one where too many places overlap.

1. Read the diff under "What changed in uxagent's version". It runs from the version the
   project's file started from to the new one. When it is cut short, or you need it
   again, run the `git diff --no-index` command printed below it.
2. For each change, decide whether it applies to the project's version. A fix in logic
   the project kept does. A change to code the project replaced often does not.
3. Make the changes that apply in the project's file, in that file's own style. Never
   copy the package's file over it.
4. For a script, run its command once to see that it still works.
5. Record that the file is up to date with this version, so setup stops showing the
   change:

   ```bash
   npx uxagent setup --merged <file>
   ```

   Run it when nothing applied, too. Do not run it before you have read the diff: setup
   takes your word for it and does not check the file.

Under the file's name the report may say why it was not merged:

- *The version it started from could not be found.* There is no diff to show. Compare the
  project's file with uxagent's new version using the command it prints, bring across
  what is new, then record it with `--merged` as above.
- *This folder is not a git repository.* Offer to set git up (`git init`, then a first
  commit) and run the update again. The file is then merged like any other.

### Confirm, and commit

1. Run `npx uxagent setup --check`. It is done when it exits 0 and the output has no
   "undecided", no "conflict markers", and no "What changed in uxagent's version".
2. Tell the user what the update brought, which of their changes were kept, and anything
   you decided for them. Offer to show the diff.
3. Commit the update as one change, with `.uxagent/lock.json` and `.uxagent/base/` in it.
   `.uxagent/base/` holds the uxagent version each changed file started from; setup needs
   it to merge the next update. Never edit it.
4. The new checklist arrived with the update. A new item shows up as a new row in
   `.uxagent/setup-status.md`; existing rows are never changed. Carry on with step 2,
   "See where setup stands".

To back out of an update before it is committed, discard all of its changes together,
`.uxagent/lock.json` and `.uxagent/base/` included. Do not put back one file on its own:
the lock would then be wrong about that file. To give up the project's version of one
file and take uxagent's, use `npx uxagent setup --reset <file>`.

## Notes

- **The status file is a record, not the truth.** The project is. That is why every run
  rechecks `done` rows instead of trusting them.
- **Non-negotiable rules still apply during setup.** In particular, never weaken or
  replace the token script's alpha check to get a build through (the alpha rule in the
  uxagent section of `AGENTS.md`).
- **Adding to the checklist:** see "Changing this checklist" at the end of
  [`checklist.md`](checklist.md). A new placeholder in a seeded file gets a stub row in the
  same change.

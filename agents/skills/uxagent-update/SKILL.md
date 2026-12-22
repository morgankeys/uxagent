---
name: uxagent-update
description: Update uxagent in this project to its newest version. Runs `npx uxagent update`, which installs the new package with the project's package manager after asking, runs setup to bring the skills and docs along, and names each of the project's customizations that uxagent changed. Then goes through those changes with the user and checks the project still passes. Use when the user invokes /uxagent-update, asks to update or upgrade uxagent, or when a uxagent command prints that the installed uxagent is newer than the project's skills and docs. Do not use it for a first install or for setup progress (that is /uxagent-setup).
---

# /uxagent-update

An update has two steps, and it is not done until both have run:

1. **Install the new uxagent package.** That updates the scripts at once: every
   `npx uxagent` command runs from the installed package.
2. **Run setup.** That rewrites the skills and docs in `.uxagent/.library/`, which is
   where this project reads what the package ships, and points the agent tools at them.

Between the two, the scripts are new and the skills and docs are old. Every uxagent
command says so on its first line until setup has run: "uxagent X is installed, but this
project's skills and docs are from Y". When you see that line, the update is half done:
go to step 2 below.

`npx uxagent update` does both steps. It never changes anything in
`.uxagent/customizations/`: what the project made its own stays as it is.

**Read [`guiding-users.md`](../../context/guiding-users.md) first** when the user is not
a developer.

## Steps

### 1. Start from a clean state

If the project is in git, look at `git status` first. Changes that are not committed do
not stop an update, but with them committed, `git diff` afterwards shows the update and
nothing else, and git can undo it. Offer to commit them first (or to set them aside). If
the project uses uxagent's git workflow, the update gets its own branch: see
[`git-workflow.md`](../../context/git-workflow.md).

### 2. Run the update

```bash
npx uxagent update
```

With no terminal it prints a `Question:` block and exits with code 3, having changed
nothing: it shows the install command and asks whether to go ahead. Tell the user what it
will run and that it only changes development tools, never what their product ships.
After a yes:

```bash
npx uxagent update --yes
```

If uxagent was already installed by hand (the line about skills and docs being from an
older version), skip the install and run the second step alone:

```bash
npx uxagent setup
```

### 3. Read what it printed

| It printed | What to do |
| --- | --- |
| "uxagent X is installed (it was Y)", then "updated from uxagent Y to X" and a list of what it did | The update is done. Go on to step 4. |
| "is already the newest version" | There was nothing newer. Setup still ran, in case the project was behind. |
| "which is older than the … installed here" | npm's tag points to an older version than the project has, usually because the project has a pre-release. Nothing changed. Tell the user; a newer pre-release is installed by its tag, as the message says. |
| "npm did not say which version" | npm could not be asked: usually no network. Nothing changed. Show the user the `npm view` command it printed. |
| "That did not work", with the install command | The package manager failed: usually no network, or a registry that needs a login. Nothing in the project changed. Show the user the command and the package manager's last lines, which it prints under the command. |
| "stopped before changing anything", with files in `.uxagent/.library/` | A library file was edited in this project, so setup did not overwrite it. The new package is installed; the skills and docs are not updated yet. Use [`/uxagent-customize`](../uxagent-customize/SKILL.md) ("An edit under `.uxagent/.library/` stopped setup"), then run `npx uxagent setup`. |
| `Question:` blocks from setup, and exit code 3 | Setup needs an answer, usually about a package the new version's scripts need. Ask the user as [`/uxagent-setup`](../uxagent-setup/SKILL.md) describes ("When setup asks"), then run `npx uxagent setup` with the answer. |
| "Since Y, uxagent changed its own version of …" | Step 4. |
| "Changed in this project, and left as it is" (or "as they are") | A stub, a Cursor rule, or an entry file was edited here. Setup left it alone. Mention it; `npx uxagent setup --reset <file>` takes uxagent's version if the user wants it. |

When it is done, `npx uxagent setup --check` exits 0.

### 4. Go through the customizations uxagent changed

An update does not touch a script or a skill the project customized, so uxagent's changes
to its own version of it have not arrived. Setup lists each one with a command:

```bash
npx uxagent customize scripts/<name> --changes --since <the version before>
```

For each one, follow step 3 of [`/uxagent-customize`](../uxagent-customize/SKILL.md):
read the changes, tell the user what uxagent changed and whether it matters here, and
bring across what they want, by hand. Nothing has to be brought across.

If the list is long, start with scripts: a customized script that misses a fix runs
wrong, while a customized skill only reads differently.

### 5. Check the project still works

- Run `npx uxagent setup --check`. It should say "up to date".
- If the project uses the validator, run `npx uxagent design-validator`. A new version
  can find things the old one did not. Treat what it reports as on any other day: see the
  uxagent section of `AGENTS.md`.
- Run the checks of each app that is wired (`lint`, `check`, `build`, by role, from
  `commands` in `.uxagent/config.json`).
- Run [`/uxagent-setup`](../uxagent-setup/SKILL.md) if setup said it added rows to
  `.uxagent/setup-status.md`: the new version has setup items this project has not seen.

### 6. Leave it reviewable

Tell the user what changed, in a few lines: the version, what setup updated, and what was
decided about each customization. The update is an ordinary set of changes in git
(`package.json`, the lockfile, `.uxagent/.library/`, `.uxagent/lock.json`, and whatever
you brought across). Commit it as the project's workflow says, or leave that to the user
when they have not asked you to commit.

## Going back

Before the update is committed, git undoes it: discard the changes, then install again so
`node_modules` matches the lockfile. After it is committed, revert the commit and install
again. `.uxagent/lock.json` has to go back together with `.uxagent/.library/`, never one
without the other.

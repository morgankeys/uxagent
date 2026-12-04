---
name: uxagent-customize
description: Make one of uxagent's skills or scripts this project's own, so it can be changed here, and look after the ones the project already has. Runs `npx uxagent customize`, which copies the skill or script into `.uxagent/customizations/`, points the agent tools at that version, lists the customizations, shows what uxagent changed in its own version, compares the two, and goes back to uxagent's. Use when the user invokes /uxagent-customize, wants a skill or a uxagent command to work differently in this project, asks why an edit under `.uxagent/.library/` stopped setup, or wants to see or take uxagent's changes to something the project customized. Do not use it to add the project's own docs or conventions (those are new files in `.uxagent/customizations/`), or to update uxagent (that is /uxagent-update).
---

# /uxagent-customize

uxagent's skills are in `.uxagent/.library/skills/`, and its scripts run from the
installed package. Both are uxagent's: an update replaces them, and neither is edited.
To change what one does in this project, make it the project's own first.
`npx uxagent customize` does that: it copies the skill or the script into
`.uxagent/customizations/`, which uxagent never writes to, and from then on the project's
version is the one agents read and the command runs.

The cost is that uxagent's later changes no longer reach that skill or script. Nothing is
merged. After an update the project reads what uxagent changed and brings across what it
wants by hand. So customize what the project really needs to work differently, and leave
the rest alone.

**Read [`guiding-users.md`](../../context/guiding-users.md) first** when the user is not
a developer. Say what will change in plain words, and do the commands yourself.

## What can be customized

| What | Where the project's version goes | How |
| --- | --- | --- |
| A skill | `.uxagent/customizations/skills/<name>/` | `npx uxagent customize skills/<name>` |
| A script (what `npx uxagent <command>` runs) | `.uxagent/customizations/scripts/<name>/` | `npx uxagent customize scripts/<name>` |

`<name>` is the skill's name, with its `uxagent-` when it has one
(`uxagent-stack-setup`, `design-tokens`). A script has the name of its skill.

- **A skill and its script are separate.** Customizing one leaves the other uxagent's.
  Change the script when the command should do something else. Change the skill when the
  agent should work differently. Do both when a change to the script changes what the
  skill should tell the agent; the command reminds you.
- **Docs are not customized.** The context, reference, and prompt docs in
  `.uxagent/.library/` are added to, not changed. Put what this project adds in a file of
  its own in `.uxagent/customizations/context/`, `reference/`, or `prompts/`, and give it
  a row in the project's part of `AGENTS.md`, outside the uxagent section, saying when to
  load it.
- **`npx uxagent setup`, `update`, and `customize` are not customized.** They always run
  from the package. Their skills can be.

## Steps

### 1. See what the project has

```bash
npx uxagent customize
```

It lists every customization, and marks the ones whose uxagent version the installed
release changed. With none, it says so.

### 2. Make a skill or a script the project's own

Before you run it, tell the user what it means: this project gets its own version, and
uxagent's updates to that skill or script stop arriving on their own. Ask before you go
ahead, unless they asked for exactly this.

```bash
npx uxagent customize skills/<name>
```

```bash
npx uxagent customize scripts/<name>
```

Then:

1. **Commit before you edit.** The copy is uxagent's version as it is now. Committed
   first, git shows the project's changes apart from it, which is the record of what the
   project changed. If the project uses uxagent's git workflow, follow
   [`git-workflow.md`](../../context/git-workflow.md).
2. **Make the change** in the project's version, never in `.uxagent/.library/` or
   `node_modules/`.
3. **For a skill,** the command also rewrote the copy's links so they still reach the
   library's docs, turned the library's file into a pointer to the project's version, and
   pointed the skill stubs and `AGENTS.md` at it. When you add a link to the project's
   version, check that it resolves from where that file is.
4. **For the validator's script** (`scripts/design-validator`), run
   `npx uxagent editor-setup` afterwards. The editor loads the validator's rules from the
   script's folder, and that command points it at the project's version.

What it printed, and what to do:

| It printed | What to do |
| --- | --- |
| "is now this project's own" | Done. Carry on with the list above. |
| "is already this project's own" | Nothing changed. Edit the version that is there. |
| "stopped before changing anything", with files in `.uxagent/.library/` | Other library files were edited here. Deal with each as it says (customize that skill, or reset the file), then run the command again. |
| "is off in this project" | The skill's module is off or the skill is opted out. Turn it on in `.uxagent/config.json` first, if the user wants it. |
| "always runs from the uxagent package and cannot be customized" | It is one of `setup`, `update`, or `customize`. Offer to customize its skill instead, if that is what they need. |

**An edit under `.uxagent/.library/` stopped setup.** Setup does not overwrite an edited
library file, and does not go on around it. For a skill, `npx uxagent customize
skills/<name>` keeps the edit: the project's new version starts with it. To drop the edit
instead, run the `npx uxagent setup --reset` command setup printed. For a doc, move what
was added into a file in `.uxagent/customizations/`, then reset the doc. Ask the user
which they want; never choose for them.

### 3. After uxagent was updated

An update names each customization whose uxagent version changed, with the command that
shows the changes:

```bash
npx uxagent customize skills/<name> --changes
```

`--changes` shows what the installed release changed, file by file. `--since <version>`
shows every release after that version. Then:

1. Read the changes, and tell the user in a sentence or two what uxagent changed and
   whether it matters for what this project changed.
2. Bring across what they want, by hand, into the project's version. A fix to something
   the project did not touch is usually worth taking. A change to the part the project
   rewrote is a judgment: say what each side does and ask.
3. To see where the project's version now stands against uxagent's:

   ```bash
   npx uxagent customize skills/<name> --compare
   ```

4. To take uxagent's version of one whole file, and give up the project's changes to
   that file: `npx uxagent customize skills/<name> --take <file>`. It asks first. Pass
   `--yes` only after the user has said yes.

Nothing has to be brought across. A customization that works can stay as it is.

### 4. Go back to uxagent's version

```bash
npx uxagent customize skills/<name> --remove
```

It deletes the project's version and uxagent's takes its place: for a skill, the library's
file, the stubs, and `AGENTS.md` point back. What the project changed is gone unless it
is committed in git, so the command asks first. Read the user what it will delete, and
pass `--yes` only after they have said yes. After removing the validator's script, run
`npx uxagent editor-setup` again.

If `--compare` says the project's version is the same as uxagent's, suggest removing it:
an unchanged customization only stops updates.

## When the command asks

With no terminal, `--take` and `--remove` print a `Question:` block and exit with code 3,
having changed nothing. Ask the user that question in plain words, then run the command
again with `--yes` if they agree.

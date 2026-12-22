---
name: uxagent-create-prototype
description: Create a new prototype workspace in a new folder, starting from nothing. Runs `npx uxagent create-prototype <name>`, which makes the folder, sets uxagent up in it in Prototype mode (design system and UX content at the top, all code under Code/, one folder per prototype), and makes the first git commit. Use when the user invokes /uxagent-create-prototype, or asks for a new, separate workspace or folder to prototype in. Do not use it to add a prototype to a workspace that already exists (that is /uxagent-stack-setup), or to set uxagent up in a codebase that is already there (that is /uxagent-setup).
---

# /uxagent-create-prototype

Makes a new prototype workspace: a folder with the design system and the UX content at
the top, where they are easy to find, and all code under `Code/`, one folder per
prototype. The code can be thrown away and built again; the design system and the UX
content stay.

The command does the work. This skill decides whether it is the right command, asks the
two things it needs, and leads the user to the next step. Read
[`guiding-users.md`](../../context/guiding-users.md) first: the person asking is often a
designer who has not set up a project before.

## Is this the right skill

| The user wants | Use |
| --- | --- |
| A new, separate place to prototype, starting from nothing | This skill. |
| Another prototype in a workspace that already exists (it has `.uxagent/` and `Code/`) | [`/uxagent-stack-setup`](../uxagent-stack-setup/SKILL.md), in that workspace. |
| uxagent in a codebase that is already there | [`/uxagent-setup`](../uxagent-setup/SKILL.md). It installs around the code. |

If you are working inside a uxagent project now, a new workspace cannot go inside it. Make
it beside the project, not in it: the command refuses otherwise and says so.

## Steps

### 1. Settle the name and the place

Ask what the workspace is for, and suggest a short folder name from the answer: lowercase
words joined by dashes, such as `checkout-redesign`. Say where the folder will be made
(the folder you run the command in) and check that is where the user wants it.

Then ask whether they already have a design system, in Figma or in code. If they do, the
answer is `none`, and [`/uxagent-setup`](../uxagent-setup/SKILL.md) brings theirs in
afterwards. If they don't, offer the starters, each in one line (shadcn/ui: React
components on Tailwind, a neutral theme in Light and Dark, and a Figma file to copy), and
say a starter is copied once and is theirs to change after. The command lists the starters
it has in its `--starter` question when it is run without that answer.

With a starter, ask how they want its components in code. Recommend `default` (the
starter's own stack: each React prototype gets its components); `none` gives a written
description of each component instead, for a team that will build them in another stack.

### 2. Run the command

```bash
npx uxagent create-prototype <name> --starter <name|none> [--starter-stack <default|none>] --packages add
```

`--starter` and `--starter-stack` are the answers from step 1. Without them, the command
asks: with no terminal it prints the question, creates nothing, and exits with code 3.

`--packages add` installs uxagent and the packages its design check runs on into the new
workspace. They are development tools and never part of what the user builds. It needs an
internet connection. `--packages skip` leaves them out, and works only where uxagent is
already installed for the new folder (in a folder above it, say). Run through `npx` with
nothing installed, it stops and creates nothing, because a workspace cannot be set up
without uxagent: with no connection, wait for one.

Read everything it prints, then act on it:

| It printed | What to do |
| --- | --- |
| `Question:` blocks, and it exited with code 3 | Nothing was created. Ask the user the question in plain words, then run the command again with the flag its `Answer with:` line names. |
| "already exists here" | A folder of that name is there. Ask for another name. Do not delete the folder. |
| "is inside a uxagent project" | Run it from a folder outside that project. |
| "needs these places to itself" (or "this place") | It was run with no name, in a folder that has files where the workspace's own would go. Nothing was written. Read the user the list, and offer a new folder with a name instead. Never move or delete their files to make room unless they ask. |
| "Not saved in git" | The workspace is set up, but the first commit was not made. The lines after it say why and give the commands. If git needs the user's name and email, ask for them and run the `git config` lines it shows; then run the commit. |
| "one step did not finish" | The workspace is there. The lines above say which step (usually adding packages, when there is no connection) and what to run. |
| "The workspace is in …" | It worked. Go on to step 3. |

Run with no name, the command sets up the folder it is in. Use that when the user has
already made an empty folder, or cloned an empty repository, and is working in it.

### 3. Hand over

Tell the user, in a sentence or two, what they now have: a folder for their design
system, one for their users and content, and one where prototypes will go. Skip the list
of files.

The new workspace has its own agent instructions and skills, which load when an agent is
started in that folder. So the next step happens there:

1. Ask the user to open the new folder in their editor and start a new chat in it.
2. There, `/uxagent-stack-setup` creates the first prototype, and `/uxagent-setup` brings
   in their design system and walks them through the rest.

If you can keep working in the new folder from here, run every later command from inside
it, and read its `AGENTS.md` before anything else.

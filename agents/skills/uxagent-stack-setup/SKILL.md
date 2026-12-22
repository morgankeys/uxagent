---
name: uxagent-stack-setup
description: Create a prototype in a prototype workspace: ask what the user is making, recommend what to build it with (React, Vue, or plain HTML and CSS) in plain words, then run `npx uxagent stack-setup`, which scaffolds the code in Code/<name>/, installs it, records it as an app in .uxagent/config.json with its stack and commands, and loads the design tokens. Use when the user invokes /uxagent-stack-setup, when a prototype workspace has no prototype yet and work in code is asked for, when /uxagent-setup reaches the stack-choice item in Prototype mode, or when the user wants another prototype beside the ones they have. Only for a workspace in Prototype mode; in an existing codebase the stack is recorded by /uxagent-setup instead.
---

# /uxagent-stack-setup

Creates a prototype: a small codebase of its own in `Code/<name>/`, ready to run and wired
to the workspace's design system. A workspace can hold several; they share the design
system and the UX content, and each can be thrown away and built again.

The command does the mechanical part. This skill does what a command cannot: finding out
what the user is making, recommending what to build it with, and leading them through
what follows. Read [`guiding-users.md`](../../context/guiding-users.md) first.

## Before you start

Run `npx uxagent setup --status` and read its first lines.

| It says | Then |
| --- | --- |
| `mode: prototype` | Carry on. The `App` lines are the prototypes already here. |
| `mode: production` | This skill does not apply: the codebase is already there. Record its stack with [`/uxagent-setup`](../uxagent-setup/SKILL.md). |
| No `.uxagent/config.json` found | There is no workspace yet. Use [`/uxagent-create-prototype`](../uxagent-create-prototype/SKILL.md) first. |

## Steps

### 1. Find out what they are making

Never open with a list of frameworks. Ask about what the user knows:

- What are they prototyping: one page, a flow of a few screens, or something larger?
- Who will see it, and will a team build the real thing from it? If so, what does that
  team build with?
- Is there a product it should feel like part of?

### 2. Recommend one

To see the stacks offered now, with what each is good and less good at, run the command
with no answers. Without a terminal it prints its questions and changes nothing:

```bash
npx uxagent stack-setup
```

Use what it prints; do not describe the stacks from memory. Then recommend one, with a
one-line reason in the user's terms, and go with it unless they object:

- **The default** fits most prototypes. Recommend it when nothing below applies, and say
  why in a sentence: it is the most widely used, so tools and agents handle it best.
- **The team's own framework**, when a team will take the prototype over and the command
  offers what they use. What the prototype is built with then matches what they know.
- **No framework**, for a single page or a small visual experiment, when the user wants
  the least machinery and will not grow it into several screens.

Every stack the command offers works with uxagent's scripts as they are. If the user
needs one it does not offer, see "Another stack" below.

**In a workspace started from a starter design system** (`starter` in
`.uxagent/config.json`, with `"stack": "default"`), the starter's theme is built on
Tailwind, so every prototype gets Tailwind v4 and the starter's fonts, whatever its stack.
A React prototype also gets the starter's components, ready to import
(`@/components/ui/…`), and the command records each one's file in the Code column of
`design-system/guidelines/components.md`. It names any row it left alone because the row
was changed in the workspace; add the file to those by hand if it belongs there. Vue and
plain HTML get no components, because the starter's are React. The blank starter page is
written with Tailwind classes in every stack. So recommend
React there unless the user has a reason not to, and say they can still write CSS modules
or style blocks beside Tailwind.

Agree a name too: short, lowercase, words joined by dashes, after what the prototype
explores (`checkout`, `onboarding-v2`). It becomes the folder name.

### 3. Run the command

```bash
npx uxagent stack-setup --name <name> --stack <stack>
```

It needs npm and an internet connection, and takes a minute or two. Read everything it
prints, then act on it:

| It printed | What to do |
| --- | --- |
| `Question:` blocks, and it exited with code 3 | Nothing was changed. Ask the user what is still open, then run it again with the flags its `Answer with:` lines name. |
| "cannot be a prototype's name", "already has a prototype called", or "already exists" | Agree another name. Never delete a folder to make room. |
| "the prototype was not created. Nothing was changed" | The scaffolding tool did not run, usually for want of a connection. Nothing is left behind. Fix the cause it shows and run the command again. |
| "its packages were not installed" | The prototype is there and recorded, but will not start. Run the `npm --prefix … install` line it gives. |
| "`npx uxagent setup` did not finish" | Run `npx uxagent setup` and deal with what it reports, as [`/uxagent-setup`](../uxagent-setup/SKILL.md) step 1 says. |
| "created the prototype" | It worked. Go on to step 4. |

### 4. Finish what the command cannot

- **Show it running.** Start the prototype with the command under "Start it", and give the
  user the address to open. Say in a sentence what they are looking at: a blank starter
  page, which the first screen will replace. It is blank on purpose. The scaffolder's own
  demo page is styled without the design system and fails the design check, so the
  command swaps it for a page that passes.
- **The design tokens.** If it printed "Design tokens: not loaded yet", the token
  stylesheet did not exist. Once the tokens are built
  ([`design-tokens`](../design-tokens/SKILL.md)), open the stylesheet it named and remove
  the comment marks around the `@import` line. That one line loads the tokens, and the
  build fails if it names a file that is not there, which is why it starts commented out.
  In a workspace started from a starter, also uncomment the base layer below it, as the
  stylesheet's comments say: it uses the theme's colours.
- **`ARCHITECTURE.md`.** Under "Prototypes", add one line for the new prototype: what it
  explores, and whether it is the current one. Write prose only. What it is built with and
  its commands are in the config, and are not repeated there.
- **Save it.** Commit the new prototype, following
  [`git-workflow.md`](../../context/git-workflow.md).
- **Carry on with setup.** [`/uxagent-setup`](../uxagent-setup/SKILL.md) picks up from
  here: the stack is recorded, so the token pipeline and the checks come next.

Tell the user what they have now in terms they can check: "your prototype is running at
this address, and it will pick up your colors and type as soon as they are in."

## What the command records

The config is the one record of a prototype. Under `apps` in `.uxagent/config.json`:

| Key | Holds |
| --- | --- |
| `name` | The prototype's name, which `--app <name>` takes. |
| `path` | Its folder, `Code/<name>`. |
| `stack` | `framework`, `language`, and `styling`. Skills that need to know what the code is built with read it here. |
| `commands` | `dev`, `build`, and `check`, written to run from the workspace root. The other roles stay `null` until their skill wires them. |

It also tells the validator about the prototype, under `validate`: its global stylesheet
goes in `globalStylesheets`, so the validator knows which styles are global, and its build
output folder goes in `ignore`, because generated CSS is not checked.

## Several prototypes

Run the command again for each one. With more than one, a command that works on a single
prototype needs to be told which: `npx uxagent design-validator --app <name>`. Without
`--app`, the validator checks them all.

To remove a prototype, run:

```bash
npx uxagent stack-setup --remove <name>
```

It deletes `Code/<name>/`, takes the prototype out of `.uxagent/config.json` (its entry
under `apps` and its lines under `validate`) and its starter components' paths out of the
registry's Code column, and runs setup. Registry rows you added that point into the
removed prototype are left: `npx uxagent design-catalog` lists them under "the code path
does not exist". It asks first, and says
whether the folder holds changes that are not committed, which cannot be brought back.
Put that question to the user in plain words; add `--yes` only once they have said yes.
Afterwards run `npx uxagent design-validator`, so the backlog stops listing its files.

## Another stack

When the user needs a stack the command does not offer, in Prototype mode:

1. Scaffold it with that stack's own, current scaffolding command, from its
   documentation, into `Code/<name>/`. Pin the version you ran.
2. Record it under `apps` in `.uxagent/config.json` with the keys in the table above. Under
   `validate`, name its global stylesheet in `globalStylesheets` and its build output
   folder in `ignore`.
3. Import the token stylesheet (`design-system/tokens/tokens.css`) at the top of that
   global stylesheet, once it exists.
4. Run `npx uxagent setup`, so `AGENTS.md` and the editor rules name the new folder.

uxagent's scripts read CSS, CSS modules, and Svelte, Vue, and Astro style blocks as they
are, inline styles written as `style={{ … }}` in `.jsx` and `.tsx` files, and Tailwind 4
classes. A stack styled another way (another utility library, styled-components or another
CSS-in-JS library) needs the validator's script changed first (see [`/design-validator`](../design-validator/SKILL.md) and
[`/uxagent-customize`](../uxagent-customize/SKILL.md)), and tell
the user that cost before they choose.

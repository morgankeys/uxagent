# Prototype workspace

A place to build prototypes with an AI agent, on top of your own design system. It was set
up with [uxagent](https://github.com/morgankeys/uxagent). This file is yours: change its title,
and say here what you are prototyping.

## What is where

| Folder | What it holds |
| --- | --- |
| `design-system/` | Your design system: the colors, type, and spacing exported from Figma (`tokens/`), the rules for using them (`guidelines/`), and the list of components. |
| `ux/` | Who you are designing for and how the product talks: example users and organizations, flows, patterns, and content guidelines. |
| `Code/` | The prototypes, one folder each. Everything in here can be thrown away and built again from the two folders above. |
| `.uxagent/` | uxagent's own files: its settings, the skills your agent uses, and the scripts behind the commands. You rarely need to open it. |

`AGENTS.md` tells agents how to work here, and `ARCHITECTURE.md` describes the layout for
them in more detail.

## Getting started

Open this folder in an editor that has an AI agent, such as Claude Code or Cursor. Then:

1. **Create a prototype.** Ask your agent to run `/uxagent-stack-setup`. It asks what you
   are making, recommends what to build it with, and sets up the code. Without an agent,
   run `npx uxagent stack-setup` in a terminal in this folder and answer its two questions.
2. **Bring in your design system.** Ask your agent to run `/uxagent-setup`. It walks you
   through the rest one step at a time, starting with the colors, type, and spacing from
   your Figma file. `npx uxagent setup --status` shows what is left. If you chose a
   starter, your design system is already here; `design-system/starter.md` covers its Figma
   file.
3. **Build.** Describe a screen to your agent. It builds the screen in the prototype with
   your design system, and checks its own work against it.

## Everyday commands

Run these in a terminal in this folder, or ask your agent to.

| To | Run |
| --- | --- |
| See a prototype in the browser | `npm --prefix Code/<name> run dev`, with the prototype's folder name in place of `<name>`. Open the address it prints. Stop it with Ctrl+C. |
| Add another prototype | `npx uxagent stack-setup` |
| Update colors, type, and spacing after a new export from Figma | `npx uxagent design-tokens` |
| Check the prototypes against the design system | `npx uxagent design-validator` |
| See what is left to set up | `npx uxagent setup --status` |

## Several prototypes

Each prototype is its own folder under `Code/`. They share the design system and the UX
content, so you can try one idea two ways, or start over, without setting those up again.

To throw a prototype away, ask your agent to remove it, or run
`npx uxagent stack-setup --remove <name>`. It asks before it deletes anything.

## On another computer

After copying or cloning this folder, run `npm install` here, then
`npm --prefix Code/<name> install` for each prototype.

## Saving your work

Work here is saved with git, in steps that can be undone. Your agent saves as it goes; you
do not need to learn git to start.

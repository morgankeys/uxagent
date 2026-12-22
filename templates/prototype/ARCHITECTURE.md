# Architecture

How this prototype workspace is laid out and run. Written for agents and the workspace's
owner. Verify every claim against the files before editing.

## What this workspace is for

<!-- In a few sentences: what is being prototyped here, for whom, and what a finished
     prototype should show. -->

## Layout

| Folder | Holds |
| --- | --- |
| `design-system/` | The design system: token exports and the generated token CSS, guidelines, the component registry. "In this codebase" in its `README.md` says how the prototypes implement it: styling rules, validation, the component catalog, token maintenance. |
| `ux/` | Example users and organizations, flows, patterns, and the content guidelines. |
| `Code/` | The prototypes, one folder each. Nothing here is a source of truth: a prototype can be deleted and built again from the two folders above. |
| `.uxagent/` | uxagent's settings, skills, scripts, and docs for this workspace. |

## Prototypes

Each prototype is a folder under `Code/` and an entry under `apps` in
`.uxagent/config.json`. That entry is the record of the prototype: its folder (`path`),
what it is built with (`stack`: framework, language, styling approach), and its commands.
`npx uxagent setup --status` prints it. Those facts are not repeated here.

- **Add one:** `npx uxagent stack-setup` (the `/uxagent-stack-setup` skill) creates the
  code in `Code/<name>/` and records it.
- **Remove one:** `npx uxagent stack-setup --remove <name>` deletes its folder and takes it
  out of `.uxagent/config.json`. It asks first.
- **Work on one of several:** commands that act on one prototype take `--app <name>`.

<!-- One line per prototype: what it explores, and whether it is the current one or kept
     for reference. -->

## Inside a prototype

<!-- The folders inside a prototype and what lives in each: pages, components, styles.
     Say where a new component and its styles go. If the prototypes differ, say so for each. -->

## Quick Start

Run these from the workspace root.

```bash
# 1. Install uxagent and the packages its checks need:
npm install
# 2. Create the first prototype (asks what to build it with):
npx uxagent stack-setup
# 3. Start a prototype, then open the address it prints:
npm --prefix Code/<name> run dev
```

On another computer, after cloning: run `npm install` here, then
`npm --prefix Code/<name> install` for each prototype.

## Commands

Two commands are the same in every project:

| Command | What it does |
| --- | --- |
| `npx uxagent design-tokens` | Unpack the token source (a Figma variables export, by default), regenerate the token CSS and the token manifest, and check that no translucent color lost its alpha. |
| `npx uxagent design-validator` | Run design-system validation on every prototype and rewrite `design-system/deviations-backlog.md`. Exits 0 with deviations present, 1 on a scoping error; `--strict` also exits 1 on any deviation (local only). `--app <name>` checks one prototype. |

Every other command belongs to a prototype. Docs, skills, and CI name those by **role**,
never by tool. Each entry under `apps` in `.uxagent/config.json` maps the roles to its real
commands in `commands`; keep it current when the stack changes. `null` means the role
isn't wired yet, and `"n/a"` means the prototype will never have it. Commands are written
to run from the workspace root.

| Role | What it must do |
| --- | --- |
| `dev` | Start the local dev server. Say how to pass a different port. |
| `build` | Produce the production build. |
| `lint` | Formatting check, code lint, and CSS validity. Technical only; design-system findings belong to the validator. |
| `check` | Type or template check, if the stack has one. |
| `stories` | Start the component workbench (Storybook by default) locally. Like `dev`, the only place it renders. |
| `stories-build` | Build the workbench to its static folder and check every story renders. |
| `connect` | Validate the Figma Code Connect files without publishing. `npx figma connect publish` publishes them to Figma: local only, needs `FIGMA_ACCESS_TOKEN` in the workspace's root `.env`. |

The last three stay off until they are turned on: `stories` and `stories-build` by
`/design-catalog`, `connect` by `/figma-connect`. `connect` becomes `n/a` if the workspace
doesn't use Figma.

## Typical loops

- **After a new token export:** `npx uxagent design-tokens`, then
  `npx uxagent design-validator`. Each prototype's global stylesheet imports the generated
  token CSS, so every prototype picks the change up.
- **Before committing component or style changes:** `npx uxagent design-validator`, and
  the prototype's `lint` and `check` commands once they are wired.

Stack quirks that cost someone time are learned conventions: record them in
`.uxagent/customizations/context/`, not here.

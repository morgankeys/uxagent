# Architecture

How this project is built and run. Written for agents and the project's owner. Fill in
each section for the stack in use, and verify every claim against the code before editing.

How the UI implements the design system (styling rules, validation, the component
catalog, token maintenance) is in "In this codebase" in `design-system/README.md`.

## TL;DR

<!-- Stack in one line, the non-negotiables that are specific to this stack, and the key
     commands from the Commands section below. -->

## Stack

<!-- Framework, language, styling approach, token tool, and anything else an agent must
     know before editing. Versions where they matter. -->

## Project Structure

<!-- The folders under the source folder and what lives in each: pages, components, styles,
     generated token CSS, scripts. Mark generated folders. -->

## Quick Start

<!-- Fill in: install dependencies, run `tokens`, run `dev`, open the dev server's address. -->

```bash
# 1. Install dependencies: <fill in>
# 2. Generate tokens:      <tokens>
# 3. Start the dev server: <dev>
```

## Commands

Docs, skills, and CI name commands by **role**, never by tool. `commands` in
`.uxagent/config.json` maps each role to this project's real command; keep it current when the
stack changes. `null` means the role isn't wired yet, and `"n/a"` means the project will
never have it.

| Role | What it must do |
| --- | --- |
| `dev` | Start the local dev server. Say how to pass a different port. |
| `build` | Produce the production build. Runs `tokens` first, then the alpha regression guard. |
| `lint` | Formatting check, code lint, and CSS validity. Technical only; design-system findings belong to `validate`. |
| `check` | Type or template check, if the stack has one. |
| `tokens` | Unpack the token source (a Figma variables export, by default) and regenerate the token CSS. |
| `validate` | Run design-system validation and rewrite `design-system/deviations-backlog.md`. Exits 0 with deviations present, 1 on a scoping error; `validate --strict` also exits 1 on any deviation (local only). The default is `npx uxagent design-validator`. |
| `stories` | Start the component workbench (Storybook by default) locally. Like `dev`, the only place it renders. |
| `stories-build` | Build the workbench to its static folder and check every story renders. |
| `connect` | Validate the Figma Code Connect files without publishing. `connect --publish` publishes them to Figma: local only, needs `FIGMA_ACCESS_TOKEN` in the project's root `.env`. |

The last three stay off until `/design-catalog` turns them on. `connect` becomes `n/a`
if the project doesn't use Figma.

## Gotchas

<!-- Stack quirks that cost someone time: environment variables, system binaries a script
     shells out to, framework behaviour that surprised you. One short entry each. -->

## Build & Dev Workflow

<!-- Commands reference, the order things run in during `build`, and the typical loops:
     after a new token export, before committing component changes. -->

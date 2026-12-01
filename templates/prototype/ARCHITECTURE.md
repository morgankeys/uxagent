# Architecture

How this project is built and run. Written for agents and the project's owner. Fill in
each section for the stack in use, and verify every claim against the code before editing.

How the UI implements the design system (styling rules, validation, the component
catalog, token maintenance) is in "In this codebase" in `design-system/README.md`.

## TL;DR

<!-- Stack in one line, the non-negotiables that are specific to this stack, and the key
     commands from the Commands section below. -->

## Stack

The framework, language, and styling approach of each app are recorded as its `stack`
under `apps` in `.uxagent/config.json`. Skills read them there.

<!-- Framework, language, and styling approach are in the config. Here: versions where
     they matter, and anything else about the stack an agent must know before editing. -->

## Project Structure

<!-- The folders under the source folder and what lives in each: pages, components, styles,
     generated token CSS, scripts. Mark generated folders. -->

## Quick Start

<!-- Fill in: install dependencies, generate the tokens, run `dev`, open the dev server's address. -->

```bash
# 1. Install dependencies: <fill in>
# 2. Generate tokens:      npx uxagent design-tokens
# 3. Start the dev server: <dev>
```

## Commands

Two commands are the same in every project:

| Command | What it does |
| --- | --- |
| `npx uxagent design-tokens` | Unpack the token source (a Figma variables export, by default), regenerate the token CSS and the token manifest, and check that no translucent color lost its alpha. |
| `npx uxagent design-validator` | Run design-system validation on every app and rewrite `design-system/deviations-backlog.md`. Exits 0 with deviations present, 1 on a scoping error; `--strict` also exits 1 on any deviation (local only). `--app <name>` checks one app. |

Every other command belongs to an app. Docs, skills, and CI name those by **role**, never
by tool. Each app under `apps` in `.uxagent/config.json` maps the roles to its real
commands in `commands`; keep it current when the stack changes. `null` means the role
isn't wired yet, and `"n/a"` means the app will never have it.

| Role | What it must do |
| --- | --- |
| `dev` | Start the local dev server. Say how to pass a different port. |
| `build` | Produce the production build. Regenerates the tokens first with `npx uxagent design-tokens`. |
| `lint` | Formatting check, code lint, and CSS validity. Technical only; design-system findings belong to the validator. |
| `check` | Type or template check, if the stack has one. |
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

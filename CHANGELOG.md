# Changelog

What changed in each release of uxagent, for the people who use it. Versions follow
[semantic versioning](https://semver.org/); while the version starts with `0.`, any
minor release (0.1 to 0.2) can change how things work.

`changes/` holds a second, machine-readable log, one file per release, that
`npx uxagent customize --changes` reads to show what changed in a skill or script you
customized.

## 0.1.0-alpha.2 (unreleased)

- `npx uxagent design-tokens` can write a Tailwind v4 theme. Set `tokens.engine` to
  `"tailwind"` in `.uxagent/config.json` and mark the collection that mirrors Tailwind's
  defaults with `"tier": "primitive"`. The build then writes only the semantic tier, to
  `theme.css`, with the names Figma declares and no namespace: values per mode under
  `:root` and `.dark`, the colours mapped under `@theme inline`, and names in Tailwind's
  namespaces under `@theme`. This is the token build for the shadcn starter.

## 0.1.0-alpha.1 (2026-12-09)

The first alpha, for testers, on npm under `next`: `npm install -D -E uxagent@next`.

## 0.1.0 (unreleased)

The first release.

- `npx uxagent setup` installs uxagent into a repo, in one of two modes:
  - **Production mode**, around an existing codebase. The code stays where it is.
  - **Prototype mode**, a new workspace for prototypes, one per folder under `Code/`.
    `npx uxagent create-prototype <name>` makes the workspace from nothing.
- Skills for Claude Code, Cursor, Copilot, Gemini, and Antigravity, with a command
  behind each one that has a deterministic part:
  - `/uxagent-setup` walks through the rest of the setup and keeps track of what is left.
  - `design-tokens` turns Figma variable exports into CSS custom properties.
  - `design-validator` checks styles and components against the design system, and
    `design-add-components` adds components to its registry.
  - `design-catalog`, `design-export`, `figma-connect`, `figma-import`, and
    `figma-styles` connect the design system to Figma, a component catalog, and
    prototyping tools.
  - `uxagent-stack-setup`, `uxagent-editor-setup`, and `uxagent-pr` set up prototypes,
    editors, and pull requests.
- `npx uxagent update` installs the newest version and brings the project's skills and
  docs along with it.
- `npx uxagent customize` makes a skill or script the project's own, and the change log
  shows what a later release changed in it.

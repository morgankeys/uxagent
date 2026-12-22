# Component catalog

How the project's components are catalogued: the component registry, the component
workbench (Storybook by default), and Figma Code Connect. Read this before adding a
component, a story, or a Code Connect file, or before turning these tools on for a stack.

uxagent installs none of the tools by itself. The registry is plain docs and works from day one; the
workbench is turned on with `/design-catalog` and Code Connect with `/figma-connect`, once
their inputs exist. How they are set up here is recorded under "Component catalog" in
`design-system/README.md`.

This file holds the rules, and is the only place they are stated. The steps for turning
the tools on are in [`design-catalog`](../skills/design-catalog/SKILL.md) (the workbench)
and [`figma-connect`](../skills/figma-connect/SKILL.md) (Code Connect); facts
about the tools themselves (gotchas, add-ons, setup by stack, plans) are in
[`tooling.md`](../reference/tooling.md#component-catalog). Other files link here
rather than restating a rule.

## Why

- **Reuse instead of recreating.** A story per component gives people and agents one place
  to see what exists and how each variant looks.
- **Designs come back as this project's components.** With Code Connect mappings
  published, the Figma tools return the project's own components when an agent implements
  a design, instead of generic markup.

## The pieces and what turns each on

| Piece | Needs | Turned on by |
| --- | --- | --- |
| Registry | Nothing | Already on: `design-system/guidelines/components.md` |
| Workbench | At least one component in the project's code | `/design-catalog` |
| Code Connect | At least one component, and a Figma library recorded as `figma.library` in `.uxagent/config.json` (see [`design-system.md`](design-system.md#figma-sources)) | `/figma-connect`, for one component or all |

The pieces turn on independently and in any order. A missing input is not an error: skip
that piece, leave its registry column empty, and let a later run of the skill that turns
it on fill the gap. A Figma library that arrives after the components are built only needs
its links added to the registry and `/figma-connect` run.

## The registry

One table in `design-system/guidelines/components.md`, plus one property mapping per
component with variants. It is the record the workbench and Code Connect are generated
from.

- **Rows come from evidence.** Add a row for a component that exists in Figma or in
  the project's code, never for one you expect to need. Code paths in the registry are
  relative to the project root.
- **The Figma column links to where the main component lives.** Core components live in
  the library file. A project-specific component, designed for this project, lives in
  the site file. Both get a row, a story, and a Code Connect file in the same way.
- **Leave a column empty rather than guess.** Never invent a Figma node link, a code path,
  or a story id. A component in Figma but not in code, or the reverse, is a useful gap to
  see.
- **Property mappings are stack-neutral.** Each Figma variant property maps to the
  component's `data-*` variant attribute (see
  [`design-system.md`](design-system.md#component-variants)), so the mapping can be
  written from the Figma side before any code exists.
- **Status columns** use the values defined in the registry's own comment.

## Rules once the tools are on

- **One change, one component, everything with it.** A component added to the project's code gets, in
  the same change: its registry row, a story, and a Code Connect file if its Figma column
  has a node link.
- **Stories sit next to their component** (`<Component>.stories.*`, or named after the
  component's file: `button.stories.tsx` beside `button.tsx`) and render it through
  its props and `data-*` attributes, one control per variant axis in the property
  mapping. They add no styles of their own; any wrapper styling follows the same token
  rules as components.
- **The workbench loads the real styles.** Its preview imports the global stylesheet and
  the generated token CSS, so a story looks like the project.
- **Story fixtures are sample content.** Real pages never import a story or its
  fixtures.
- **The workbench never ships with the project.** Its static build is never deployed with
  `build`. A hosted workbench is public, so host one only when
  the owner asks.
- **Code Connect files sit next to their component**, named after its file
  (`Button.figma.ts` beside `Button.tsx`, or `.figma.js`, as template files) and map Figma
  properties exactly as the registry's
  property mapping says. `npx uxagent figma-connect <Component>` starts one from the
  registry row.
- **Publishing is manual and local.** `connect` validates in CI;
  `npx figma connect publish` runs only on the owner's machine, with `FIGMA_ACCESS_TOKEN`
  in the project's `.env`. Agents and CI never publish. Plan requirements are in [`tooling.md`](../reference/tooling.md#figma-code-connect).

## Without Storybook

The workbench is a job, not a tool; Storybook is its default. A stack where Storybook
doesn't fit can use a single gallery page that only the local dev server renders instead:
one section per registry component, every variant shown. Record the choice under
"Component catalog" in `design-system/README.md` and point the app's `stories` command at
the dev server route. The rules above still apply.

## Not using Figma?

Set `figma` to `false` in `.uxagent/config.json` (see
[`design-system.md`](design-system.md#figma-sources)). Agents and `/figma-connect` then
skip Code Connect for good and mark its registry column `n/a`, and `/uxagent-setup` marks every
`figma-*` item `n/a`. That is enough on its own.

To also remove the Code Connect leftovers from the project, delete:

| Place | What to remove |
| --- | --- |
| `commands` of each app under `apps` in `.uxagent/config.json` | Set `connect` to `"n/a"` |
| `design-system/README.md` | The Code Connect notes under "Component catalog" |
| The project's CI workflow | The `connect` step |
| `.env.example` | The `FIGMA_ACCESS_TOKEN` block |
| `design-system/guidelines/components.md` | The Figma and Code Connect columns, and the Figma columns of the property mappings |

The token pipeline's Figma default is separate; see
[`design-tokens`](../skills/design-tokens/SKILL.md).

---
title: Layout
description: Spacing, grid, breakpoints, and page structure. Load when building or reviewing page layout, spacing, or responsive behavior.
---

# Layout

## Sources

- Tokens: spacing is Tailwind's own scale. The Figma file mirrors it as the hidden
  `Tailwind` collection's `spacing/*`, which is never exported.
- Supplemental: none
- Figma: the library file (`figma.library` in `.uxagent/config.json`)

## Spacing

The scale is Tailwind's: one step is 4 px (`--spacing`, 0.25rem), and a class names the
number of steps (`p-4` is 16 px). In Figma, auto-layout gaps and padding bind
`spacing/<step>`. Use the steps shadcn's components use, so a screen built from them stays
even:

| Where | Steps | Example |
| --- | --- | --- |
| Inside a control | 1 to 3 | `gap-2` between an icon and its label, `px-3` in an input |
| Between related items | 2 to 4 | `gap-2` in a button group, `gap-4` between fields of a form |
| Inside a card or dialog | 6 | `p-6`, `gap-6` between a card's header, content and footer |
| Between groups and sections | 8 to 12 | `gap-8` between groups, `py-12` between page sections |

Lay things out with `flex` or `grid` and `gap`, rather than margins on the children.

## Grid and breakpoints

Breakpoints are Tailwind's defaults. Design for the smallest screen first, then add
classes from a breakpoint up (`md:grid-cols-2`).

| Breakpoint | Tailwind | From |
| --- | --- | --- |
| Small | `sm:` | 640 px |
| Medium | `md:` | 768 px |
| Large | `lg:` | 1024 px |
| Extra large | `xl:` | 1280 px |
| 2xl | `2xl:` | 1536 px |

There is no fixed column grid: a layout uses `grid-cols-*` for what it needs. Page content
is centered and capped in width (`mx-auto max-w-screen-xl px-4 md:px-6`).

## Page structure

- An app with navigation uses the Sidebar component: it collapses to a sheet on small
  screens (below `md`) by itself.
- A page has a header with its title and main actions, then its content. Main actions sit
  at the header's end, the primary one last.
- Dialogs and sheets hold one task each. A task too long for a dialog becomes a page.

## Do / Don't

- **Do** use the spacing steps above. A value the scale lacks (`p-[13px]`) is a gap to
  raise, not to write.
- **Do** check every screen at 375 px wide: nothing scrolls sideways.
- **Don't** add margins to shadcn's components to space them: wrap them in a flex or grid
  with `gap`.

## Open questions

<!-- Gaps where the system has no answer yet. Agents: add a line here instead of guessing. -->

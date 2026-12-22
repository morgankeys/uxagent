---
title: Color
description: Color roles, contrast, and when to use each role. Load when choosing or reviewing any color, including states and overlays.
---

# Color

## Sources

- Tokens: `../tokens/unpacked/Theme/` (the `Theme` collection; `Tailwind` is never
  exported)
- Supplemental: none
- Figma: the `Theme` variables of the library file (`figma.library` in
  `.uxagent/config.json`)

## Roles

Every color in the interface is a role from the `Theme` collection. Name the role, never a
palette shade: `Tailwind` colors like `neutral-900` are what the roles point to, not
something to use directly. Each role comes in three spellings. Figma's variable is
`color/<role>`, the CSS variable is `--ds-color-<role>`, and in code with Tailwind the
utility is `bg-<role>`, `text-<role>` or `border-<role>`. Roles come in pairs: a surface,
and the `-foreground` that goes on it.

| Role | Token (Figma) | Tailwind | Use for | Not for |
| --- | --- | --- | --- | --- |
| Background | `color/background`, `color/foreground` | `bg-background text-foreground` | The page, and default text | Raised surfaces: use Card or Popover |
| Card | `color/card`, `color/card-foreground` | `bg-card text-card-foreground` | Cards and panels on the page | Floating layers |
| Popover | `color/popover`, `color/popover-foreground` | `bg-popover text-popover-foreground` | Popovers, menus, dropdowns and select lists | Static content |
| Primary | `color/primary`, `color/primary-foreground` | `bg-primary text-primary-foreground` | The one main action in a view, selected states | Several actions side by side |
| Secondary | `color/secondary`, `color/secondary-foreground` | `bg-secondary text-secondary-foreground` | Actions next to the primary one | The main action |
| Muted | `color/muted`, `color/muted-foreground` | `bg-muted`, `text-muted-foreground` | Quiet backgrounds, and secondary text such as descriptions and placeholders | Body text, or anything that must be read first |
| Accent | `color/accent`, `color/accent-foreground` | `bg-accent text-accent-foreground` | Hover and highlighted items in menus, lists and ghost buttons | Brand emphasis |
| Destructive | `color/destructive` | `bg-destructive`, `text-destructive` | Actions that delete or can't be undone, and errors | Warnings, or anything only negative in tone |
| Border | `color/border` | `border-border` (the default border) | Dividers and the edges of cards and tables | Form fields: use Input |
| Input | `color/input` | `border-input` | The edges of inputs, selects and textareas | Containers |
| Ring | `color/ring` | `ring-ring`, `outline-ring` | Focus rings | Decoration |
| Chart | `color/chart-1` … `color/chart-5` | `fill-chart-1`, `var(--ds-color-chart-1)` | Data series in charts, in order | Interface elements |
| Sidebar | `color/sidebar`, `color/sidebar-*` | `bg-sidebar`, `text-sidebar-foreground`, … | The Sidebar component and what is in it | The rest of the page |

## States and overlays

- **Hover** darkens or lightens with opacity on the same role (`hover:bg-primary/90`), or
  moves to Accent for neutral items (`hover:bg-accent`).
- **Focus** is a ring in the Ring role at half opacity (`focus-visible:ring-focus
  focus-visible:ring-ring/50`), with the border set to Ring. In Figma it is the `ring/focus` effect style.
- **Invalid** is a ring in Destructive (`aria-invalid:ring-destructive/20`, 40% in Dark),
  with the border set to Destructive. In Figma it is `ring/invalid`.
- **Disabled** is the same colors at half opacity (`disabled:opacity-50`), never a role of
  its own.
- **Overlays** behind dialogs and sheets use the Overlay role (`color/overlay`,
  `bg-overlay`), black at 50%.

## Themes

Light and Dark are modes of the `Theme` collection. In code, Dark applies inside an element
with the class `.dark` (`@custom-variant dark` in the global stylesheet). Most roles simply
swap values. A few things change beyond the swap: in Dark, Border, Input and Sidebar border
are white at low opacity rather than a gray, and fields sit on Input at 30%
(`dark:bg-input/30`). The Figma file's `figma-only/` variables reproduce those for the
components there.

## Do / Don't

- **Do** pair a surface with its own foreground (`bg-card text-card-foreground`). Each
  pair is checked for contrast together.
- **Do** add a role to the `Theme` collection in Figma when nothing fits, and export again.
  A new role reaches code through the generated token CSS.
- **Don't** use Tailwind's palette classes (`bg-neutral-900`, `text-red-600`) in
  components. They skip the roles, so they don't follow Dark or a change of theme.
- **Don't** write color values or new variables in the global stylesheet. Theme values
  live in the tokens; the stylesheet only imports the generated token CSS.

## Open questions

<!-- Gaps where the system has no answer yet. Agents: add a line here instead of guessing. -->

- There is no success, warning or info role. shadcn has none; add them to `Theme` when the
  product needs them.

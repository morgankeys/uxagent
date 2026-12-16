---
title: Typography
description: Type scale, families, and hierarchy. Load when setting or reviewing any text style.
---

# Typography

## Sources

- Tokens: `../tokens/unpacked/Theme/` (`font/*`, `text/*`, `line-height/*`,
  `font-weight/*`)
- Supplemental: none
- Figma: the `Theme` variables and the text styles of the library file (`figma.library` in
  `.uxagent/config.json`)

## Families

| Family | Token (Figma) | Tailwind | Use for |
| --- | --- | --- | --- |
| Geist | `font/sans` | `font-sans` (the default) | Everything |
| Geist Mono | `font/mono` | `font-mono` | Code, keyboard shortcuts, and numbers that must line up |

Geist has no italic, so emphasis is weight, not slant.

## Scale

The scale is Tailwind's, kept in the `Theme` collection so it can be changed in Figma.
Each size has its line height (`line-height/<size>`), and Tailwind applies both with one
class. The Figma text styles are named `text-<size>/<weight>`.

| Style | Token (Figma) | Tailwind | Use for |
| --- | --- | --- | --- |
| Extra small | `text/xs` | `text-xs` | Badges, keyboard shortcuts, captions |
| Small | `text/sm` | `text-sm` | The default in components: buttons, inputs, menus, table cells, descriptions |
| Base | `text/base` | `text-base` | Body text, and inputs on small screens (`text-base md:text-sm`) |
| Large | `text/lg` | `text-lg` | Dialog and sheet titles, lead paragraphs |
| Extra large and up | `text/xl` … `text/4xl` | `text-xl` … `text-4xl` | Page headings, see below |

Weights: `font-normal` for text, `font-medium` for labels, buttons and menu items,
`font-semibold` for titles, and `font-bold` only for `h1`-level headings and numbers that
are the point of a card.

## Hierarchy

shadcn's Typography page sets the headings, and the Figma text styles
`typography/h1` … `typography/blockquote` match it:

| Level | Classes |
| --- | --- |
| h1 | `text-4xl font-extrabold tracking-tight text-balance` |
| h2 | `text-3xl font-semibold tracking-tight`, with a bottom border |
| h3 | `text-2xl font-semibold tracking-tight` |
| h4 | `text-xl font-semibold tracking-tight` |
| Body | `leading-7` |
| Lead | `text-xl text-muted-foreground` |
| Muted | `text-sm text-muted-foreground` |

Use one h1 per page. Card and dialog titles are a component's own (`CardTitle`,
`DialogTitle`), not headings of the page.

## Line length and wrapping

- Keep running text to about 65 characters (`max-w-prose`).
- Headings wrap with `text-balance`, so their lines are even.
- Text in a single-line control truncates (`truncate`) rather than wrapping, and the full
  text is available on hover or in a tooltip.

## Do / Don't

- **Do** use the scale's classes. A size the scale lacks is a gap to raise, not an
  arbitrary value (`text-[15px]`).
- **Do** use `text-muted-foreground` for secondary text rather than a lighter weight or a
  smaller size alone.
- **Don't** set letter spacing beyond the headings' `tracking-tight`: there are no
  tracking tokens, and Geist is spaced for text as it is.
- **Don't** load another family in the global stylesheet. Fonts come from `font/*`.

## Open questions

<!-- Gaps where the system has no answer yet. Agents: add a line here instead of guessing. -->

---
title: Shape
description: Corner radius and shape language. Load when choosing a radius or shaping containers and media.
---

# Shape

## Sources

- Tokens: `../tokens/unpacked/Theme/` (`radius/*`)
- Supplemental: none
- Figma: the `Theme` variables of the library file (`figma.library` in
  `.uxagent/config.json`)

## Radius scale

Every radius is derived from one value, `radius/base` (10 px, `--ds-radius`). Change it, and
the whole scale moves with it.

| Step | Token (Figma) | Tailwind | Value | Use for |
| --- | --- | --- | --- | --- |
| Extra small | `radius/xs` | `rounded-xs` | 2 | Small icon buttons inside a panel, such as a dialog's close button |
| Small | `radius/sm` | `rounded-sm` | base − 4 (6) | Items in menus and select lists |
| Medium | `radius/md` | `rounded-md` | base − 2 (8) | Buttons, inputs, selects, toggles, tooltips, popovers and dropdown panels |
| Large | `radius/lg` | `rounded-lg` | base (10) | Dialogs and alerts |
| Extra large | `radius/xl` | `rounded-xl` | base + 4 (14) | Cards |
| 2xl to 4xl | `radius/2xl` … `radius/4xl` | `rounded-2xl` … | base + 8 to + 16 | Large media and hero panels |
| Full | `radius/full` | `rounded-full` | fully round | Avatars, badges, switches, sliders' thumbs |

## Nesting

An inner corner is smaller than the outer one by the padding between them, so the two
curves stay parallel. In practice: a `rounded-xl` card holds `rounded-md` controls, and a
`rounded-md` dropdown panel holds `rounded-sm` items. Media inside a rounded container is clipped
by it (`overflow-hidden` on the container) rather than given its own radius. See the
rounded-corner clipping note in uxagent's troubleshooting docs, listed in the uxagent
section of `AGENTS.md`.

## Do / Don't

- **Do** pick the step by what the element is (the table above), so the same kind of thing
  always has the same corner.
- **Don't** use arbitrary radii (`rounded-[4px]`). A few of shadcn's components do
  (Checkbox's `rounded-[4px]`, the chart legend's `rounded-[2px]`); treat them as
  exceptions to keep, not a pattern to copy.

## Open questions

<!-- Gaps where the system has no answer yet. Agents: add a line here instead of guessing. -->

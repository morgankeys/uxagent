# radio group (Components page)

- Component: `radio group` **13:1679** (single COMPONENT, no properties), page Components,
  in showcase frame Radio Group 13:1316. 108×64. Also on the Cover (13:2543, no overrides).
- Primitives it instances: `radio button` set 13:1660 — `state=defaukt` 13:1658 (×2:
  13:1661 "Default", 13:1672 "Compact") and `state=selected` 13:1659 (13:1664 "Comfortable").
  See `radio-button.md`.
- Bindings: `radio-group.bindings.json`.

## shadcn source (`radio-group.tsx`)

RadioGroup `grid gap-3`. Item `aspect-square size-4 shrink-0 rounded-full border border-input
text-primary shadow-xs`, focus-visible `border-ring ring-[3px] ring-ring/50`, disabled 50%,
`aria-invalid:border-destructive ring-destructive/20`, `dark:bg-input/30`. Indicator: CircleIcon
`size-2 fill-primary` centred. Demo rows `flex items-center gap-3` with Label.

## Anatomy

```
radio group  COMPONENT  vertical, hug, gap 8   13:1679
├─ radio button → 13:1658 "Default"
├─ radio button → 13:1659 "Comfortable" (characters override)
└─ radio button → 13:1658 "Compact" (characters override)

radio button set 13:1660 (Primitives): each variant horizontal, gap 8, align center
  defaukt:  Ellipse 4 16×16 fill #fff raw, stroke slate/200 1 inside; label `small` #000
  selected: Group 6 → Ellipse 4 (same) + Ellipse 5 8×8 #000 raw; label `small` #000
```

## Raw values and tokens (composite)

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 13:1679 | itemSpacing | 8 | Spacing/spacing/3 | high (gap-3) |
| item labels | textStyle | small | ui/label | high |

Main targets (radio-button.md): ring stroke → border/input, size → spacing/4, shadow/xs,
indicator #000 → primary/primary, size → spacing/2, label → foreground + ui/label, row gap → spacing/3.

## Divergences

- Variant value typo `defaukt`; property values `selected / defaukt` (use `checked` = true/false
  or `state` = unchecked/checked plus focus, disabled, invalid).
- Ring stroke slate/200 (border) instead of input; no shadow-xs.
- Indicator is pure black, not primary; wrapped in a GROUP.
- Group gap 8 and row gap 8 (gap-3 = 12 both).
- No disabled / focus / aria-invalid states.

## UXA-21 group 4 (2026-12-12): radio group with Field

The Radio Group showcase (13:1316) now also shows shadcn's Field pattern
(`field set (radio group)` 3184:2208): a vertical frame, `spacing/80` wide, gap
`spacing/3` (FieldSet with a radio group), holding a `field legend` variant=label
("Subscription Plan"), a description (`ui/text-sm`, `muted/muted-foreground`) and a
`radio group` frame (gap `spacing/3`) of three `field` orientation=horizontal instances.
Each field's exposed `control` is swapped to `radio button` with `label` off (Monthly
checked); the field label uses `ui/text-sm` for shadcn's `font-normal`. The old
`radio group` component (13:1679, used on the Cover) is unchanged.

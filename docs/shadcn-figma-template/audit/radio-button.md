# radio button

- Page: Primitives (1:22). Component set: `radio button` **13:1660** (226×56, **no auto layout** on the set, dashed #9747ff outline, radius 5).
- shadcn source: `radio-group.tsx` (RadioGroupItem: size-4, rounded-full, border-input, shadow-xs, indicator CircleIcon size-2 fill-primary; group `grid gap-3`).
- Component properties: `state` VARIANT (selected, **defaukt** [typo]; default `defaukt`).
- No variables. Ellipse strokes use paint style `slate/200`; other values raw.

## Variants (2)

| Variant | id | Size |
| --- | --- | --- |
| state=defaukt | 13:1658 | 73×16 |
| state=selected | 13:1659 | 73×16 |

No nested instances.

## Anatomy

```
state=defaukt (13:1658)  H, hug, gap 8, align center
├ ELLIPSE "Ellipse 4" 13:1651  16×16, fill #fff, stroke slate/200 1 INSIDE
└ TEXT 13:1650 "Default"  small (Medium 14/14), #000

state=selected (13:1659)  H, hug, gap 8, align center
├ GROUP "Group 6" 13:1657  16×16
│ ├ ELLIPSE "Ellipse 4" 13:1654  16×16, fill #fff, stroke slate/200 1 INSIDE
│ └ ELLIPSE "Ellipse 5" 13:1656  8×8, fill #000000
└ TEXT 13:1655 "Default"  small, #000
```

## Raw values → tokens

Full list: `radio-button.bindings.json` (23 entries).

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 13:1651, 13:1654 | fill | #fff raw | Theme/base/background (shadcn none) | medium |
| 13:1651, 13:1654 | stroke | #e2e8f0 style slate/200 | Theme/border/input | high |
| 13:1651, 13:1654 | size | 16 | Spacing/spacing/4 | high |
| 13:1651, 13:1654 | effect | none | Effect shadow/xs | high |
| 13:1656 | fill | #000 raw | Theme/primary/primary | high |
| 13:1656 | size | 8 | Spacing/spacing/2 | high |
| 13:1650, 13:1655 | text style / fill | small / #000 | ui/label / base/foreground | high |
| 13:1658, 13:1659 | gap | 8 | Spacing/spacing/3 (demo gap-3) | medium |
| radius | – | ellipse | (frame: Radius/radius-full) | – |

## Divergences from shadcn

1. Variant value typo `defaukt`; property should be `checked` (false/true) plus `state` (default, focus, disabled, invalid).
2. Built from ELLIPSE + GROUP; better a frame (radius-full, stroke, shadow-xs) with an indicator dot, so radius/stroke/size can bind.
3. Indicator dot is black, not primary.
4. Missing shadow-xs, focus ring, disabled 50%, aria-invalid.
5. No RadioGroup component (gap-3 vertical list).
6. The component set has no auto layout (manual positions).

## API after UXA-18 cleanup

`radio button` 13:1660: `state` = unchecked (was default), checked (was selected).

## UXA-21 group 3 (2026-12-12): states

New variant property `status` (default, focus, invalid, disabled) on both `state` values:
focus = outer ellipse stroke `border/ring` + `focus/ring`; invalid = `destructive` stroke +
`focus/ring-destructive`; disabled = 50% layer opacity. Ids: 3166:693, 3166:696, 3166:699
(unchecked), 3166:702, 3166:707, 3166:712 (checked). The set is laid out as a grid.

## UXA-21 group 4 (2026-12-12)

New BOOLEAN `label` (default true) shows or hides the radio's own text, so the radio can
sit inside a horizontal `field` as its `control` with the field's label beside it.

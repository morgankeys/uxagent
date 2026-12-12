# switch

- Page: Primitives (1:22). Component set: `switch` **9:338** (378×64, no auto layout on the set, dashed #9747ff outline, radius 5).
- shadcn source: `switch.tsx` (Radix Switch; sizes default h-[1.15rem] w-8, sm h-3.5 w-6; thumb size-4 / size-3; rounded-full; border transparent; shadow-xs; checked bg-primary, unchecked bg-input; thumb bg-background, dark: checked primary-foreground / unchecked foreground).
- Component properties: `state` VARIANT (on, off; default `off`).
- No variables; track fills use paint styles slate/200 and slate/900; thumb and label raw.

## Variants (2)

| Variant | id | Size |
| --- | --- | --- |
| state=off | 9:336 | 149×24 |
| state=on | 9:337 | 149×24 |

## Anatomy

```
COMPONENT  H, hug, gap 8, align center
├ GROUP "toggle" 44×24   (9:330 off / 9:332 on)
│ ├ RECTANGLE "Rectangle 2" 44×24, radius 50, fill slate/200 (off, 9:327) | slate/900 (on, 9:333)
│ └ ELLIPSE "Ellipse 2" 20×20, fill #fff   (9:329 off at left / 9:334 on at right)
└ TEXT "Label" "Airplane mode"  small (Medium 14/14), #000   (9:326 / 9:335)
```

## Raw values → tokens

Full list: `switch.bindings.json` (24 entries).

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 9:327 | fill | slate/200 style | Theme/border/input (unchecked bg-input) | high |
| 9:333 | fill | slate/900 style | Theme/primary/primary | high |
| 9:327, 9:333 | radius | 50 | Radius/radius-full | high |
| 9:327, 9:333 | width | 44 | Spacing/spacing/8 (w-8 = 32) | high |
| 9:327, 9:333 | height | 24 | LEAVE: 18.4 raw (h-[1.15rem]) | medium |
| 9:327, 9:333 | effect | none | Effect shadow/xs | high |
| 9:329, 9:334 | fill | #fff raw | Theme/base/background | high |
| 9:329, 9:334 | size | 20 | Spacing/spacing/4 (size-4) | high |
| 9:326, 9:335 | text style / fill | small / #000 | ui/label / base/foreground | high |
| 9:336, 9:337 | gap | 8 | Spacing/spacing/2 (space-x-2) | high |

Dark-mode note: shadcn thumb is `primary-foreground` when checked and `foreground` when unchecked in dark mode, background in light. One binding can't express that; bind background (light-correct) and note the dark difference, or add `switch` aliases later.

## Divergences from shadcn

1. Old shadcn dimensions (h-6 w-11 track, 20px thumb). New: track 32×18.4 (default) / 24×14 (sm), thumb 16 / 12, 1px transparent border, shadow-xs.
2. Missing `size` property (default, sm), focus ring, disabled 50%.
3. Built from GROUP + RECTANGLE + ELLIPSE; should be an auto-layout frame (padding 1, radius-full) with the thumb aligned left/right, so it can bind spacing/radius.
4. Label is part of the component; shadcn Switch is the control only (Label separate). A BOOLEAN to hide the label would help.
5. Set has no auto layout.

## API after UXA-18 cleanup

`switch` 9:338: `state` = unchecked (was off), checked (was on). No `size` yet (P1).

## UXA-21 group 3 (2026-12-12): rebuilt with sizes and states

The `toggle` group in both variants was replaced by an auto-layout `track` frame (radius
full, 1px side padding for the transparent border, `shadow/xs`) with an ellipse `thumb`.
Properties now: `state` (unchecked, checked), `size` (default, sm), `status` (default,
focus, disabled); 12 variants.

| | default | sm |
| --- | --- | --- |
| track | 32 (`spacing/8`) × 18.4 (`h-[1.15rem]`, no Spacing variable) | `spacing/6` × `spacing/3_5` |
| thumb | `spacing/4` | `spacing/3` |

Unchecked track `border/input`, checked `primary/primary`. Thumb: unchecked
`base/background`, checked `primary/primary-foreground` (matches shadcn in Light and in
Dark). Focus: `border/ring` stroke + `focus/ring`; disabled: 50% layer opacity.

Divergence: in Dark shadcn draws the unchecked thumb `foreground` and the unchecked track
`input/80`; with one Theme token per paint the Figma thumb stays `background` (dark) in
Dark mode. A `switch-thumb` token (background / foreground) would fix it: Morgan's call.

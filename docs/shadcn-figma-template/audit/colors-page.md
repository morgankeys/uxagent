# Colors page (21:1150)

One frame, misnamed **`Tooltip`** 21:1151 (792×313, vertical auto layout, pad
32/32/64/32, gap 64, fill #fff raw), copied from the Tooltip showcase. 72 nodes in total.
Bindings: `colors-page.bindings.json`.

## Structure

```
Tooltip (should be "Colors")  FRAME   21:1151
├─ Frame 8 (header)  21:1152 → row 21:1153 (gap 45) → column 21:1154 (gap 16, 587×36):
│    "Colors" raw Semi Bold 30/36 slate/900 (21:1155) — no description text;
│    Group 6 → button "View docs" (21:1158, same overrides as the showcases); Line 2 (21:1159)
└─ slate  FRAME horizontal, gap 16   21:1216
   ├─ "Slate"  TEXT `body-medium` (14/24), #000 raw   21:1215
   └─ row of colors  FRAME horizontal, gap 8   21:1214
      └─ 10 × palette INSTANCE → `palette` 21:1168 (Primitives), 55×81:
         Frame 9 (vertical, gap 8) → swatch RECTANGLE 55×40 radius 3 (fill = paint style
         slate/50 … slate/900 via fillStyleId override) + info (vertical, gap 0) → shade TEXT
         raw Medium 12/16 #000 and hex TEXT raw Medium 12/16 slate/400
         instances: 31:1134 (50), 21:1169, 21:1174, 21:1179, 21:1184, 21:1189, 21:1194, 21:1199,
         21:1204, 21:1209 (900)
```

## Raw values

Swatches use the `slate/*` paint styles (Tailwind v3 hex values). The file has 222 paint
styles: 22 Tailwind palettes × shades 50–900 (no 950) + white + black, all v3 sRGB hex,
and no variables. Only slate is shown on the page.

| Node | Value | Token |
| --- | --- | --- |
| frame / header | as showcase frames | see `showcase-frame.md` |
| 21:1215 | #000, body-medium | foreground, ui/text-sm-medium |
| 21:1216 / 21:1214 gaps | 16 / 8 | spacing/4 / spacing/2 |
| swatch fills | slate/50 … 900 styles | Tailwind/color/slate/<shade> (primitive) |

## What to change for the foundation page

- Rename the frame to Colors; add a description ("Theme colours and the Tailwind palette
  they alias").
- Lead with the **Theme** collection: one row per semantic pair (background/foreground,
  card, popover, primary, secondary, muted, accent, destructive, border, input, ring,
  chart-1…5, sidebar-*), each swatch bound to the variable and shown in a Light and a Dark
  column (frames with explicit variable modes), labelled with the CSS name (`--primary`) and
  the alias (`neutral-900`).
- Then the **Tailwind** primitives: base palette `neutral` first (shadcn default), shades 50–950
  (add 950), values converted from v4 OKLCH; optionally the other 21 palettes collapsed below.
- Swatch component: bind its fill to a variable (instance swap of the variable is not
  possible, so expose the swatch rectangle fill per instance), print name + hex via text
  properties instead of character overrides, radius → radius-sm/md, text → ui/text-xs-medium
  + muted-foreground.
- Also worth showing: Radius and Spacing scales (could be separate foundation pages).
- Remove the slate paint styles once components are bound (or keep them deprecated until the migration ends).

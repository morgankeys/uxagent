# collapsible

- Page: Primitives (1:22). Component set: `collapsible` **13:2293** (780×204, no auto layout on the set, dashed #9747ff outline, radius 5).
- shadcn source: `collapsible.tsx` is unstyled (Radix Root/Trigger/Content). Visual reference is the collapsible demo:
  ```
  Collapsible: flex w-[350px] flex-col gap-2
    header: flex items-center justify-between gap-4 px-4
      h4: text-sm font-semibold "@peduarte starred 3 repositories"
      CollapsibleTrigger asChild: Button variant="ghost" size="icon" className="size-8" + ChevronsUpDown
    item: rounded-md border px-4 py-2 font-mono text-sm "@radix-ui/primitives"
    CollapsibleContent: flex flex-col gap-2 → 2 more items
  ```
- Component properties: `state` VARIANT (open, closed; default `closed`).
- No variables.

## Variants (2)

| Variant | id | Size |
| --- | --- | --- |
| state=closed | 13:2287 | 350×76 |
| state=open | 13:2289 | 350×164 |

## Nested instances

| Instance | Main | Overrides |
| --- | --- | --- |
| 13:2262 (closed), 13:2282 (open) "button" | button / `type=just icon, state=Default` (13:2231) | strokes + strokeStyleId removed; nested icon swapped to `icon/chevrons-down-up` (4:4975) |
| 13:2159 (closed), 13:2183, 13:2207, 13:2215 (open) "input" | input / `Size=small, State=completed, type=default` (6:305) | label#6:0, helper text#6:3, button#6:6 = false; width 350 (fill); text "@radix-ui/primitives", "@radix-ui/colors", "@stitches/react" |

## Anatomy

```
COMPONENT  V, hug, gap 8, align center
├ FRAME "Frame 9"  H, fill × hug, pad 0/16/0/16, gap 8, align center   (13:2264 / 13:2279)
│ ├ GROUP "Group 8"  278×20   (13:2158 / 13:2280)
│ │ └ TEXT "@peduarte stared 3 repositories"  style "suble - semibold" (SemiBold 14/20), #000   (13:2146 / 13:2281)
│ └ INSTANCE button (just icon, no stroke) 32×32, icon chevrons-down-up
└ INSTANCE input × 1 (closed) / × 3 (open)   field: pad 8/56/8/12, radius 6, fill #fff, stroke #cbd5e1 OUTSIDE, text subtle slate/900
```

## Raw values → tokens

Full list: `collapsible.bindings.json` (28 entries). Raw values inside the nested instances come from their mains (button 13:2231, input 6:305): bind them there.

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 13:2287, 13:2289 | gap | 8 | Spacing/spacing/2 | high |
| 13:2287, 13:2289 | width | 350 | LEAVE (w-[350px]) | high |
| 13:2264, 13:2279 | padding L/R | 16 | Spacing/spacing/4 (px-4) | high |
| 13:2264, 13:2279 | gap | 8 | Spacing/spacing/4 (gap-4) | medium |
| 13:2146, 13:2281 | text style | suble - semibold | Typography/text style ui/text-sm-semibold | high |
| 13:2146, 13:2281 | fill | #000 raw | Theme/base/foreground | high |
| 13:2262, 13:2282 | stroke override / white fill | removed / white style | LEAVE: swap to button ghost + icon-sm | medium |
| input instances | – | – | LEAVE: replace with an item frame (stroke border/border, Radius/radius-md, pad spacing/4 × spacing/2, Typography font/mono + text/sm) | medium |

## Divergences from shadcn

1. Trigger is an outline "just icon" button with its stroke overridden away and a white fill; shadcn uses `ghost` + `size-8` (icon-sm). Icon is chevrons-down-**up**; demo uses `ChevronsUpDown`.
2. Items reuse the **input** component (border-input slate-300, sans 14px, px-3, white fill, OUTSIDE stroke). Demo items are plain `rounded-md border px-4 py-2 font-mono text-sm` (border-border, mono, no bg).
3. Header gap 8 vs `gap-4`; title is in a GROUP; typo "stared" → "starred"; text style name typo "suble - semibold".
4. Content is not separated: no `CollapsibleContent` frame (gap-2) that could be toggled with a BOOLEAN; open/closed are two hand-built variants.
5. The set has no auto layout.

## After UXA-18 cleanup

The four rows (13:2159, 13:2183, 13:2207, 13:2215) are \`input\` state=filled instances (values kept). In shadcn these are bordered divs, not inputs; left as inputs. The trigger button is \`button\` variant=outline, size=icon (now 36×36).

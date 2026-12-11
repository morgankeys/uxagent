# slider (Components page)

- Component: `slider` **13:2119** (single COMPONENT, no properties), page Components, in
  showcase frame Slider 13:1472. 414×8. No nested instances.
- Bindings: `slider.bindings.json`.

## shadcn source (`slider.tsx`)

Root `relative flex w-full touch-none items-center select-none`, disabled 50%, vertical
orientation `min-h-44 flex-col`. Track `relative grow overflow-hidden rounded-full bg-muted`
`h-1.5` (horizontal). Range `absolute bg-primary h-full`. Thumb `block size-4 shrink-0
rounded-full border border-primary bg-white shadow-sm ring-ring/50 hover:ring-4 focus-visible:ring-4`,
disabled 50%. Multiple thumbs supported (range slider).

## Anatomy

```
slider  COMPONENT (plain frame, no auto layout, clip off)  414×8   13:2119
├─ area  RECTANGLE 414×8, radius 40, slate/100, constraints SCALE   13:2116
├─ progress  RECTANGLE 207×8 (50%), radius 40, slate/900   13:2117
└─ indicator  ELLIPSE 20×20 at x197 y-6 (overflows the frame), fill white style, stroke slate/900 2 inside   13:2118
```

## Raw values and tokens

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 13:2116 | fill | slate/100 | Theme/muted/muted | high |
| 13:2116 | radius / height | 40 / 8 | radius-full / spacing/1_5 | high |
| 13:2117 | fill | slate/900 | Theme/primary/primary | high |
| 13:2118 | fill | white style | Tailwind/color/white | high (bg-white is literal) |
| 13:2118 | stroke / weight | slate/900, 2 | primary / 1 (LEAVE raw) | high |
| 13:2118 | size | 20 | spacing/4 | high |
| 13:2118 | effect | none | Effect shadow/sm | high |
| 13:2119 | height | 8 | spacing/4 (thumb height) | medium |

## Divergences

- Track 8 high (h-1.5 = 6; old shadcn h-2), thumb 20 with a 2 px border (size-4, 1 px), no shadow-sm.
- Thumb overflows a frame that is only 8 high; root should be an auto-layout row as tall as the thumb.
- Fixed 50% value, no value variants, no hover/focus ring (ring-4 ring/50), no disabled,
  no vertical orientation, no range (two-thumb) example.
- Layer names `area` / `progress` / `indicator` copied from Progress (track / range / thumb).

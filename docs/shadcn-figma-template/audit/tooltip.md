# tooltip (Components page)

- Component: `tooltip` **13:896** (single COMPONENT, no properties), page Components, in
  showcase frame Tooltip 13:1551. 117×34. No nested instances.
- Instanced on the Cover as 21:1143 ("Beta") with fill and text-colour overrides.
- Bindings: `tooltip.bindings.json`.

## shadcn source (`tooltip.tsx`)

TooltipContent: `w-fit rounded-md bg-foreground px-3 py-1.5 text-xs text-balance
text-background`, `sideOffset=0`, enter/exit animation; Arrow `size-2.5 rotate-45
rounded-[2px] bg-foreground fill-foreground translate-y-[calc(-50%_-_2px)]`. Provider
`delayDuration=0`.

## Anatomy

```
tooltip  COMPONENT  horizontal, hug, pad 7/13, gap 10, align center, radius 6, fill #fff raw,
         effect raw DROP_SHADOW (0,2) blur 4 #1e293b 25%   13:896
└─ Add to library  TEXT raw Inter Medium 14/20, #000 raw   13:894
```

## Raw values and tokens

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 13:896 | fill | #fff raw | Theme/base/foreground | high (bg-foreground) |
| 13:896 | cornerRadius | 6 | Radius/radius-md | high |
| 13:896 | padding | 7 / 13 | spacing/1_5 / spacing/3 | high |
| 13:896 | effect | raw shadow | LEAVE → remove | high |
| 13:894 | fill | #000 raw | Theme/base/background | high (text-background) |
| 13:894 | text | raw Medium 14/20 | ui/text-xs | high |

## Divergences

- **Inverted colours**: white tooltip with black text (old shadcn `bg-popover border
  shadow-md`); v4 is dark (`bg-foreground text-background`). The Cover instance already
  overrides to slate/900 with white text.
- Text 14 medium (text-xs = 12 normal); padding 7/13 (py-1.5 px-3); raw shadow (none in v4).
- No arrow; no `side` variants (top/right/bottom/left); no trigger in the showcase.

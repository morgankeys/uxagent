# progress (Components page)

- Component: `progress` **13:1649** (single COMPONENT, no properties), page Components, in
  showcase frame Progress 13:1306. 414×16. No nested instances.
- Bindings: `progress.bindings.json`.

## shadcn source (`progress.tsx`)

Root `relative h-2 w-full overflow-hidden rounded-full bg-primary/20`; Indicator
`h-full w-full flex-1 bg-primary transition-all`, translated by `-(100 - value)%`.

## Anatomy

```
progress  COMPONENT (plain frame, no auto layout, no fill, clip off)  414×16, layout sizing FILL/FILL   13:1649
├─ area  RECTANGLE 414×16, radius 40, fill slate/100 style, constraints SCALE   13:1646
└─ progress  RECTANGLE 284×16 (≈ 69%), radius 40, fill slate/900 style, constraints SCALE   13:1647
```

## Raw values and tokens

| Node | Prop | Current | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- |
| 13:1646 | fill | slate/100 | Theme/primary/primary at 20% paint opacity | high | bg-primary/20 |
| 13:1646 | cornerRadius | 40 | Radius/radius-full | high | |
| 13:1646, 13:1647, 13:1649 | height | 16 | Spacing/spacing/2 | high | h-2 = 8 |
| 13:1647 | fill | slate/900 | Theme/primary/primary | high | |
| 13:1647 | cornerRadius | 40 | LEAVE (clip by track) | medium | |

## Divergences

- Track 16 high (h-2 = 8: the old shadcn was h-4) and slate/100 instead of primary/20.
- Not auto layout; the indicator width is a fixed 284 px. Add a `value` variant (0, 25,
  50, 75, 100) or build it as a horizontal auto-layout track with clip content, radius-full,
  and an indicator with a fixed/percentage width.
- No clip on the root, so the indicator carries its own radius (code clips it instead).
- FILL/FILL sizing on a top-level component is meaningless outside auto layout.

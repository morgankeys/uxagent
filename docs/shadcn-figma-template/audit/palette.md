# palette

- Page: Primitives (1:22). Component: `palette` **21:1168** (standalone COMPONENT, 55×81). Documentation swatch (shadcn has no such component); probably instanced on the Colors page (21:1150).
- Component properties: none (swatch colour, shade label and hex are all overrides).
- No variables. Swatch uses paint style `slate/50`; texts raw Inter Medium 12/16 (no text style); hex text uses slate/400 style.

## Anatomy

```
COMPONENT 21:1168  no auto layout, 55×81
└ FRAME "Frame 9" 31:1088  V, hug, gap 8
  ├ RECTANGLE "slate-50" 21:1163  55×40 (fill width), radius 3, fill slate/50 (#f8fafc)
  └ FRAME "info" 21:1166  V, hug, gap 0
    ├ TEXT 21:1164 "50"  Inter Medium 12/16, #000
    └ TEXT 21:1165 "#f8fafc"  Inter Medium 12/16, slate/400
```

## Raw values → tokens

Full list: `palette.bindings.json` (7 entries).

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 21:1163 | fill | slate/50 style | Tailwind/color/neutral/50 (per instance: the primitive it documents) | medium |
| 21:1163 | radius | 3 | Radius/radius-sm (contract: 3 → sm) | medium |
| 31:1088 | gap | 8 | Spacing/spacing/2 | high |
| 21:1164, 21:1165 | text style | raw Medium 12/16 | Typography/text style ui/text-xs-medium | high |
| 21:1164 | fill | #000 raw | Theme/base/foreground | high |
| 21:1165 | fill | slate/400 style | Theme/muted/muted-foreground | high |

## Divergences / notes

1. Not a shadcn component: a doc helper. Swatch fill should bind to a `Tailwind/color/<palette>/<shade>` primitive per instance; the hex label is static text and goes stale when the variable changes (consider a TEXT property, or generate the Colors page from the variables).
2. The outer component has no auto layout (fixed 55×81 around an auto-layout frame): flatten.
3. Default shows slate-50; with the neutral base, the default should be neutral-50 (or a Theme token for a theme-swatch variant).

## API after UXA-18 cleanup

Deleted in UXA-18 (no instance on any page).

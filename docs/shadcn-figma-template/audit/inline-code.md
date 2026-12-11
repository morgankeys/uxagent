# inline code

- Page: Primitives (1:22). Component: `inline code` **21:1344** (standalone COMPONENT, 245×26).
- shadcn source: typography docs (`InlineCode`): `relative rounded bg-muted px-[0.3rem] py-[0.2rem] font-mono text-sm font-semibold`. Contract text style: `prose/inline-code` (mono sm / sm / semibold).
- Component properties: none (no TEXT property for the code).
- No variables. Fill uses paint style slate/100; text uses text style `inline code` (Menlo Bold 14/20), fill raw #000.

## Anatomy

```
COMPONENT 21:1344  H auto layout, hug×hug, pad 3/4/3/4, gap 10, radius 3, fill slate/100
└ TEXT 21:1342 "@radix-ui/react-alert-dialog"  style "inline code" (Menlo Bold 14/20), #000
```

## Raw values → tokens

Full list: `inline-code.bindings.json` (9 entries).

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 21:1344 | fill | #f1f5f9 slate/100 style | Theme/muted/muted | high |
| 21:1344 | radius | 3 | LEAVE: set 4 raw (`rounded` = 4px, contract exception) | high |
| 21:1344 | padding L/R | 4 | Spacing/spacing/1 (px-[0.3rem] = 4.8) | medium |
| 21:1344 | padding T/B | 3 | LEAVE raw (py-[0.2rem] = 3.2, no token) | medium |
| 21:1344 | gap | 10 | LEAVE (single child) | low |
| 21:1342 | text style | inline code (Menlo Bold 14/20) | Typography/text style prose/inline-code | high |
| 21:1342 | fill | #000 raw | Theme/base/foreground | high |

## Divergences from shadcn

1. Weight Bold vs `font-semibold` (the new prose/inline-code style fixes this; check the mono family has a SemiBold).
2. Radius 3 vs 4px.
3. Text fill pure black instead of foreground.
4. No TEXT component property for the content.

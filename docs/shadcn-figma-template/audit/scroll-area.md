# scroll-area (Components page)

- Component: `scroll-area` **20:1084** (single COMPONENT), page Components, in showcase
  frame Scroll Area 13:1438. 190×278.
- Primitives it instances: `scroll list item` 20:1059 (×6: 20:1083, 20:1060, 20:1064,
  20:1068, 20:1072, 20:1076). See `scroll-list-item.bindings.json`.
- Bindings: `scroll-area.bindings.json`.

## shadcn source (`scroll-area.tsx` + demo)

Root `relative`, Viewport `size-full rounded-[inherit]` with focus-visible ring 3px
ring/50. ScrollBar `flex touch-none p-px select-none`, vertical `h-full w-2.5 border-l
border-l-transparent`, horizontal `h-2.5 flex-col border-t`; Thumb `relative flex-1
rounded-full bg-border`. Demo: `h-72 w-48 rounded-md border`, inner `p-4`, heading `mb-4
text-sm leading-none font-medium` ("Tags"), each tag `text-sm` followed by `<Separator className="my-2" />`.

## Anatomy

```
scroll-area  COMPONENT  vertical, hug×hug, pad 16, gap 16, radius 6, fill #fff raw, stroke slate/200 1 inside   20:1084
├─ Tags  TEXT `small`, slate/900   20:1080
└─ content  FRAME vertical, gap 0, hug   20:1081
   └─ 6 × scroll list item → 20:1059 (158×36)
      main: content FRAME pad 8/0 → text raw Inter Regular 14/20 slate/900; Line 7 slate/200 1px
      overrides: characters + a fills override that keeps slate/900 (redundant)
```

## Raw values and tokens

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 20:1084 | fill | #fff raw | Theme/base/background | medium (demo has no bg) |
| 20:1084 | stroke | slate/200 | Theme/border/border | high |
| 20:1084 | cornerRadius | 6 | Radius/radius-md | high |
| 20:1084 | padding | 16 | Spacing/spacing/4 | high |
| 20:1084 | itemSpacing | 16 | Spacing/spacing/4 | high |
| 20:1084 | width / height | 190 / 278 | Spacing/spacing/48 / spacing/72 | medium |
| 20:1080 | fill / text | slate/900, small | foreground / ui/label | high |
| I20:10xx;19:1022 | fill | slate/900 (redundant override) | foreground (reset) | high |

## Divergences

- **No scrollbar** (the defining part): add a ScrollBar (w-2.5, p-px) with a rounded-full
  `border`-coloured thumb, and make the root fixed-height with clip content so the list is cut off.
- Root hugs content (190×278), so nothing scrolls; demo is 192×288 fixed.
- Separator is drawn inside each list item (Line 7 below every item, including the last);
  shadcn puts `my-2` separators between tags.
- Header description copied from Separator (see showcase-frame-2.md).
- Name `scroll-area` (kebab) vs other components' spaced names.

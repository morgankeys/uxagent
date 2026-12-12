# separator (Components page)

- Component: `separator` **13:2142** (single COMPONENT, no properties), page Components, in
  showcase frame Separator 13:1458. 252×90. No nested instances.
- Bindings: `separator.bindings.json`.

## shadcn source (`separator.tsx` + demo)

`shrink-0 bg-border`, horizontal `h-px w-full`, vertical `h-full w-px`; props
`orientation` (horizontal), `decorative` (true). Demo: header `space-y-1` (h4 `text-sm
leading-none font-medium` "Radix Primitives", p `text-sm text-muted-foreground`),
`<Separator className="my-4" />`, row `flex h-5 items-center space-x-4 text-sm` with
vertical separators between Blog / Docs / Source.

## Anatomy

```
separator  COMPONENT  vertical, hug, gap 16   13:2142
├─ top  FRAME vertical, gap 4   13:2133
│  ├─ Radix Primitives  TEXT `small`, #000 raw   13:2131
│  └─ An open-source UI component library.  TEXT raw Inter Regular 14/20, slate/700   13:2132
├─ Line 3  LINE 252, stroke slate/200 1 center   13:2134
└─ bottom  FRAME horizontal, gap 16, 175×20   13:2138
   ├─ Blog  TEXT raw 14/20 #000   13:2136
   ├─ Line 4  LINE 20, rotated -90°, slate/200   13:2137
   ├─ Docs   13:2139
   ├─ Line 5  LINE 20, rotated -90°   13:2140
   └─ Source  13:2141
```

## Raw values and tokens

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 13:2142 | itemSpacing | 16 | Spacing/spacing/4 | high (my-4) |
| 13:2133 | itemSpacing | 4 | Spacing/spacing/1 | high |
| 13:2131 | fill / text | #000, small | foreground / ui/label | high |
| 13:2132 | fill / text | slate/700, raw 14/20 | muted-foreground / ui/text-sm | high |
| 13:2134, 13:2137, 13:2140 | stroke | slate/200 | Theme/border/border | high |
| 13:2138 | itemSpacing / height | 16 / 20 | spacing/4 / spacing/5 | high |
| 13:2136, 13:2139, 13:2141 | fill / text | #000, raw 14/20 | foreground / ui/text-sm | high |

## Divergences

- The showcase is a demo composition, not a separator: there is no `separator` component
  with an `orientation` variant. Build `separator` (horizontal / vertical, 1 px rectangle
  filled border/border) and make this demo instance it.
- Separators are LINE strokes; vertical ones are rotated lines (fragile in auto layout).
- Description text slate/700 (code: muted-foreground); texts are #000 and raw.

## UXA-21 group 3 (2026-12-12): Separator primitive

New component set `separator` **3164:658** on Primitives (section 06):
`orientation=horizontal` (3164:656, 320 × `spacing/px`) and `orientation=vertical`
(3164:657, `spacing/px` × `spacing/6`), both filled `border/border`. Instances fill or
are resized to their container (`w-full` / `h-full` in code).

The three LINEs in this showcase component (13:2142) were replaced with separator
instances (one horizontal filling the width, two vertical at `spacing/5`, `h-5` in the demo).

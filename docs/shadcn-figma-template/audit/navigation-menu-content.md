# navigation menu content (Primitives)

- Component set: `navigation menu content` **13:714**, page Primitives (1:22). Dashed #9747ff outline, radius 5, no auto layout on the set.
- Used by: "navigation menu and content" (13:788, 1).

## What it is in shadcn

`NavigationMenuViewport` (`relative mt-1.5 w-full overflow-hidden rounded-md border bg-popover
text-popover-foreground shadow`) holding `NavigationMenuContent` (`p-2 pr-2.5`, absolute; with
`viewport={false}` the content itself gets `mt-1.5 rounded-md border bg-popover shadow`). The two
variants reproduce the demo panels: "Getting started" (`grid gap-2 md:w-[400px] lg:w-[500px]
lg:grid-cols-[.75fr_1fr]`, featured link + 3 ListItems) and "Components" (`grid w-[400px] gap-2
md:w-[500px] md:grid-cols-2 lg:w-[600px]`). Not modelled: `NavigationMenuIndicator` (arrow:
`h-2 w-2 rotate-45 rounded-tl-sm bg-border shadow-md`).

## Variants

| Variant | id | Size |
| --- | --- | --- |
| type=with picture | 13:662 | 499x318 (hug) |
| type=two columns | 13:712 | 562x318 (fixed) |

Variant property `type` = two columns | with picture. No component properties.

## Anatomy

```
type=with picture  COMPONENT VERTICAL pad 24 gap 10, hug, radius 6, fill #fff, stroke slate/200 1 inside, effect style "shadow"   13:662
└─ Frame 6  FRAME HORIZONTAL gap 12                                                                           13:589
   ├─ poster  INSTANCE → poster (13:575) 188x270 fixed                                                       13:661
   └─ Frame 6  FRAME VERTICAL gap 12                                                                          13:588
      ├─ navigation menu content item INSTANCE → state=Default (13:563) "Introduction"                       13:576
      ├─ … "Installation"                                                                                     13:580
      └─ … "Typography"                                                                                       13:584

type=two columns  COMPONENT VERTICAL pad 24 gap 10, FIXED 562x318, same surface                              13:712
└─ Frame 6  FRAME HORIZONTAL gap 12                                                                           13:605
   ├─ Frame 6  FRAME VERTICAL gap 12: items "Alert Dialog" 13:608, "Progress" 13:609, "Tabs" 13:610          13:607
   └─ Frame 7  FRAME VERTICAL gap 12: items "Hover Card" 13:649, "Scroll-area" 13:650, "Tooltip" 13:651      13:648
```

Effect style `shadow` = DROP_SHADOW 0/4 blur 6 #000 9%. Instance overrides: characters only.

## Raw values and target tokens

| Node | Layer | Property | Current | Bound today | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 13:714 | navigation menu content (set) | stroke | #9747ff | no | LEAVE | high | Figma component-set outline (#9747ff dashed); leave alone |
| 13:662 | type=with picture | fill | #ffffff | no | Theme/popover/popover | high | viewport bg-popover |
| 13:662 | type=with picture | stroke | #e2e8f0 (style slate/200) | paint style | Theme/border/border | high | viewport border |
| 13:662 | type=with picture | strokeWeight | 1 | no | LEAVE | high | 1px border |
| 13:662 | type=with picture | cornerRadius | 6 | no | Radius/radius-md | high | rounded-md = 8 |
| 13:662 | type=with picture | paddingTop | 24 | no | Spacing/spacing/2 | medium | NavigationMenuContent p-2 |
| 13:662 | type=with picture | paddingBottom | 24 | no | Spacing/spacing/2 | medium | p-2 |
| 13:662 | type=with picture | paddingLeft | 24 | no | Spacing/spacing/2 | medium | p-2 |
| 13:662 | type=with picture | paddingRight | 24 | no | Spacing/spacing/2_5 | medium | pr-2.5 |
| 13:662 | type=with picture | effectStyle | shadow (0 4 6 #000@9%) | effect style | Effect shadow/sm | medium | viewport uses `shadow` (Tailwind v4 `shadow` = shadow-sm scale). Contract maps the old style to shadow/md generically; shadcn source says sm |
| 13:712 | type=two columns | fill | #ffffff | no | Theme/popover/popover | high | viewport bg-popover |
| 13:712 | type=two columns | stroke | #e2e8f0 (style slate/200) | paint style | Theme/border/border | high | viewport border |
| 13:712 | type=two columns | strokeWeight | 1 | no | LEAVE | high | 1px border |
| 13:712 | type=two columns | cornerRadius | 6 | no | Radius/radius-md | high | rounded-md = 8 |
| 13:712 | type=two columns | paddingTop | 24 | no | Spacing/spacing/2 | medium | NavigationMenuContent p-2 |
| 13:712 | type=two columns | paddingBottom | 24 | no | Spacing/spacing/2 | medium | p-2 |
| 13:712 | type=two columns | paddingLeft | 24 | no | Spacing/spacing/2 | medium | p-2 |
| 13:712 | type=two columns | paddingRight | 24 | no | Spacing/spacing/2_5 | medium | pr-2.5 |
| 13:712 | type=two columns | effectStyle | shadow (0 4 6 #000@9%) | effect style | Effect shadow/sm | medium | viewport uses `shadow` (Tailwind v4 `shadow` = shadow-sm scale). Contract maps the old style to shadow/md generically; shadcn source says sm |
| 13:589 | Frame 6 (row) | itemSpacing | 12 | no | Spacing/spacing/2 | medium | demo grids use gap-2 |
| 13:588 | Frame 6 (links col) | itemSpacing | 12 | no | Spacing/spacing/2 | medium | demo grids use gap-2 |
| 13:605 | Frame 6 (row) | itemSpacing | 12 | no | Spacing/spacing/2 | medium | demo grids use gap-2 |
| 13:607 | Frame 6 (col 1) | itemSpacing | 12 | no | Spacing/spacing/2 | medium | demo grids use gap-2 |
| 13:648 | Frame 7 (col 2) | itemSpacing | 12 | no | Spacing/spacing/2 | medium | demo grids use gap-2 |

24 raw values; confidence: high 9, medium 15. No node in this component is bound to a variable today.

## Divergences from shadcn (new-york-v4)

1. Padding 24 → p-2 (8) / pr-2.5 (10); grid gap 12 → gap-2 (8).
2. Shadow: single old `shadow` style; shadcn uses Tailwind v4 `shadow` (= the `shadow-sm` two-layer shadow) → Effect shadow/sm.
3. The viewport is offset `mt-1.5` below the menu and the indicator arrow is missing; content is not attached to the `navigation menu`.
4. Two-columns variant is fixed-size while with-picture hugs; columns are hard-coded frames ("Frame 6"/"Frame 7") instead of a grid; items cannot be added without detaching.
5. Uses the poster's brand gradient (see poster.md). Light-mode only values.

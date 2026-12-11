# navigation menu content item (Primitives)

- Component set: `navigation menu content item` **13:566**, page Primitives (1:22). Dashed #9747ff outline, radius 5, no auto layout on the set.
- Used by: `navigation menu content` 13:714 (9) and "navigation menu and content" (13:788, 3).

## What it is in shadcn

The demo's `ListItem`: a `NavigationMenuLink` (`flex flex-col gap-1 rounded-sm p-2 text-sm
hover:bg-accent hover:text-accent-foreground focus:bg-accent data-[active=true]:bg-accent/50
focus-visible:ring-[3px] ring-ring/50`) holding a title (`text-sm leading-none font-medium`) and a
description (`line-clamp-2 text-sm leading-snug text-muted-foreground`).

## Variants

| Variant | id |
| --- | --- |
| state=Default | 13:563 |
| state=selected | 13:564 |

Variant property `state` = Default | selected. No component properties.

## Anatomy

```
state=Default | selected  COMPONENT VERTICAL pad 12 gap 10, hug 251x82, radius 6
                          fill #fff | slate/100                                         13:563 | 13:564
└─ Frame 7  FRAME VERTICAL gap 4, hug                                                   13:554 | 13:560
   ├─ title  TEXT hug, "small" (Medium 14/14), raw #000000  "Introduction"              13:552 | 13:561
   └─ description  TEXT W fixed 227 / H hug, "subtle" 14/20, slate/500                  13:553 | 13:562
```

## Raw values and target tokens

| Node | Layer | Property | Current | Bound today | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 13:566 | navigation menu content item (set) | stroke | #9747ff | no | LEAVE | high | Figma component-set outline (#9747ff dashed); leave alone |
| 13:563 | state=Default | fill | #ffffff | no | Theme/popover/popover | medium | link is transparent on the popover viewport; could be removed |
| 13:563 | state=Default | cornerRadius | 6 | no | Radius/radius-sm | high | NavigationMenuLink rounded-sm = 6 |
| 13:563 | state=Default | paddingTop | 12 | no | Spacing/spacing/2 | medium | NavigationMenuLink p-2 (Figma 12 is the old p-3) |
| 13:563 | state=Default | paddingRight | 12 | no | Spacing/spacing/2 | medium | NavigationMenuLink p-2 (Figma 12 is the old p-3) |
| 13:563 | state=Default | paddingBottom | 12 | no | Spacing/spacing/2 | medium | NavigationMenuLink p-2 (Figma 12 is the old p-3) |
| 13:563 | state=Default | paddingLeft | 12 | no | Spacing/spacing/2 | medium | NavigationMenuLink p-2 (Figma 12 is the old p-3) |
| 13:554 | Frame 7 | itemSpacing | 4 | no | Spacing/spacing/1 | high | flex-col gap-1 |
| 13:552 | title | fill | #000000 (raw) | no | Theme/popover/popover-foreground | high | title text-sm font-medium leading-none |
| 13:552 | title | textStyle | small (Inter Medium 14/14) | text style | Typography/text style ui/label | high | leading-none font-medium = ui/label |
| 13:553 | description | fill | #64748b (style slate/500) | paint style | Theme/muted/muted-foreground | high | text-muted-foreground |
| 13:553 | description | textStyle | subtle (Inter Regular 14/20) | text style | Typography/text style ui/text-sm | high | text-sm leading-snug line-clamp-2 (19.25px; 20 is close) |
| 13:564 | state=selected | fill | #f1f5f9 (style slate/100) | paint style | Theme/accent/accent | high | hover/focus:bg-accent (active: bg-accent/50) |
| 13:564 | state=selected | cornerRadius | 6 | no | Radius/radius-sm | high | NavigationMenuLink rounded-sm = 6 |
| 13:564 | state=selected | paddingTop | 12 | no | Spacing/spacing/2 | medium | NavigationMenuLink p-2 (Figma 12 is the old p-3) |
| 13:564 | state=selected | paddingRight | 12 | no | Spacing/spacing/2 | medium | NavigationMenuLink p-2 (Figma 12 is the old p-3) |
| 13:564 | state=selected | paddingBottom | 12 | no | Spacing/spacing/2 | medium | NavigationMenuLink p-2 (Figma 12 is the old p-3) |
| 13:564 | state=selected | paddingLeft | 12 | no | Spacing/spacing/2 | medium | NavigationMenuLink p-2 (Figma 12 is the old p-3) |
| 13:560 | Frame 7 | itemSpacing | 4 | no | Spacing/spacing/1 | high | flex-col gap-1 |
| 13:561 | title | fill | #000000 (raw) | no | Theme/accent/accent-foreground | high | title text-sm font-medium leading-none |
| 13:561 | title | textStyle | small (Inter Medium 14/14) | text style | Typography/text style ui/label | high | leading-none font-medium = ui/label |
| 13:562 | description | fill | #64748b (style slate/500) | paint style | Theme/muted/muted-foreground | high | text-muted-foreground |
| 13:562 | description | textStyle | subtle (Inter Regular 14/20) | text style | Typography/text style ui/text-sm | high | text-sm leading-snug line-clamp-2 (19.25px; 20 is close) |

23 raw values; confidence: high 14, medium 9. No node in this component is bound to a variable today.

## Divergences from shadcn (new-york-v4)

1. Padding 12 (old `p-3`); current shadcn is `p-2` (8). Radius 6 matches rounded-sm (6).
2. Title raw #000 → popover-foreground / accent-foreground. Description should clamp to 2 lines (leading-snug 19.25).
3. `selected` conflates hover/focus (bg-accent) and active (`data-[active=true]`: bg-accent/50). Missing focus ring.
4. Description width fixed 227 inside a hugging item; should FILL the grid column.
5. No TEXT properties for title/description; inner frame named "Frame 7"; dead gap 10 on the outer frame.

## API after UXA-18 cleanup

`navigation menu content item` 13:566: `state` = default, hover (was selected; full `bg-accent` = hover/focus).

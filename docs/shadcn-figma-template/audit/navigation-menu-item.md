# navigation menu item (Primitives)

- Component set: `navigation menu item` **13:551**, page Primitives (1:22). Dashed #9747ff outline, radius 5; **no auto layout** on the set (variants placed by x/y).
- Used by: `navigation menu` 13:764 (3) and "navigation menu and content" (13:788, 3).

## What it is in shadcn

`NavigationMenuTrigger` (and `NavigationMenuLink` styled with `navigationMenuTriggerStyle()`):
`group inline-flex h-9 w-max items-center justify-center rounded-md bg-background px-4 py-2 text-sm
font-medium hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground
focus-visible:ring-[3px] ring-ring/50 disabled:opacity-50 data-[state=open]:bg-accent/50
data-[state=open]:text-accent-foreground`. Trigger adds `ChevronDownIcon relative top-[1px] ml-1
size-3`, rotated 180° when open.

## Variants

| Variant | id | Meaning |
| --- | --- | --- |
| type=dropdown, state=default | 13:545 | trigger, closed (chevron-down) |
| type=Default, state=selected | 13:546 | trigger, open (chevron-up, slate/100) — named "Default" |
| type=link, state=selected | 13:547 | link, hover/active (slate/100, hidden chevron) |
| type=link, state=Default | 13:549 | link, default (white style, hidden chevron) |

Variant properties: `type` = Default | dropdown | link; `state` = Default | default | selected
(duplicate casing). Only 4 of the 9 combinations exist. No component properties (no TEXT property).
Nested: `icon/chevron-down` 4:4969, `icon/chevron-up` 4:4974 (Icons page).

## Anatomy

```
<variant>  COMPONENT VERTICAL pad 8/16/8/16 gap 10, hug (150x36 trigger / 134x36 link)
           fill #fff (default) | slate/100 + radius 6 (selected)                     13:545 13:546 13:547 13:549
└─ Group 3  GROUP (needless)                                                          13:525 13:528 13:535 13:541
   └─ Frame 3  FRAME HORIZONTAL gap 4, align center, hug                              13:524 13:529 13:536 13:542
      ├─ "Getting started"  TEXT hug, subtle-medium, slate/900                        13:521 13:530 13:537 13:543
      └─ icon/chevron-down | chevron-up  INSTANCE 12x12 (hidden in link variants)     13:522 13:531 13:538 13:544
         └─ Vector 6x3  stroke #000 1 (from icon main)
```

## Raw values and target tokens

| Node | Layer | Property | Current | Bound today | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 13:551 | navigation menu item (set) | stroke | #9747ff | no | LEAVE | high | Figma component-set outline (#9747ff dashed); leave alone |
| 13:545 | type=dropdown, state=default | fill | #ffffff | no | Theme/base/background | high | navigationMenuTriggerStyle bg-background |
| 13:545 | type=dropdown, state=default | cornerRadius | 0 | no | Radius/radius-md | medium | rounded-md applies in every state; missing on default variants |
| 13:545 | type=dropdown, state=default | paddingTop | 8 | no | Spacing/spacing/2 | high | px-4 py-2 (h-9) |
| 13:545 | type=dropdown, state=default | paddingRight | 16 | no | Spacing/spacing/4 | high | px-4 py-2 (h-9) |
| 13:545 | type=dropdown, state=default | paddingBottom | 8 | no | Spacing/spacing/2 | high | px-4 py-2 (h-9) |
| 13:545 | type=dropdown, state=default | paddingLeft | 16 | no | Spacing/spacing/4 | high | px-4 py-2 (h-9) |
| 13:524 | Frame 3 | itemSpacing | 4 | no | Spacing/spacing/1 | high | chevron ml-1 |
| 13:521 | label | fill | #0f172a (style slate/900) | paint style | Theme/base/foreground | high | inherits foreground |
| 13:521 | label | textStyle | subtle-medium | text style | Typography/text style ui/text-sm-medium | high | text-sm font-medium |
| 13:546 | type=Default, state=selected | fill | #f1f5f9 (style slate/100) | paint style | Theme/accent/accent | medium | open trigger: bg-accent/50 (paint opacity 50%) |
| 13:546 | type=Default, state=selected | cornerRadius | 6 | no | Radius/radius-md | high | rounded-md = 8 |
| 13:546 | type=Default, state=selected | paddingTop | 8 | no | Spacing/spacing/2 | high | px-4 py-2 (h-9) |
| 13:546 | type=Default, state=selected | paddingRight | 16 | no | Spacing/spacing/4 | high | px-4 py-2 (h-9) |
| 13:546 | type=Default, state=selected | paddingBottom | 8 | no | Spacing/spacing/2 | high | px-4 py-2 (h-9) |
| 13:546 | type=Default, state=selected | paddingLeft | 16 | no | Spacing/spacing/4 | high | px-4 py-2 (h-9) |
| 13:529 | Frame 3 | itemSpacing | 4 | no | Spacing/spacing/1 | high | chevron ml-1 |
| 13:530 | label | fill | #0f172a (style slate/900) | paint style | Theme/accent/accent-foreground | high | open/hover/focus: text-accent-foreground |
| 13:530 | label | textStyle | subtle-medium | text style | Typography/text style ui/text-sm-medium | high | text-sm font-medium |
| 13:547 | type=link, state=selected | fill | #f1f5f9 (style slate/100) | paint style | Theme/accent/accent | medium | hover/focus bg-accent; active link data-[active=true]:bg-accent/50 |
| 13:547 | type=link, state=selected | cornerRadius | 6 | no | Radius/radius-md | high | rounded-md = 8 |
| 13:547 | type=link, state=selected | paddingTop | 8 | no | Spacing/spacing/2 | high | px-4 py-2 (h-9) |
| 13:547 | type=link, state=selected | paddingRight | 16 | no | Spacing/spacing/4 | high | px-4 py-2 (h-9) |
| 13:547 | type=link, state=selected | paddingBottom | 8 | no | Spacing/spacing/2 | high | px-4 py-2 (h-9) |
| 13:547 | type=link, state=selected | paddingLeft | 16 | no | Spacing/spacing/4 | high | px-4 py-2 (h-9) |
| 13:536 | Frame 3 | itemSpacing | 4 | no | Spacing/spacing/1 | high | chevron ml-1 |
| 13:537 | label | fill | #0f172a (style slate/900) | paint style | Theme/accent/accent-foreground | high | open/hover/focus: text-accent-foreground |
| 13:537 | label | textStyle | subtle-medium | text style | Typography/text style ui/text-sm-medium | high | text-sm font-medium |
| 13:549 | type=link, state=Default | fill | #ffffff (style white) | paint style | Theme/base/background | high | navigationMenuTriggerStyle bg-background |
| 13:549 | type=link, state=Default | cornerRadius | 0 | no | Radius/radius-md | medium | rounded-md applies in every state; missing on default variants |
| 13:549 | type=link, state=Default | paddingTop | 8 | no | Spacing/spacing/2 | high | px-4 py-2 (h-9) |
| 13:549 | type=link, state=Default | paddingRight | 16 | no | Spacing/spacing/4 | high | px-4 py-2 (h-9) |
| 13:549 | type=link, state=Default | paddingBottom | 8 | no | Spacing/spacing/2 | high | px-4 py-2 (h-9) |
| 13:549 | type=link, state=Default | paddingLeft | 16 | no | Spacing/spacing/4 | high | px-4 py-2 (h-9) |
| 13:542 | Frame 3 | itemSpacing | 4 | no | Spacing/spacing/1 | high | chevron ml-1 |
| 13:543 | label | fill | #0f172a (style slate/900) | paint style | Theme/base/foreground | high | inherits foreground |
| 13:543 | label | textStyle | subtle-medium | text style | Typography/text style ui/text-sm-medium | high | text-sm font-medium |
| I13:522;4:1220 | chevron Vector | stroke | #000000 (raw, from icon main) | no | Theme/base/foreground | medium | ChevronDownIcon inherits currentColor (accent-foreground when open). Fix at icon level or as override |
| I13:522;4:1220 | chevron Vector | strokeWeight | 1 | no | LEAVE | high | icon geometry |
| I13:531;4:1232 | chevron Vector | stroke | #000000 (raw, from icon main) | no | Theme/base/foreground | medium | ChevronDownIcon inherits currentColor (accent-foreground when open). Fix at icon level or as override |
| I13:531;4:1232 | chevron Vector | strokeWeight | 1 | no | LEAVE | high | icon geometry |
| 13:538 | icon/chevron-up (hidden) | fill | #ffffff (hidden) | no | LEAVE | high | hidden chevron in link variants; delete |
| 13:544 | icon/chevron-up (hidden) | fill | #ffffff (hidden) | no | LEAVE | high | hidden chevron in link variants; delete |

43 raw values; confidence: high 37, medium 6. No node in this component is bound to a variable today.

## Divergences from shadcn (new-york-v4)

1. Variant naming is broken: "type=Default" is really the open dropdown trigger; `Default`/`default` duplicate state values; sparse matrix. Suggested: `type` = trigger | link, `state` = default | hover | open (trigger only) | active (link only) | focus | disabled.
2. Open state should be `accent` at 50% (`bg-accent/50`), hover/focus full accent; Figma has one slate-100 for both.
3. Default variants have no radius (shadcn rounded-md always), so hover fill corners are wrong when swapped.
4. Chevron: separate chevron-up component instead of rotating chevron-down 180°; stroke raw #000; shadcn uses currentColor (foreground / accent-foreground) and `top-[1px]` nudge.
5. Group wrapping an auto-layout frame inside an auto-layout component; delete the group. Link variants keep a hidden chevron.
6. Missing focus-visible ring and disabled states; no TEXT property for the label.

## API after UXA-18 cleanup

`navigation menu item` 13:551: `type` = trigger (was dropdown), link; `state` = closed / open for the trigger, default / hover for the link (was selected; its full `bg-accent` is shadcn's hover). `type` is a part selector (NavigationMenuTrigger vs NavigationMenuLink), not a code prop.

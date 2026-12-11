# accordion Item (Primitives)

- Component set: `accordion Item` **1:55**, page Primitives (1:22). Dashed #9747ff outline, radius 5.
- Used by: accordion (6:237, 3 instances).

## What it is in shadcn

`AccordionItem` (`border-b last:border-b-0`) containing `AccordionTrigger` (header `flex`, trigger
`flex flex-1 items-start justify-between gap-4 rounded-md py-4 text-left text-sm font-medium
hover:underline focus-visible:ring-[3px] ring-ring/50 disabled:opacity-50`, ChevronDown `size-4
shrink-0 translate-y-0.5 text-muted-foreground`, rotated 180° when open) and `AccordionContent`
(`overflow-hidden text-sm`, inner `pt-0 pb-4`).

## Variants

| Variant | id | Size |
| --- | --- | --- |
| State=closed | 1:53 | 450x56 (W fixed) |
| State=open | 1:54 | 450x92 (W hug) |

Variant property `State` = closed | open. No component properties (no TEXT for question/answer, no
boolean for last item). No nested instances: the chevron is a detached FRAME copy of the icon.

## Anatomy

```
State=closed  COMPONENT HORIZONTAL pad 16/0/16/0 gap 18, W fixed 450 / H hug, align center, fill #fff
              effect INNER_SHADOW (0,-1, blur 0, #e2e8f0 100%) = fake bottom border                 1:53
├─ "Is it accessible"  TEXT fill/hug, no style: Inter Medium 16/24, raw #0f172a                      1:23
└─ chevron-down  FRAME 16x16 fixed, clip, hidden white fill                                           1:25
   └─ Vector 8x4  stroke raw #0f172a 1.33                                                             1:26

State=open  COMPONENT VERTICAL pad 0/0/16/0 gap 0, hug, fill #fff, same INNER_SHADOW                 1:54
├─ Accordio item Opened  FRAME HORIZONTAL pad 16/0/16/0 gap 18, W fixed 450, fill #fff               1:28
│  ├─ "Is it accessible"  TEXT (same raw values)                                                      1:29
│  └─ chevron-down  FRAME 16x16 (not rotated)                                                         1:30
│     └─ Vector  stroke #0f172a                                                                       1:31
└─ answer  TEXT hug (313 wide, does not wrap), "subtle" 14/20, slate/900                               1:32
```

## Raw values and target tokens

| Node | Layer | Property | Current | Bound today | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1:55 | accordion Item (set) | stroke | #9747ff | no | LEAVE | high | Figma component-set outline (#9747ff dashed); leave alone |
| 1:53 | State=closed | fill | #ffffff | no | Theme/base/background | medium | accordion item has no background in shadcn; could be removed |
| 1:53 | State=closed | stroke | none (INNER_SHADOW 0,-1 #e2e8f0 fakes the border) | no | Theme/border/border | high | AccordionItem border-b: replace the inner shadow with a 1px bottom stroke bound to border/border (last:border-b-0) |
| 1:54 | State=open | fill | #ffffff | no | Theme/base/background | medium | accordion item has no background in shadcn; could be removed |
| 1:54 | State=open | stroke | none (INNER_SHADOW 0,-1 #e2e8f0 fakes the border) | no | Theme/border/border | high | AccordionItem border-b: replace the inner shadow with a 1px bottom stroke bound to border/border (last:border-b-0) |
| 1:53 | State=closed | paddingTop | 16 | no | Spacing/spacing/4 | high | trigger py-4 |
| 1:53 | State=closed | paddingBottom | 16 | no | Spacing/spacing/4 | high | trigger py-4 |
| 1:53 | State=closed | itemSpacing | 18 | no | Spacing/spacing/4 | high | gap-4 = 16 |
| 1:54 | State=open | paddingBottom | 16 | no | Spacing/spacing/4 | high | content pb-4 |
| 1:28 | Accordio item Opened (trigger) | fill | #ffffff | no | LEAVE | medium | duplicate fill on trigger row; remove |
| 1:28 | Accordio item Opened (trigger) | paddingTop | 16 | no | Spacing/spacing/4 | high | py-4 |
| 1:28 | Accordio item Opened (trigger) | paddingBottom | 16 | no | Spacing/spacing/4 | high | py-4 |
| 1:28 | Accordio item Opened (trigger) | itemSpacing | 18 | no | Spacing/spacing/4 | high | gap-4 |
| 1:23 | trigger label | fill | #0f172a (raw, no style) | no | Theme/base/foreground | high | inherits foreground |
| 1:23 | trigger label | textStyle | none (Inter Medium 16/24) | no | Typography/text style ui/text-sm-medium | high | trigger text-sm font-medium (Figma is 16px) |
| 1:29 | trigger label | fill | #0f172a (raw, no style) | no | Theme/base/foreground | high | inherits foreground |
| 1:29 | trigger label | textStyle | none (Inter Medium 16/24) | no | Typography/text style ui/text-sm-medium | high | trigger text-sm font-medium (Figma is 16px) |
| 1:25 | chevron-down frame | fill | #ffffff (hidden) | no | LEAVE | high | hidden paint on detached icon frame; replace frame with icon/chevron-down instance |
| 1:26 | chevron Vector | stroke | #0f172a (raw) | no | Theme/muted/muted-foreground | high | ChevronDownIcon text-muted-foreground |
| 1:26 | chevron Vector | strokeWeight | 1.333 | no | LEAVE | high | icon geometry |
| 1:30 | chevron-down frame | fill | #ffffff (hidden) | no | LEAVE | high | hidden paint on detached icon frame; replace frame with icon/chevron-down instance |
| 1:31 | chevron Vector | stroke | #0f172a (raw) | no | Theme/muted/muted-foreground | high | ChevronDownIcon text-muted-foreground |
| 1:31 | chevron Vector | strokeWeight | 1.333 | no | LEAVE | high | icon geometry |
| 1:32 | content text | fill | #0f172a (style slate/900) | paint style | Theme/base/foreground | high | content inherits foreground |
| 1:32 | content text | textStyle | subtle (Inter Regular 14/20) | text style | Typography/text style ui/text-sm | high | content text-sm |

25 raw values; confidence: high 22, medium 3. No node in this component is bound to a variable today.

## Divergences from shadcn (new-york-v4)

1. Border faked with an inner shadow; use a 1px bottom stroke bound to border/border (and a `last` boolean to drop it).
2. Trigger text 16px Medium with no text style; shadcn is text-sm font-medium. Gap 18 → 16 (gap-4). `items-start` (Figma centres).
3. Chevron is a detached frame, raw #0f172a; should be an `icon/chevron-down` instance coloured muted-foreground, rotated 180° in `open` (it is not rotated now).
4. Answer text does not wrap (HUG); should FILL width. Open variant width hugs instead of fixed/fill.
5. Missing states: hover (underline on trigger), focus-visible ring (radius-md, 3px ring/50), disabled 50%.
6. No TEXT properties for question/answer; "Accordio item Opened" typo; component named `accordion Item` (inconsistent casing). White fills on item and trigger row are not in shadcn.

## API after UXA-18 cleanup

Set renamed `accordion Item` → `accordion item` (1:55). `State` → `state` = closed, open.

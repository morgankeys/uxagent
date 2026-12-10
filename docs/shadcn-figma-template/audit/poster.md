# poster (Primitives)

- Component: `poster` **13:575** (single COMPONENT), page Primitives (1:22). 188x270, **no auto layout**.
- Used by: `navigation menu content` type=with picture (13:662, instance 13:661) and "navigation menu and content" (13:788, 1).

## What it is in shadcn

The featured link in the navigation-menu demo's "Getting started" panel
(`<NavigationMenuLink asChild><a className="flex h-full w-full flex-col justify-end rounded-md
bg-linear-to-b from-muted/50 to-muted p-6 no-underline outline-hidden select-none focus:shadow-md">`
with a title `mt-4 mb-2 text-lg font-medium` and `text-sm leading-tight text-muted-foreground`).
It is demo content, not a ui primitive. The Figma copy is from the old shadcn site (brand gradient
+ logo dot). (Demo classes quoted from the shadcn docs demo, not from the `src/` ui files.)

## Properties

No variants, no component properties.

## Anatomy

```
poster  COMPONENT (no auto layout) 188x270                                       13:575
├─ Rectangle 4  RECTANGLE 188x270 at 0,0, radius 5, linear gradient
│               #db4e66 (0) → #a24688 (0.4) → #4e3aba (1)                         13:567
└─ Group 5  GROUP at 24,100                                                       13:572
   └─ Frame 6  FRAME VERTICAL gap 20, hug 140x146                                 13:574
      ├─ Ellipse 3  ELLIPSE 22x22 fill #fff (logo placeholder)                   13:568
      └─ Frame 6  FRAME VERTICAL gap 8, hug                                       13:573
         ├─ "shadcn/ui"  TEXT hug, no style: Inter Medium 18/24, #fff              13:569
         └─ description  TEXT W 140 fixed, no style: Inter Regular 14/18, -0.6% tracking, slate/200   13:570
```

## Raw values and target tokens

| Node | Layer | Property | Current | Bound today | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 13:567 | Rectangle 4 | fill | GRADIENT_LINEAR #db4e66 -> #a24688 -> #4e3aba | no | Theme/muted/muted | low | current v4 demo: bg-linear-to-b from-muted/50 to-muted. The pink/purple gradient is legacy marketing art; either rebind both stops to muted (50% / 100%) or LEAVE as artwork |
| 13:567 | Rectangle 4 | cornerRadius | 5 | no | Radius/radius-md | high | rounded-md = 8 |
| 13:575 | poster | paddingLeft | none (content at absolute x=24) | no | Spacing/spacing/6 | medium | demo link is flex-col justify-end p-6; make poster auto-layout with p-6 |
| 13:575 | poster | paddingBottom | none (content at absolute y=100) | no | Spacing/spacing/6 | medium | p-6 |
| 13:568 | Ellipse 3 | fill | #ffffff | no | LEAVE | low | logo placeholder (not in current demo); artwork |
| 13:574 | Frame 6 | itemSpacing | 20 | no | Spacing/spacing/4 | medium | title mt-4 |
| 13:573 | Frame 6 | itemSpacing | 8 | no | Spacing/spacing/2 | high | title mb-2 |
| 13:569 | shadcn/ui | fill | #ffffff (raw) | no | Theme/popover/popover-foreground | medium | title inherits popover-foreground on the muted gradient |
| 13:569 | shadcn/ui | textStyle | none (Inter Medium 18/24) | no | Typography/text style prose/large | low | demo is text-lg font-medium; contract has no lg-medium style (prose/large is semibold). Propose ui/text-lg-medium or leave raw |
| 13:570 | description | fill | #e2e8f0 (style slate/200) | paint style | Theme/muted/muted-foreground | medium | text-muted-foreground |
| 13:570 | description | textStyle | none (Inter Regular 14/18, -0.6% tracking) | no | Typography/text style ui/text-sm | medium | text-sm leading-tight (17.5px); ui/text-sm is 14/20 |

11 raw values; confidence: high 2, low 3, medium 6. No node in this component is bound to a variable today.

## Divergences from shadcn (new-york-v4)

1. Brand gradient instead of `from-muted/50 to-muted`; white text instead of foreground / muted-foreground. Decide: theme it (recommended for a template) or keep as artwork.
2. Positioned by absolute x/y inside a Group, not auto layout `flex-col justify-end p-6`; content will not reflow.
3. Text has no styles (18/24 medium title; 14/18 with -0.6% tracking). Contract lacks a text-lg medium style.
4. Radius 5 → rounded-md (8). Two frames both named "Frame 6". No focus state (`focus:shadow-md`).

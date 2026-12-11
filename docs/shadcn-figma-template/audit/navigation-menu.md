# navigation menu (Primitives)

- Component: `navigation menu` **13:764** (single COMPONENT), page Primitives (1:22). 435x36.
- Used by: "navigation menu and content" (13:788, 1).

## What it is in shadcn

`NavigationMenu` root (`relative flex max-w-max flex-1 items-center justify-center`, renders the
viewport) + `NavigationMenuList` (`group flex flex-1 list-none items-center justify-center gap-1`)
+ `NavigationMenuItem` (`relative`) wrappers around triggers/links.

## Properties

No variants, no component properties. No fill, stroke, or radius (correct: the list has none).

## Anatomy

```
navigation menu  COMPONENT HORIZONTAL pad 0 gap 0, hug 435x36                                   13:764
├─ navigation menu item INSTANCE → type=Default, state=selected (13:546)  "Getting started" (open)  13:716
├─ navigation menu item INSTANCE → type=dropdown, state=default (13:545)  "Components"            13:722
└─ navigation menu item INSTANCE → type=dropdown, state=default (13:545)  "Documentation"         13:728
```

Instance overrides: characters only. Nested chevron vectors inherit raw #000 from the icon mains
(see navigation-menu-item.md).

## Raw values and target tokens

| Node | Layer | Property | Current | Bound today | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 13:764 | navigation menu | itemSpacing | 0 | no | Spacing/spacing/1 | high | NavigationMenuList gap-1 |

1 raw values; confidence: high 1. No node in this component is bound to a variable today.

## Divergences from shadcn (new-york-v4)

1. Gap 0 → gap-1 (4).
2. Demo's third entry is a link ("Docs", `navigationMenuTriggerStyle`), not a dropdown "Documentation"; no link item shown.
3. The open trigger is not composed with its viewport (`navigation menu content`, `mt-1.5` below); the open state relies on a separately placed frame on the Components page.
4. Items hard-wired; no slot for N items.

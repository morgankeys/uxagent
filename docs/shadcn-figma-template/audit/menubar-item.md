# menubar item (Primitives)

- Component set: `menubar item` **8:314**, page Primitives (1:22). Dashed #9747ff outline, radius 5.
- Used by: `menubar` 8:325 (4) and "menubar and content" (13:443, 4).

## What it is in shadcn

`MenubarTrigger`: `flex items-center rounded-sm px-2 py-1 text-sm font-medium outline-hidden
select-none focus:bg-accent focus:text-accent-foreground data-[state=open]:bg-accent
data-[state=open]:text-accent-foreground`. (Not `MenubarItem`, which is the row inside the menu and
is covered by `menu item`.)

## Variants

| Variant | id | Size |
| --- | --- | --- |
| state=default | 8:312 | 48x32 |
| state=selected | 8:313 | 50x32 |

Variant property `state` = default | selected. No component properties (no TEXT property).

## Anatomy

```
state=default | selected  COMPONENT HORIZONTAL pad 6/12/6/12 gap 0, hug
   default: fill #fff, radius 0 | selected: fill slate/100, radius 4                          8:312 | 8:313
└─ label TEXT hug, subtle-medium 14/20, raw #000000  ("File" / "Edit")                        8:303 | 8:306
```

## Raw values and target tokens

| Node | Layer | Property | Current | Bound today | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 8:314 | menubar item (set) | stroke | #9747ff | no | LEAVE | high | Figma component-set outline (#9747ff dashed); leave alone |
| 8:312 | state=default | fill | #ffffff | no | Theme/base/background | medium | trigger is transparent over the menubar bg-background; could be removed |
| 8:312 | state=default | cornerRadius | 0 | no | Radius/radius-sm | medium | rounded-sm on every state |
| 8:312 | state=default | paddingTop | 6 | no | Spacing/spacing/1 | medium | MenubarTrigger px-2 py-1 (current 12/6 -> 32px tall vs 28px) |
| 8:312 | state=default | paddingRight | 12 | no | Spacing/spacing/2 | medium | MenubarTrigger px-2 py-1 (current 12/6 -> 32px tall vs 28px) |
| 8:312 | state=default | paddingBottom | 6 | no | Spacing/spacing/1 | medium | MenubarTrigger px-2 py-1 (current 12/6 -> 32px tall vs 28px) |
| 8:312 | state=default | paddingLeft | 12 | no | Spacing/spacing/2 | medium | MenubarTrigger px-2 py-1 (current 12/6 -> 32px tall vs 28px) |
| 8:303 | label | fill | #000000 (raw) | no | Theme/base/foreground | high | inherits foreground |
| 8:303 | label | textStyle | subtle-medium | text style | Typography/text style ui/text-sm-medium | high | text-sm font-medium |
| 8:313 | state=selected | fill | #f1f5f9 (style slate/100) | paint style | Theme/accent/accent | high | data-[state=open]/focus:bg-accent |
| 8:313 | state=selected | cornerRadius | 4 | no | Radius/radius-sm | high | rounded-sm = 6 |
| 8:313 | state=selected | paddingTop | 6 | no | Spacing/spacing/1 | medium | MenubarTrigger px-2 py-1 (current 12/6 -> 32px tall vs 28px) |
| 8:313 | state=selected | paddingRight | 12 | no | Spacing/spacing/2 | medium | MenubarTrigger px-2 py-1 (current 12/6 -> 32px tall vs 28px) |
| 8:313 | state=selected | paddingBottom | 6 | no | Spacing/spacing/1 | medium | MenubarTrigger px-2 py-1 (current 12/6 -> 32px tall vs 28px) |
| 8:313 | state=selected | paddingLeft | 12 | no | Spacing/spacing/2 | medium | MenubarTrigger px-2 py-1 (current 12/6 -> 32px tall vs 28px) |
| 8:306 | label | fill | #000000 (raw) | no | Theme/accent/accent-foreground | high | open: text-accent-foreground |
| 8:306 | label | textStyle | subtle-medium | text style | Typography/text style ui/text-sm-medium | high | text-sm font-medium |

17 raw values; confidence: high 7, medium 10. No node in this component is bound to a variable today.

## Divergences from shadcn (new-york-v4)

1. Padding 12/6 (32px tall); shadcn px-2 py-1 (28px tall inside the h-9 bar with p-1).
2. Label raw #000 (no style); should be foreground / accent-foreground.
3. Radius 4 only on selected → rounded-sm (6) always. Default has a white fill; trigger is transparent.
4. `selected` should be named `open` (data-state=open) and a separate `focus` state exists in shadcn with the same look. No disabled state.
5. No TEXT property for the label.

## API after UXA-18 cleanup

`menubar item` 8:314 (MenubarTrigger): `state` = closed (was default), open (was selected), as `data-state`.

# menubar (Primitives)

- Component: `menubar` **8:325** (single COMPONENT), page Primitives (1:22). 233x40.
- Used by: "menubar and content" (13:443, 1).

## What it is in shadcn

`Menubar` root: `flex h-9 items-center gap-1 rounded-md border bg-background p-1 shadow-xs`,
holding `MenubarMenu` → `MenubarTrigger`s (the demo: File, Edit, View, Profiles).

## Properties

No variants, no component properties.

## Anatomy

```
menubar  COMPONENT HORIZONTAL pad 4/5/4/5 gap 0, hug 233x40, radius 6, fill #fff, stroke slate/300 1 inside   8:325
├─ menubar item INSTANCE → state=default (8:312)  "File"      8:315
├─ menubar item INSTANCE → state=default (8:312)  "Edit"      8:317
├─ menubar item INSTANCE → state=selected (8:313) "View"      8:319
└─ menubar item INSTANCE → state=default (8:312)  "Profile"   8:321
```

Instance overrides: label characters only.

## Raw values and target tokens

| Node | Layer | Property | Current | Bound today | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 8:325 | menubar | fill | #ffffff | no | Theme/base/background | high | Menubar bg-background |
| 8:325 | menubar | stroke | #cbd5e1 (style slate/300) | paint style | Theme/border/border | high | Menubar `border` uses --border (not --input) |
| 8:325 | menubar | strokeWeight | 1 | no | LEAVE | high | 1px border |
| 8:325 | menubar | cornerRadius | 6 | no | Radius/radius-md | high | rounded-md = 8 |
| 8:325 | menubar | paddingTop | 4 | no | Spacing/spacing/1 | high | p-1 |
| 8:325 | menubar | paddingBottom | 4 | no | Spacing/spacing/1 | high | p-1 |
| 8:325 | menubar | paddingLeft | 5 | no | Spacing/spacing/1 | medium | p-1 (current 5) |
| 8:325 | menubar | paddingRight | 5 | no | Spacing/spacing/1 | medium | p-1 (current 5) |
| 8:325 | menubar | itemSpacing | 0 | no | Spacing/spacing/1 | high | gap-1 missing |
| 8:325 | menubar | height | 40 | no | Spacing/spacing/9 | high | h-9 = 36 |
| 8:325 | menubar | effectStyle | none | no | Effect shadow/xs | high | shadow-xs missing |

11 raw values; confidence: high 9, medium 2. No node in this component is bound to a variable today.

## Divergences from shadcn (new-york-v4)

1. Height 40 → h-9 36 (follows from the 32px triggers); padding 5 horizontally → 4; gap 0 → gap-1.
2. Stroke slate-300 (input-like) → `border` (border/border). No shadow-xs.
3. "Profile" vs demo "Profiles". Four triggers hard-wired.

# section items (Primitives)

- Component set: `section items` **2:257**, page Primitives (1:22). Set frame: vertical, padding 20, gap 30, radius 5, dashed #9747ff outline.
- Used by: dropdown menu (4:6588, 3), context menu (12:393, 3), menubar and content (13:443, 2), command (57:1305, 2), select options (13:2034, 3).

## What it is in shadcn

Pre-assembled slices of a menu's content: the `DropdownMenuSeparator` / `ContextMenuSeparator` /
`MenubarSeparator` / `SelectSeparator` / `CommandSeparator` (`-mx-1 my-1 h-px bg-border`;
Command's has no `my-1`) and `DropdownMenuGroup` blocks of `menu item` instances sitting on the
content surface (`bg-popover p-1`). The content shell itself (`rounded-md border bg-popover p-1
shadow-md`, sub-content `shadow-lg`, `min-w-[8rem]`) is not here; the composed menus on the
Components page stack these slices. The slices reproduce the shadcn **context-menu demo**
(Back/Forward/Reload/More Tools ▸, Show Bookmark Bar ✓/Show Full Urls, People label, Pedro
Duarte/Colm Tuite radio group).

## Variants

| Variant | id | Size | Content |
| --- | --- | --- | --- |
| type=divider | 2:199 | 246x0 | Line 1 (1:158) |
| type=top section | 12:504 | 246x138 | 4 menu items: Back ⌘[, Forward ⌘] (disabled), Reload ⌘R, More Tools ▸ (hover) |
| type=middle section | 12:516 | 246x74 | Frame 4 (12:423): Show Bookmark Bar ✓ ⌘⇧B, Show Full Urls |
| type=title section | 12:521 | 246x42 | 1 menu item (section title variant) "People " |
| type=bottom section | 12:522 | 246x106 | Frame 4 (12:429): Pedro Duarte, Colm Tuite, Pietro Schirano |

Variant property: `type` = divider | bottom section | middle section | title section | top section. No component properties; content is fixed (no slots, no booleans).

## Anatomy

```
type=divider  COMPONENT VERTICAL pad 0 gap 0, hug (246x0), fill #fff                     2:199
└─ Line 1  LINE 246x0  stroke slate/100 1px center                                         1:158

type=top section  COMPONENT VERTICAL pad 5 gap 0, hug, fill #fff                          12:504
├─ menu item  INSTANCE (State=default) 236x32 pad 6/8/6/32  "Back"  shortcut "⌘["          12:418
├─ menu item  INSTANCE (State=diabled) "Forward" "⌘]"                                      12:419
├─ menu item  INSTANCE (State=default) "Reload" "⌘R"                                       12:420
└─ menu item  INSTANCE (State=hover)   "More Tools", right icon on, right text off         12:421

type=middle section  COMPONENT VERTICAL pad 5 gap 10, fill #fff                           12:516
└─ Frame 4  FRAME VERTICAL pad 0 gap 0 hug                                                 12:423
   ├─ menu item  INSTANCE pad 6/8/6/8, left icon = icon/check  "Show Bookmark Bar" "⌘⇧B︎"   12:424
   └─ menu item  INSTANCE pad L 32 "Show Full Urls"                                       12:425

type=title section  COMPONENT VERTICAL pad 5 gap 10, fill #fff                            12:521
└─ menu item  INSTANCE (type=section title) "People "; text style overridden to subtle-medium 12:427

type=bottom section  COMPONENT VERTICAL pad 5 gap 10, fill #fff                           12:522
└─ Frame 4  FRAME VERTICAL pad 0 gap 0                                                     12:429
   ├─ menu item "Pedro Duarte"  12:430   ├─ "Colm Tuite" 12:431   └─ "Pietro Schirano" 12:432
```

Instance overrides worth noting: every item except 12:424 overrides `paddingLeft` to 32 (the inset);
most override `cornerRadius`, `width`, `height`, `paddingRight` (values equal to the main); label
and shortcut `textStyleId` / `fills` are re-set to the same slate styles; 12:419 overrides opacity.
Nested main: `menu item` 4:6163 (variants 4:6157, 4:6553, 4:6337, 12:349) and `icon/check` 4:4966,
`icon/chevron-right` 4:4973.

## Raw values and target tokens

| Node | Layer | Property | Current | Bound today | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2:257 | section items (set) | stroke | #9747ff | no | LEAVE | high | Figma component-set outline (#9747ff dashed); leave alone |
| 2:199 | type=divider | fill | #ffffff | no | Theme/popover/popover | medium | separator sits on the popover; fill could be removed |
| 2:199 | type=divider | paddingTop | 0 | no | Spacing/spacing/1 | medium | DropdownMenuSeparator -mx-1 my-1: add 4px top/bottom margin as padding |
| 2:199 | type=divider | paddingBottom | 0 | no | Spacing/spacing/1 | medium | my-1 |
| 1:158 | Line 1 | stroke | #f1f5f9 (style slate/100) | paint style | Theme/border/border | high | separator is bg-border (h-px); Figma used slate-100 (lighter than border) |
| 1:158 | Line 1 | strokeWeight | 1 | no | LEAVE | high | h-px |
| 12:504 | type=top section | fill | #ffffff | no | Theme/popover/popover | high | slice of DropdownMenuContent (bg-popover) |
| 12:504 | type=top section | paddingTop | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:504 | type=top section | paddingRight | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:504 | type=top section | paddingBottom | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:504 | type=top section | paddingLeft | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:516 | type=middle section | fill | #ffffff | no | Theme/popover/popover | high | slice of DropdownMenuContent (bg-popover) |
| 12:516 | type=middle section | paddingTop | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:516 | type=middle section | paddingRight | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:516 | type=middle section | paddingBottom | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:516 | type=middle section | paddingLeft | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:516 | type=middle section | itemSpacing | 10 | no | Spacing/spacing/0 | medium | single child, no visible effect; menu groups have no gap |
| 12:521 | type=title section | fill | #ffffff | no | Theme/popover/popover | high | slice of DropdownMenuContent (bg-popover) |
| 12:521 | type=title section | paddingTop | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:521 | type=title section | paddingRight | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:521 | type=title section | paddingBottom | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:521 | type=title section | paddingLeft | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:521 | type=title section | itemSpacing | 10 | no | Spacing/spacing/0 | medium | single child, no visible effect; menu groups have no gap |
| 12:522 | type=bottom section | fill | #ffffff | no | Theme/popover/popover | high | slice of DropdownMenuContent (bg-popover) |
| 12:522 | type=bottom section | paddingTop | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:522 | type=bottom section | paddingRight | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:522 | type=bottom section | paddingBottom | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:522 | type=bottom section | paddingLeft | 5 | no | Spacing/spacing/1 | medium | content p-1 = 4px; 5 is off-scale |
| 12:522 | type=bottom section | itemSpacing | 10 | no | Spacing/spacing/0 | medium | single child, no visible effect; menu groups have no gap |
| 12:418 | menu item "Back" | paddingLeft | 32 | no | Spacing/spacing/8 | high | instance override = inset item (data-[inset]:pl-8); better as an inset variant/boolean on menu item |
| 12:419 | menu item "Forward" | paddingLeft | 32 | no | Spacing/spacing/8 | high | instance override = inset item (data-[inset]:pl-8); better as an inset variant/boolean on menu item |
| 12:420 | menu item "Reload" | paddingLeft | 32 | no | Spacing/spacing/8 | high | instance override = inset item (data-[inset]:pl-8); better as an inset variant/boolean on menu item |
| 12:421 | menu item "More Tools" | paddingLeft | 32 | no | Spacing/spacing/8 | high | instance override = inset item (data-[inset]:pl-8); better as an inset variant/boolean on menu item |
| 12:425 | menu item "Show Full Urls" | paddingLeft | 32 | no | Spacing/spacing/8 | high | instance override = inset item (data-[inset]:pl-8); better as an inset variant/boolean on menu item |
| 12:430 | menu item "Pedro Duarte" | paddingLeft | 32 | no | Spacing/spacing/8 | high | instance override = inset item (data-[inset]:pl-8); better as an inset variant/boolean on menu item |
| 12:431 | menu item "Colm Tuite" | paddingLeft | 32 | no | Spacing/spacing/8 | high | instance override = inset item (data-[inset]:pl-8); better as an inset variant/boolean on menu item |
| 12:432 | menu item "Pietro Schirano" | paddingLeft | 32 | no | Spacing/spacing/8 | high | instance override = inset item (data-[inset]:pl-8); better as an inset variant/boolean on menu item |
| I12:418;4:5778 | label (override) | textStyle | subtle-medium | text style | Typography/text style ui/text-sm | medium | textStyleId overridden on instance (same value as main); shadcn item weight is normal |
| I12:419;4:6556 | label (override) | textStyle | subtle-medium | text style | Typography/text style ui/text-sm | medium | textStyleId overridden on instance (same value as main); shadcn item weight is normal |
| I12:420;4:5778 | label (override) | textStyle | subtle-medium | text style | Typography/text style ui/text-sm | medium | textStyleId overridden on instance (same value as main); shadcn item weight is normal |
| I12:421;4:6340 | label (override) | textStyle | subtle-medium | text style | Typography/text style ui/text-sm | medium | textStyleId overridden on instance (same value as main); shadcn item weight is normal |
| I12:424;4:5778 | label (override) | textStyle | subtle-medium | text style | Typography/text style ui/text-sm | medium | textStyleId overridden on instance (same value as main); shadcn item weight is normal |
| I12:425;4:5778 | label (override) | textStyle | subtle-medium | text style | Typography/text style ui/text-sm | medium | textStyleId overridden on instance (same value as main); shadcn item weight is normal |
| I12:430;4:5778 | label (override) | textStyle | subtle-medium | text style | Typography/text style ui/text-sm | medium | textStyleId overridden on instance (same value as main); shadcn item weight is normal |
| I12:431;4:5778 | label (override) | textStyle | subtle-medium | text style | Typography/text style ui/text-sm | medium | textStyleId overridden on instance (same value as main); shadcn item weight is normal |
| I12:432;4:5778 | label (override) | textStyle | subtle-medium | text style | Typography/text style ui/text-sm | medium | textStyleId overridden on instance (same value as main); shadcn item weight is normal |
| I12:425;4:5778 | label (override) | fill | #334155 (style slate/700) | paint style | Theme/popover/popover-foreground | high | fills overridden on instance |
| I12:431;4:5778 | label (override) | fill | #334155 (style slate/700) | paint style | Theme/popover/popover-foreground | high | fills overridden on instance |
| I12:432;4:5778 | label (override) | fill | #334155 (style slate/700) | paint style | Theme/popover/popover-foreground | high | fills overridden on instance |
| I12:419;4:6557 | shortcut (override) | fill | #64748b (style slate/500) | paint style | Theme/muted/muted-foreground | high | fills overridden on instance |
| I12:418;4:5779 | shortcut (override) | textStyle | detail | text style | Typography/text style ui/text-xs | high | textStyleId overridden on instance |
| I12:419;4:6557 | shortcut (override) | textStyle | detail | text style | Typography/text style ui/text-xs | high | textStyleId overridden on instance |
| I12:420;4:5779 | shortcut (override) | textStyle | detail | text style | Typography/text style ui/text-xs | high | textStyleId overridden on instance |
| I12:424;4:5779 | shortcut (override) | textStyle | detail | text style | Typography/text style ui/text-xs | high | textStyleId overridden on instance |
| I12:424;4:6249;4:1210 | icon/check Vector (override) | stroke | #334155 (style slate/700) | paint style | Theme/popover/popover-foreground | medium | checkbox-item indicator CheckIcon inherits text colour (no muted class) |
| I12:424;4:6249;4:1210 | icon/check Vector | strokeWeight | 2 | no | LEAVE | high | icon geometry |
| I12:427;12:343 | section title (override) | textStyle | subtle-medium (overrides main suble - semibold) | text style | Typography/text style ui/text-sm-medium | high | DropdownMenuLabel text-sm font-medium |

57 raw values; confidence: high 25, medium 32. No node in this component is bound to a variable today.

## Divergences from shadcn (new-york-v4)

1. **Separator colour**: slate-100 line; shadcn separator is `bg-border` (neutral-200). Height is 0 with no margin; shadcn is `h-px` with `my-1` and `-mx-1` (bleeds across the content's p-1). Model it as a 1px-tall frame filled with border/border inside 4px vertical padding.
2. **Checkbox item faked**: "Show Bookmark Bar" is a default item with a left `icon/check` and pl 8; shadcn `CheckboxItem` keeps pl-8 always and draws the CheckIcon in an absolute slot at left-2, so checked and unchecked rows align. "Show Full Urls" (unchecked) is right, but there is no checked/unchecked property.
3. **Radio items faked**: Pedro/Colm/Pietro are plain inset items; shadcn's demo marks the selected one with a filled `CircleIcon size-2`. No radio indicator exists anywhere in the file.
4. **Sub-trigger faked** as a `hover` item with chevron; shadcn sub-trigger open state is `bg-accent`, and the chevron is `ml-auto size-4`.
5. **Hard-coded content**: slices have no text or boolean properties; to change a label you override deep instance text. Inset is an instance padding override rather than a property.
6. Section padding 5 is off-scale (shadcn content p-1 = 4). Gap 10 on single-child sections is dead.
7. Wrapper frames `Frame 4` (12:423, 12:429) are unnamed and add nothing (a `DropdownMenuGroup` has no styling).
8. Title section text "People " has a trailing space, and its text style is overridden from Semi Bold to subtle-medium on the instance (shadcn label is font-medium: the override is the correct value).
9. Missing: destructive item, `DropdownMenuLabel` muted variant used by Command/Select (`text-xs text-muted-foreground`), and the content shell (border, radius-md, shadow-md) as a component of its own.

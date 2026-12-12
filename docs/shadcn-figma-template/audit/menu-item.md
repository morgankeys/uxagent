# menu item (Primitives)

- Component set: `menu item` **4:6163**, page Primitives (1:22). Set frame: vertical auto layout, padding 10, gap 20, dashed #9747ff outline.
- Used by: dropdown menu (4:6588, 12 instances), context menu (12:393, 10), menubar and content (13:443, 5), command (57:1305, 9), select options (13:2034, 21), and inside `section items` (2:257).

## What it is in shadcn

The single row inside every Radix menu: `DropdownMenuItem` / `ContextMenuItem` / `MenubarItem`
(`relative flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm`, `focus:bg-accent focus:text-accent-foreground`,
`data-[disabled]:opacity-50`, `data-[inset]:pl-8`, `data-[variant=destructive]:text-destructive`), with
its `*Shortcut` (`ml-auto text-xs tracking-widest text-muted-foreground`) and, when the right chevron
is on, the `*SubTrigger` (`ml-auto size-4` ChevronRight, `data-[state=open]:bg-accent`). It is also
reused for `CommandItem` (`data-[selected=true]:bg-accent`) and `SelectItem` (`pr-8 pl-2`, check
indicator on the right). The `type=section title` variant is a `DropdownMenuLabel` with inset
(duplicates `menu section title` 4:6348).

## Variants

| Variant | id | Notes |
| --- | --- | --- |
| State=default, type=default | 4:6157 | white fill, no radius |
| State=diabled, type=default | 4:6553 | typo "diabled"; opacity 0.5 set on each child, not the item |
| State=hover, type=default | 4:6337 | slate/100 fill, radius 6 |
| State=Default, type=section title | 12:349 | capital "Default" makes a 4th State value; only Semi Bold label, pl 32 |

Variant properties: `State` = default | hover | diabled | Default (duplicate casing), `type` = default | section title.
The matrix is sparse (section title exists only for `Default`).

Component properties (set level):

| Property | Type | Default | Drives |
| --- | --- | --- | --- |
| left icon#4:7 | BOOLEAN | true | visible of left icon instance |
| right icon#4:14 | BOOLEAN | true | visible of `secondary icon` (chevron) |
| right text#4:21 | BOOLEAN | true | visible of shortcut text |
| icon#4:49 | INSTANCE_SWAP | 4:5354 (icon/mail) | left icon |
| secondary icon#4:56 | INSTANCE_SWAP | 4:4973 (icon/chevron-right) | right icon |
| label#4:63 | TEXT | "Menu Item" | label characters |
| right label#4:65 | TEXT | "⌘⇧B︎" | **not bound to any layer** (shortcut text 4:5779 binds only `visible`), so the property does nothing |

Nested instances: `icon/mail` 4:5354 (default left icon), `icon/chevron-right` 4:4973; section-items swaps in `icon/check` 4:4966. All on the Icons page.

## Anatomy

```
State=default|diabled|hover, type=default  COMPONENT 236x32  HORIZONTAL  pad 6/8/6/8  gap 8  W fixed 236 / H hug  align center
├─ "⇤"            TEXT  HIDDEN  15x20  (junk: two fills #0f172a + #000@20%, no style)       4:5775 | 4:6554 | 4:6338
├─ icon/mail      INSTANCE 16x16 fixed, clip  (left icon, swap `icon`)                       4:6249 | 4:6555 | 4:6339
│   └─ Vector x2  stroke slate/700 1.33                                                       I…;4:3047, I…;4:3048
├─ "Menu Item"    TEXT  fill / hug  subtle-medium, slate/700  (label)                         4:5778 | 4:6556 | 4:6340
├─ "⌘⇧B︎"          TEXT  hug  detail (12/20 Medium), slate/500  (shortcut)                     4:5779 | 4:6557 | 4:6341
└─ secondary icon INSTANCE 16x16 icon/chevron-right (sub-trigger chevron)                     4:6322 | 4:6558 | 4:6342
    └─ Vector     stroke slate/700 1.33                                                       I…;4:1230

State=Default, type=section title  COMPONENT 236x32  HORIZONTAL  pad 6/8/6/32  gap 8   (12:349)
└─ "Section Title" TEXT fill/hug  "suble - semibold", slate/700                               12:343
```

Disabled differences: icon, label, shortcut and chevron each carry opacity 0.5; the item itself is 1.
Hover difference: fill slate/100 and radius 6. Nothing is bound to variables today; colours use the
old slate paint styles.

## Raw values and target tokens

| Node | Layer | Property | Current | Bound today | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 4:6163 | menu item (set) | stroke | #9747ff | no | LEAVE | high | Figma component-set outline (#9747ff dashed); leave alone |
| 4:6157 | State=default, type=default | fill | #ffffff | no | Theme/popover/popover | medium | shadcn item has no background (transparent over bg-popover); bind to popover or remove the fill |
| 4:6157 | State=default, type=default | cornerRadius | 0 | no | Radius/radius-sm | medium | rounded-sm applies in every state; set it so hover/focus fill is rounded |
| 4:6157 | State=default, type=default | paddingTop | 6 | no | Spacing/spacing/1_5 | high | py-1.5 px-2 (inset variant: pl-8 = spacing/8) |
| 4:6157 | State=default, type=default | paddingRight | 8 | no | Spacing/spacing/2 | high | py-1.5 px-2 (inset variant: pl-8 = spacing/8) |
| 4:6157 | State=default, type=default | paddingBottom | 6 | no | Spacing/spacing/1_5 | high | py-1.5 px-2 (inset variant: pl-8 = spacing/8) |
| 4:6157 | State=default, type=default | paddingLeft | 8 | no | Spacing/spacing/2 | high | py-1.5 px-2 (inset variant: pl-8 = spacing/8) |
| 4:6157 | State=default, type=default | itemSpacing | 8 | no | Spacing/spacing/2 | high | gap-2 |
| 4:5775 | ⇤ (hidden) | fill | #0f172a + #000000@0.20 | no | LEAVE | high | hidden junk glyph layer; delete it |
| I4:6249;4:3047 | icon/mail Vector | stroke | #334155 (style slate/700) | paint style | Theme/muted/muted-foreground | medium | [&_svg:not([class*='text-'])]:text-muted-foreground |
| I4:6249;4:3047 | icon/mail Vector | strokeWeight | 1.333 | no | LEAVE | high | icon geometry |
| I4:6249;4:3048 | icon/mail Vector | stroke | #334155 (style slate/700) | paint style | Theme/muted/muted-foreground | medium | [&_svg:not([class*='text-'])]:text-muted-foreground |
| I4:6249;4:3048 | icon/mail Vector | strokeWeight | 1.333 | no | LEAVE | high | icon geometry |
| 4:5778 | label | fill | #334155 (style slate/700) | paint style | Theme/popover/popover-foreground | high | inherits text-popover-foreground; slate-700 has no role |
| 4:5778 | label | textStyle | subtle-medium (Inter Medium 14/20) | text style | Typography/text style ui/text-sm | medium | shadcn item is text-sm with normal weight (no font-medium); Figma uses medium |
| 4:5779 | shortcut | fill | #64748b (style slate/500) | paint style | Theme/muted/muted-foreground | high | DropdownMenuShortcut text-muted-foreground |
| 4:5779 | shortcut | textStyle | detail (Inter Medium 12/20) | text style | Typography/text style ui/text-xs | high | text-xs tracking-widest (0.1em letter spacing, unbound); shadcn weight normal |
| I4:6322;4:1230 | chevron-right Vector | stroke | #334155 (style slate/700) | paint style | Theme/muted/muted-foreground | medium | sub-trigger chevron; dropdown/context apply text-muted-foreground to svgs, menubar inherits foreground |
| I4:6322;4:1230 | chevron-right Vector | strokeWeight | 1.333 | no | LEAVE | high | icon geometry |
| 4:6553 | State=diabled, type=default | fill | #ffffff | no | Theme/popover/popover | medium | shadcn item has no background (transparent over bg-popover); bind to popover or remove the fill |
| 4:6553 | State=diabled, type=default | cornerRadius | 0 | no | Radius/radius-sm | medium | rounded-sm applies in every state; set it so hover/focus fill is rounded |
| 4:6553 | State=diabled, type=default | paddingTop | 6 | no | Spacing/spacing/1_5 | high | py-1.5 px-2 (inset variant: pl-8 = spacing/8) |
| 4:6553 | State=diabled, type=default | paddingRight | 8 | no | Spacing/spacing/2 | high | py-1.5 px-2 (inset variant: pl-8 = spacing/8) |
| 4:6553 | State=diabled, type=default | paddingBottom | 6 | no | Spacing/spacing/1_5 | high | py-1.5 px-2 (inset variant: pl-8 = spacing/8) |
| 4:6553 | State=diabled, type=default | paddingLeft | 8 | no | Spacing/spacing/2 | high | py-1.5 px-2 (inset variant: pl-8 = spacing/8) |
| 4:6553 | State=diabled, type=default | itemSpacing | 8 | no | Spacing/spacing/2 | high | gap-2 |
| 4:6554 | ⇤ (hidden) | fill | #0f172a + #000000@0.20 | no | LEAVE | high | hidden junk glyph layer; delete it |
| I4:6555;4:3047 | icon/mail Vector | stroke | #334155 (style slate/700) | paint style | Theme/muted/muted-foreground | medium | [&_svg:not([class*='text-'])]:text-muted-foreground |
| I4:6555;4:3047 | icon/mail Vector | strokeWeight | 1.333 | no | LEAVE | high | icon geometry |
| I4:6555;4:3048 | icon/mail Vector | stroke | #334155 (style slate/700) | paint style | Theme/muted/muted-foreground | medium | [&_svg:not([class*='text-'])]:text-muted-foreground |
| I4:6555;4:3048 | icon/mail Vector | strokeWeight | 1.333 | no | LEAVE | high | icon geometry |
| 4:6556 | label | fill | #334155 (style slate/700) | paint style | Theme/popover/popover-foreground | high | inherits text-popover-foreground; slate-700 has no role |
| 4:6556 | label | textStyle | subtle-medium (Inter Medium 14/20) | text style | Typography/text style ui/text-sm | medium | shadcn item is text-sm with normal weight (no font-medium); Figma uses medium |
| 4:6557 | shortcut | fill | #64748b (style slate/500) | paint style | Theme/muted/muted-foreground | high | DropdownMenuShortcut text-muted-foreground |
| 4:6557 | shortcut | textStyle | detail (Inter Medium 12/20) | text style | Typography/text style ui/text-xs | high | text-xs tracking-widest (0.1em letter spacing, unbound); shadcn weight normal |
| I4:6558;4:1230 | chevron-right Vector | stroke | #334155 (style slate/700) | paint style | Theme/muted/muted-foreground | medium | sub-trigger chevron; dropdown/context apply text-muted-foreground to svgs, menubar inherits foreground |
| I4:6558;4:1230 | chevron-right Vector | strokeWeight | 1.333 | no | LEAVE | high | icon geometry |
| 4:6555 | icon/mail | opacity | 0.5 | no | LEAVE | high | disabled is per-child 50%; shadcn sets opacity-50 on the item. Move to the variant component (opacity 0.5) and reset children to 1 |
| 4:6556 | label | opacity | 0.5 | no | LEAVE | high | disabled is per-child 50%; shadcn sets opacity-50 on the item. Move to the variant component (opacity 0.5) and reset children to 1 |
| 4:6557 | shortcut | opacity | 0.5 | no | LEAVE | high | disabled is per-child 50%; shadcn sets opacity-50 on the item. Move to the variant component (opacity 0.5) and reset children to 1 |
| 4:6558 | secondary icon | opacity | 0.5 | no | LEAVE | high | disabled is per-child 50%; shadcn sets opacity-50 on the item. Move to the variant component (opacity 0.5) and reset children to 1 |
| 4:6337 | State=hover, type=default | fill | #f1f5f9 (style slate/100) | paint style | Theme/accent/accent | high | focus:bg-accent |
| 4:6337 | State=hover, type=default | cornerRadius | 6 | no | Radius/radius-sm | high | rounded-sm = 6px |
| 4:6337 | State=hover, type=default | paddingTop | 6 | no | Spacing/spacing/1_5 | high | py-1.5 px-2 (inset variant: pl-8 = spacing/8) |
| 4:6337 | State=hover, type=default | paddingRight | 8 | no | Spacing/spacing/2 | high | py-1.5 px-2 (inset variant: pl-8 = spacing/8) |
| 4:6337 | State=hover, type=default | paddingBottom | 6 | no | Spacing/spacing/1_5 | high | py-1.5 px-2 (inset variant: pl-8 = spacing/8) |
| 4:6337 | State=hover, type=default | paddingLeft | 8 | no | Spacing/spacing/2 | high | py-1.5 px-2 (inset variant: pl-8 = spacing/8) |
| 4:6337 | State=hover, type=default | itemSpacing | 8 | no | Spacing/spacing/2 | high | gap-2 |
| 4:6338 | ⇤ (hidden) | fill | #0f172a + #000000@0.20 | no | LEAVE | high | hidden junk glyph layer; delete it |
| I4:6339;4:3047 | icon/mail Vector | stroke | #334155 (style slate/700) | paint style | Theme/muted/muted-foreground | medium | [&_svg:not([class*='text-'])]:text-muted-foreground |
| I4:6339;4:3047 | icon/mail Vector | strokeWeight | 1.333 | no | LEAVE | high | icon geometry |
| I4:6339;4:3048 | icon/mail Vector | stroke | #334155 (style slate/700) | paint style | Theme/muted/muted-foreground | medium | [&_svg:not([class*='text-'])]:text-muted-foreground |
| I4:6339;4:3048 | icon/mail Vector | strokeWeight | 1.333 | no | LEAVE | high | icon geometry |
| 4:6340 | label | fill | #334155 (style slate/700) | paint style | Theme/accent/accent-foreground | high | focus:text-accent-foreground |
| 4:6340 | label | textStyle | subtle-medium (Inter Medium 14/20) | text style | Typography/text style ui/text-sm | medium | shadcn item is text-sm with normal weight (no font-medium); Figma uses medium |
| 4:6341 | shortcut | fill | #64748b (style slate/500) | paint style | Theme/muted/muted-foreground | high | DropdownMenuShortcut text-muted-foreground |
| 4:6341 | shortcut | textStyle | detail (Inter Medium 12/20) | text style | Typography/text style ui/text-xs | high | text-xs tracking-widest (0.1em letter spacing, unbound); shadcn weight normal |
| I4:6342;4:1230 | chevron-right Vector | stroke | #334155 (style slate/700) | paint style | Theme/muted/muted-foreground | medium | sub-trigger chevron; dropdown/context apply text-muted-foreground to svgs, menubar inherits foreground |
| I4:6342;4:1230 | chevron-right Vector | strokeWeight | 1.333 | no | LEAVE | high | icon geometry |
| 12:349 | State=Default, type=section title | fill | #ffffff | no | Theme/popover/popover | medium | duplicate of DropdownMenuLabel (menu section title 4:6348); shadcn item has no background (transparent over bg-popover); bind to popover or remove the fill |
| 12:349 | State=Default, type=section title | paddingTop | 6 | no | Spacing/spacing/1_5 | high | DropdownMenuLabel px-2 py-1.5 with data-[inset]:pl-8 |
| 12:349 | State=Default, type=section title | paddingRight | 8 | no | Spacing/spacing/2 | high | DropdownMenuLabel px-2 py-1.5 with data-[inset]:pl-8 |
| 12:349 | State=Default, type=section title | paddingBottom | 6 | no | Spacing/spacing/1_5 | high | DropdownMenuLabel px-2 py-1.5 with data-[inset]:pl-8 |
| 12:349 | State=Default, type=section title | paddingLeft | 32 | no | Spacing/spacing/8 | high | DropdownMenuLabel px-2 py-1.5 with data-[inset]:pl-8 |
| 12:349 | State=Default, type=section title | itemSpacing | 8 | no | Spacing/spacing/2 | medium | single child; harmless |
| 12:343 | Section Title | fill | #334155 (style slate/700) | paint style | Theme/popover/popover-foreground | high | label has no colour class; inherits popover-foreground |
| 12:343 | Section Title | textStyle | suble - semibold (Inter Semi Bold 14/20) | text style | Typography/text style ui/text-sm-medium | high | label is text-sm font-medium, not semibold |

67 raw values; confidence: high 49, medium 18. No node in this component is bound to a variable today.

## Divergences from shadcn (new-york-v4)

1. **Missing parts/variants**: `CheckboxItem` (pl-8, CheckIcon size-4 in an absolute `size-3.5` slot at left-2), `RadioItem` (CircleIcon size-2 filled), `SubTrigger` as its own state (`data-[state=open]:bg-accent`, no shortcut), `destructive` variant (`text-destructive`, focus `bg-destructive/10`, dark `/20`, icon `text-destructive`), `inset` boolean (pl-8; today done by overriding padding on instances), `Separator`, `Shortcut` as a real text property. Command's `data-[selected=true]` and Select's right-side check indicator (`pr-8`, `absolute right-2`) are not modelled.
2. **Focus vs hover**: shadcn has no hover style; the highlighted state is `focus`/`data-highlighted`. Rename `hover` to `focus` (or `highlighted`).
3. **Disabled** is done as 50% on each child; shadcn puts `opacity-50` on the item. Typo `diabled`; duplicate `Default`/`default` State values.
4. **Label weight**: shadcn item text is `text-sm` normal weight; Figma uses Medium (subtle-medium). Shortcut is `text-xs tracking-widest` normal weight; Figma uses detail (12/20 Medium, no tracking).
5. **Colours**: label slate-700 (no shadcn role) → popover-foreground; icons slate-700 → muted-foreground (dropdown/context `[&_svg:not([class*='text-'])]:text-muted-foreground`).
6. **Radius**: only hover has radius 6; shadcn `rounded-sm` applies always. Default fill is white; shadcn item is transparent on `bg-popover`.
7. **`right label` TEXT property is unbound** (shortcut characters are overridden per instance instead).
8. **Junk**: hidden "⇤" text layer in each default-type variant, with a stacked #000@20% fill.
9. `type=section title` duplicates `menu section title` (4:6348) and uses Semi Bold; shadcn label is `font-medium`.
10. Width fixed at 236; shadcn content is `min-w-[8rem]` (menubar `min-w-[12rem]`) and items stretch: use FILL in the content.

## API after UXA-18 cleanup

`menu item` 4:6163: `State` → `state` (default, hover, disabled); `type` = default, label (was `section title`: it is DropdownMenuLabel, not an item). shadcn's `variant` (default/destructive) and `inset` do not exist in the set yet.

## After the menu label change (UXA-18)

The `type=label` variant was removed; labels are the `menu label` set (3136:782). Variant property: `state` = default, hover, disabled.

## UXA-21 group 3 (2026-12-12): variants and new menu parts

`menu item` 4:6163 gains `variant` (default, destructive) and `inset` (false, true):
7 variants. Destructive: label and icon `destructive/destructive`, hover fill
`destructive/destructive` at 10% paint opacity (shadcn `focus:bg-destructive/10`);
inset adds `pl-8`.

New sets in section `02 · Menus & navigation` (shared by Dropdown Menu, Context Menu and
Menubar):

| Part | Node | API |
| --- | --- | --- |
| menu checkbox item | 3171:975 | `checked` false/true × `state` default, hover, disabled; TEXT `label`, BOOLEAN `shortcut` + TEXT `shortcut text` |
| menu radio item | 3171:1000 | same API; indicator is a filled `size-2` circle |
| menu sub trigger | 3171:1029 | `inset` × `state` closed, hover, open (open = `accent` fill, like shadcn's `data-[state=open]:bg-accent`); chevron right |
| menu content | 3171:1082 | `type` content (224, `shadow/md`) / sub-content (160, `shadow/lg`); slot `items` |

Labels use the existing `menu label` set (3136:782) and separators the `section items`
divider. Not done: the menubar trigger already had an open state; the Dropdown, Context
and Menubar showcases were not rebuilt with the new parts.

## UXA-21 group 4 (2026-12-12)

- Two variants added so `inset` has every state: `variant=default, inset=true,
  state=hover` (3182:2096) and `state=disabled` (3182:2104, children at 50% like the
  other disabled items). The set has 9 variants.
- **Fix:** the destructive and inset variants built in group 3 had lost the property
  bindings (label, shortcut visibility, icons), so their instances showed "Menu Item".
  They now use the same bindings as the default variant.
- `right label` is now bound to the shortcut text in every variant (it was unbound, see
  divergence 7 above).
- `menu sub trigger` 3171:1029 gains `inset=true, state=hover` (3182:2346) and
  `state=open` (3182:2351), with the label and icon bindings.

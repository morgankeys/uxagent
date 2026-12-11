# menu section title (Primitives)

- Component set: `menu section title` **4:6348**, page Primitives (1:22). Set frame: no auto layout, radius 5, dashed #9747ff outline. Not instanced on the Components page (the composed menus use `menu item` type=section title 12:349 instead, through `section items` 12:521).

## What it is in shadcn

`DropdownMenuLabel` / `ContextMenuLabel` / `MenubarLabel` (`px-2 py-1.5 text-sm font-medium
data-[inset]:pl-8`, colour inherited = popover-foreground). Related but different:
`SelectLabel` (`px-2 py-1.5 text-xs text-muted-foreground`) and Command group heading
(`px-2 py-1.5 text-xs font-medium text-muted-foreground`).

## Variants

| Variant | id | Notes |
| --- | --- | --- |
| type=with padding left | 4:6346 | inset (row pl 32); its row's `visible` is bound to `padding left` |
| type=default | 4:6347 | row pl 8 |

Variant property `type` = with padding left | default. Component property `padding left#4:67`
BOOLEAN default true, bound to the **visible** of the whole `list` row (4:5972) in the inset
variant: turning it off hides the label entirely instead of removing the inset. Broken.

## Anatomy

```
type=with padding left | default   COMPONENT  VERTICAL pad 5/0/5/0 gap 10, hug 246x42, fill #fff   4:6346 | 4:6347
└─ list   FRAME HORIZONTAL pad 6/8/6/32 (inset) or 6/8/6/8, gap 30, W fixed 246, radius 5, fill #fff  4:5972 | 4:5977
   ├─ "⇤"   TEXT HIDDEN (junk, fills #0f172a + #000@20%)          4:5973 | 4:5978
   ├─ "People" TEXT fill/hug, "suble - semibold" 14/20, slate/900   4:5974 | 4:5979
   └─ "↩︎"   TEXT HIDDEN (junk, raw #b9c1ca)                       4:5975 | 4:5980
```

No nested instances. No TEXT property for the label.

## Raw values and target tokens

| Node | Layer | Property | Current | Bound today | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 4:6348 | menu section title (set) | stroke | #9747ff | no | LEAVE | high | Figma component-set outline (#9747ff dashed); leave alone |
| 4:6346 | type=with padding left | fill | #ffffff | no | Theme/popover/popover | medium | label sits on popover; fill could be removed |
| 4:6346 | type=with padding left | paddingTop | 5 | no | Spacing/spacing/1 | low | wrapper padding not in shadcn (label is a single px-2 py-1.5 row); 4px matches content p-1 if kept, else 0 |
| 4:6346 | type=with padding left | paddingBottom | 5 | no | Spacing/spacing/1 | low | see paddingTop |
| 4:5972 | list | fill | #ffffff | no | Theme/popover/popover | medium | duplicate fill; remove |
| 4:5972 | list | cornerRadius | 5 | no | LEAVE | medium | DropdownMenuLabel has no radius; set 0 |
| 4:5972 | list | paddingTop | 6 | no | Spacing/spacing/1_5 | high | px-2 py-1.5 + data-[inset]:pl-8 |
| 4:5972 | list | paddingRight | 8 | no | Spacing/spacing/2 | high | px-2 py-1.5 + data-[inset]:pl-8 |
| 4:5972 | list | paddingBottom | 6 | no | Spacing/spacing/1_5 | high | px-2 py-1.5 + data-[inset]:pl-8 |
| 4:5972 | list | paddingLeft | 32 | no | Spacing/spacing/8 | high | px-2 py-1.5 + data-[inset]:pl-8 |
| 4:5972 | list | itemSpacing | 30 | no | Spacing/spacing/2 | low | only hidden siblings; gap irrelevant. gap-2 if an icon is added |
| 4:5974 | People | fill | #0f172a (style slate/900) | paint style | Theme/popover/popover-foreground | high | inherits popover-foreground (Command/Select headings use muted-foreground) |
| 4:5974 | People | textStyle | suble - semibold (Inter Semi Bold 14/20) | text style | Typography/text style ui/text-sm-medium | high | text-sm font-medium (Command/Select heading would be ui/text-xs-medium / ui/text-xs) |
| 4:5973 | hidden glyph | fill | #0f172a+#000@0.2 / #b9c1ca | no | LEAVE | high | hidden junk layer (⇤ / ↩︎); delete |
| 4:5975 | hidden glyph | fill | #0f172a+#000@0.2 / #b9c1ca | no | LEAVE | high | hidden junk layer (⇤ / ↩︎); delete |
| 4:6347 | type=default | fill | #ffffff | no | Theme/popover/popover | medium | label sits on popover; fill could be removed |
| 4:6347 | type=default | paddingTop | 5 | no | Spacing/spacing/1 | low | wrapper padding not in shadcn (label is a single px-2 py-1.5 row); 4px matches content p-1 if kept, else 0 |
| 4:6347 | type=default | paddingBottom | 5 | no | Spacing/spacing/1 | low | see paddingTop |
| 4:5977 | list | fill | #ffffff | no | Theme/popover/popover | medium | duplicate fill; remove |
| 4:5977 | list | cornerRadius | 5 | no | LEAVE | medium | DropdownMenuLabel has no radius; set 0 |
| 4:5977 | list | paddingTop | 6 | no | Spacing/spacing/1_5 | high | px-2 py-1.5 |
| 4:5977 | list | paddingRight | 8 | no | Spacing/spacing/2 | high | px-2 py-1.5 |
| 4:5977 | list | paddingBottom | 6 | no | Spacing/spacing/1_5 | high | px-2 py-1.5 |
| 4:5977 | list | paddingLeft | 8 | no | Spacing/spacing/2 | high | px-2 py-1.5 |
| 4:5977 | list | itemSpacing | 30 | no | Spacing/spacing/2 | low | only hidden siblings; gap irrelevant. gap-2 if an icon is added |
| 4:5979 | People | fill | #0f172a (style slate/900) | paint style | Theme/popover/popover-foreground | high | inherits popover-foreground (Command/Select headings use muted-foreground) |
| 4:5979 | People | textStyle | suble - semibold (Inter Semi Bold 14/20) | text style | Typography/text style ui/text-sm-medium | high | text-sm font-medium (Command/Select heading would be ui/text-xs-medium / ui/text-xs) |
| 4:5978 | hidden glyph | fill | #0f172a+#000@0.2 / #b9c1ca | no | LEAVE | high | hidden junk layer (⇤ / ↩︎); delete |
| 4:5980 | hidden glyph | fill | #0f172a+#000@0.2 / #b9c1ca | no | LEAVE | high | hidden junk layer (⇤ / ↩︎); delete |

29 raw values; confidence: high 17, low 6, medium 6. No node in this component is bound to a variable today.

## Divergences from shadcn (new-york-v4)

1. Weight: Semi Bold (style "suble - semibold", typo); shadcn label is `font-medium` → ui/text-sm-medium.
2. Structure: an extra wrapper with 5px vertical padding around a 32px row (total 42). shadcn label is one `px-2 py-1.5` row (32px). Row has radius 5 and a white fill; labels have neither.
3. `padding left` boolean is wired to visibility, not padding. Replace with an `inset` boolean (or variant) that switches pl-8 / pl-2.
4. No TEXT property for the label; two hidden junk glyph layers per variant; `gap 30` is meaningless.
5. Duplicated by `menu item` type=section title (12:349), which is what the menus actually use. Keep one (this set, fixed) and delete the other.
6. Missing a muted xs style for Select/Command headings (`text-xs (font-medium) text-muted-foreground`).

## API after UXA-18 cleanup

`menu section title` 4:6348: `type` → `inset` = false (was default), true (was with padding left), as DropdownMenuLabel's `inset` prop. The broken `padding left` BOOLEAN (wired to visibility) was deleted. Still duplicated by `menu item` type=label.

## After the menu label change (UXA-18)

This set (4:6348) was deleted: it had no instances. The label is now the `menu label` set (3136:782), `inset` = false/true, TEXT property `label`.

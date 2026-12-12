# breadcrumb

Built for UXA-21 (2026-12-12). All values bound.

- Page: Primitives (1:22), section `06 · Forms & navigation` (3148:400).
  - Component set `breadcrumb item` **3153:422**.
  - Component `breadcrumb separator` **3153:423**.
  - Component `breadcrumb` **3153:426** (the list, built from the two above).
- shadcn source: `breadcrumb.tsx` (new-york-v4). Parts: Breadcrumb, BreadcrumbList,
  BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator,
  BreadcrumbEllipsis.
- Showcase: `Breadcrumb` frame **3153:1027** on Components.

## Variants and properties

`breadcrumb item` 3153:422 (`type` is a Figma-only part selector, as decided in UXA-18):

| Variant | id | Part |
| --- | --- | --- |
| type=link, state=default | 3153:411 | BreadcrumbLink |
| type=link, state=hover | 3153:413 | BreadcrumbLink `hover:text-foreground` |
| type=page, state=default | 3153:415 | BreadcrumbPage (current) |
| type=ellipsis, state=default | 3153:417 | BreadcrumbEllipsis |

Properties: `label#3153:0` TEXT (default "Home"), `type`, `state`.

`breadcrumb separator` 3153:423: `icon#3153:5` INSTANCE_SWAP (default icon/chevron-right
4:4973).

`breadcrumb` 3153:426: `ellipsis#3153:6` BOOLEAN (default true) shows the ellipsis item and
its separator. Children: link "Home" 3153:427, separator 3153:429, ellipsis 3153:432,
separator 3153:437, link "Components" 3153:440, separator 3153:442, page "Breadcrumb"
3153:445.

## Anatomy

```
breadcrumb  COMPONENT 3153:426  horizontal, hug, align center, gap spacing/2_5 (sm:gap-2.5)
└ item / separator instances

item type=link|page  horizontal hug, gap spacing/1_5 (BreadcrumbItem gap-1.5)
└ label TEXT  ui/text-sm; link muted/muted-foreground, hover + page base/foreground
item type=ellipsis  36×36 (spacing/9), centred
└ icon  icon/more-horizontal 16 (spacing/4), muted/muted-foreground
separator  hug
└ icon  icon/chevron-right 14 (spacing/3_5), muted/muted-foreground
```

## Divergence vs shadcn

- List gap is the `sm:` value (2.5); below `sm` it is 1.5.
- The custom-separator demo uses Lucide `SlashIcon` (a "/"). The kit's `icon/slash` is
  the old Lucide circle-slash, so the showcase keeps chevrons; the separator's icon swap
  is there for when the Icons set is refreshed.
- Dropdown breadcrumbs (ellipsis or item opening a DropdownMenu) are not shown.
- `break-words` / `flex-wrap` are not modelled (hugging row).

## Showcase

Two `breadcrumb` instances in `examples` (gap spacing/6): the full path with the ellipsis
(3153:1042) and the short path with `ellipsis` off (3153:1063).

## Exceptions

None raw. Light and Dark checked.

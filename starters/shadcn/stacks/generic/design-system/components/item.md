# Item

Written from shadcn/ui's `item` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `ItemGroup` | `item-group` | `div` |
| `ItemSeparator` | `item-separator` | `Separator` |
| `Item` | `item` | `div` |
| `ItemMedia` | `item-media` | `div` |
| `ItemContent` | `item-content` | `div` |
| `ItemTitle` | `item-title` | `div` |
| `ItemDescription` | `item-description` | `p` |
| `ItemActions` | `item-actions` | `div` |
| `ItemHeader` | `item-header` | `div` |
| `ItemFooter` | `item-footer` | `div` |

## Variants

`variant` (from `itemVariants`, default `default`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `bg-transparent` |  |
| `outline` | `border-border` | colour `border` |
| `muted` | `bg-muted/50` | colour `muted` |

`size` (from `itemVariants`, default `default`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `gap-4 p-4` |  |
| `sm` | `gap-2.5 px-4 py-3` |  |

`variant` (from `itemMediaVariants`, default `default`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `bg-transparent` |  |
| `icon` | `size-8 rounded-sm border bg-muted [&_svg:not([class*='size-'])]:size-4` | radius `sm`, colour `muted` |
| `image` | `size-10 overflow-hidden rounded-sm [&_img]:size-full [&_img]:object-cover` | radius `sm` |

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `item-separator` | focus-visible | `focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50` |
| `item` | focus-visible | `focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `item-group` | none |
| `item-separator` | radius `md`, type size `sm`, colour `ring`, colour `accent` |
| `item` | radius `md`, type size `sm`, colour `ring`, colour `accent`, colour `border`, colour `muted` |
| `item-media` | radius `sm`, colour `muted` |
| `item-content` | none |
| `item-title` | type size `sm`, font weight `medium` |
| `item-description` | type size `sm`, font weight `normal`, colour `muted-foreground` |
| `item-actions` | none |
| `item-header` | none |
| `item-footer` | none |

## Figma

`Item` in the starter's Figma file, where it has one.

# Breadcrumb

Written from shadcn/ui's `breadcrumb` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Breadcrumb` | `breadcrumb` | `nav` |
| `BreadcrumbList` | `breadcrumb-list` | `ol` |
| `BreadcrumbItem` | `breadcrumb-item` | `li` |
| `BreadcrumbLink` | `breadcrumb-link` | `a` |
| `BreadcrumbPage` | `breadcrumb-page` | `span` |
| `BreadcrumbSeparator` | `breadcrumb-separator` | `li` |
| `BreadcrumbEllipsis` | `breadcrumb-ellipsis` | `span` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `breadcrumb-link` | hover | `hover:text-foreground` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `breadcrumb` | none |
| `breadcrumb-list` | type size `sm`, colour `muted-foreground` |
| `breadcrumb-item` | none |
| `breadcrumb-link` | colour `foreground` |
| `breadcrumb-page` | font weight `normal`, colour `foreground` |
| `breadcrumb-separator` | none |
| `breadcrumb-ellipsis` | none |

## Figma

`Breadcrumb` in the starter's Figma file, where it has one.

# Empty

Written from shadcn/ui's `empty` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Empty` | `empty` | `div` |
| `EmptyHeader` | `empty-header` | `div` |
| `EmptyMedia` | `empty-icon` | `div` |
| `EmptyTitle` | `empty-title` | `div` |
| `EmptyDescription` | `empty-description` | `p` |
| `EmptyContent` | `empty-content` | `div` |

## Variants

`variant` (from `emptyMediaVariants`, default `default`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `bg-transparent` |  |
| `icon` | `flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground [&_svg:not([class*='size-'])]:size-6` | radius `lg`, colour `muted`, colour `foreground` |

## States

What each state changes, by part, from the classes the part always has.

No state of its own.

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `empty` | radius `lg` |
| `empty-header` | none |
| `empty-icon` | radius `lg`, colour `muted`, colour `foreground` |
| `empty-title` | type size `lg`, font weight `medium` |
| `empty-description` | colour `muted-foreground`, colour `primary` |
| `empty-content` | type size `sm` |

## Figma

`Empty` in the starter's Figma file, where it has one.

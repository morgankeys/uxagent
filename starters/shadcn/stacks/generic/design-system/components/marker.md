# Marker

Written from shadcn/ui's `marker` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Marker` | `marker` | `div` |
| `MarkerIcon` | `marker-icon` | `span` |
| `MarkerContent` | `marker-content` | `span` |

## Variants

`variant` (from `markerVariants`, default `none`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | none |  |
| `separator` | `before:mr-1 before:h-px before:min-w-0 before:flex-1 before:bg-border after:ml-1 after:h-px after:min-w-0 after:flex-1 after:bg-border` | colour `border` |
| `border` | `border-b border-border pb-2` | colour `border` |

## States

What each state changes, by part, from the classes the part always has.

No state of its own.

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `marker` | type size `sm`, colour `muted-foreground`, colour `foreground`, colour `border` |
| `marker-icon` | none |
| `marker-content` | colour `foreground` |

## Figma

`Marker` in the starter's Figma file, where it has one.

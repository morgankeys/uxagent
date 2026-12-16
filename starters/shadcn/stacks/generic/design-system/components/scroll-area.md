# Scroll Area

Written from shadcn/ui's `scroll-area` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `ScrollArea` | `scroll-area` | `ScrollAreaPrimitive.Root` |
| `ScrollBar` | `scroll-area-scrollbar` | `ScrollAreaPrimitive.ScrollAreaScrollbar` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `scroll-area` | focus-visible | `focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `scroll-area` | colour `ring` |
| `scroll-area-scrollbar` | radius `full`, colour `border` |

## Figma

`Scroll Area` in the starter's Figma file, where it has one.

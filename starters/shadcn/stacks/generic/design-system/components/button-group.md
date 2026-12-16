# Button Group

Written from shadcn/ui's `button-group` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `ButtonGroup` | `button-group` | `div` |
| `ButtonGroupSeparator` | `button-group-separator` | `Separator` |

## Variants

`orientation` (from `buttonGroupVariants`, default `horizontal`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `horizontal` | `[&>*:not(:first-child)]:rounded-l-none [&>*:not(:first-child)]:border-l-0 [&>*:not(:last-child)]:rounded-r-none` | radius `none` |
| `vertical` | `flex-col [&>*:not(:first-child)]:rounded-t-none [&>*:not(:first-child)]:border-t-0 [&>*:not(:last-child)]:rounded-b-none` | radius `none` |

## States

What each state changes, by part, from the classes the part always has.

No state of its own.

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `button-group` | radius `md`, radius `none` |
| `button-group-separator` | colour `input` |

## Figma

`Button Group` in the starter's Figma file, where it has one.

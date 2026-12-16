# Hover Card

Written from shadcn/ui's `hover-card` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `HoverCard` | `hover-card` | `HoverCardPrimitive.Root` |
| `HoverCardTrigger` | `hover-card-trigger` | `HoverCardPrimitive.Trigger` |
| `HoverCardContent` | `hover-card-portal` | `HoverCardPrimitive.Content` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `hover-card-portal` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95` |
| `hover-card-portal` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `hover-card` | none |
| `hover-card-trigger` | none |
| `hover-card-portal` | radius `md`, colour `popover`, colour `popover-foreground`, shadow `md` |

## Figma

`Hover Card` in the starter's Figma file, where it has one.

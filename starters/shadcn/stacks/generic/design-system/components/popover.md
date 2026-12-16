# Popover

Written from shadcn/ui's `popover` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Popover` | `popover` | `PopoverPrimitive.Root` |
| `PopoverTrigger` | `popover-trigger` | `PopoverPrimitive.Trigger` |
| `PopoverContent` | `popover-content` | `PopoverPrimitive.Content` |
| `PopoverAnchor` | `popover-anchor` | `PopoverPrimitive.Anchor` |
| `PopoverHeader` | `popover-header` | `div` |
| `PopoverTitle` | `popover-title` | `h2` |
| `PopoverDescription` | `popover-description` | `p` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `popover-content` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95` |
| `popover-content` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `popover` | none |
| `popover-trigger` | none |
| `popover-content` | radius `md`, colour `popover`, colour `popover-foreground`, shadow `md` |
| `popover-anchor` | none |
| `popover-header` | type size `sm` |
| `popover-title` | font weight `medium` |
| `popover-description` | colour `muted-foreground` |

## Figma

`Popover` in the starter's Figma file, where it has one.

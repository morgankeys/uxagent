# Tooltip

Written from shadcn/ui's `tooltip` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `TooltipProvider` | `tooltip-provider` | `TooltipPrimitive.Provider` |
| `Tooltip` | `tooltip` | `TooltipPrimitive.Root` |
| `TooltipTrigger` | `tooltip-trigger` | `TooltipPrimitive.Trigger` |
| `TooltipContent` | `tooltip-content` | `TooltipPrimitive.Content` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `tooltip-content` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `tooltip-provider` | none |
| `tooltip` | none |
| `tooltip-trigger` | none |
| `tooltip-content` | radius `md`, colour `foreground`, type size `xs`, colour `background` |

## Figma

`Tooltip` in the starter's Figma file, where it has one.

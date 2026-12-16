# Command

Written from shadcn/ui's `command` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Command` | `command` | `CommandPrimitive` |
| `CommandInput` | `command-input-wrapper` | `CommandPrimitive.Input` |
| `CommandList` | `command-list` | `CommandPrimitive.List` |
| `CommandEmpty` | `command-empty` | `CommandPrimitive.Empty` |
| `CommandGroup` | `command-group` | `CommandPrimitive.Group` |
| `CommandSeparator` | `command-separator` | `CommandPrimitive.Separator` |
| `CommandItem` | `command-item` | `CommandPrimitive.Item` |
| `CommandShortcut` | `command-shortcut` | `span` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `command-input-wrapper` | disabled | `disabled:cursor-not-allowed disabled:opacity-50` |
| `command-item` | selected | `data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `command` | radius `md`, colour `popover`, colour `popover-foreground` |
| `command-input-wrapper` | radius `md`, type size `sm`, colour `muted-foreground` |
| `command-list` | none |
| `command-empty` | type size `sm` |
| `command-group` | colour `foreground`, type size `xs`, font weight `medium`, colour `muted-foreground` |
| `command-separator` | colour `border` |
| `command-item` | radius `sm`, type size `sm`, colour `accent`, colour `accent-foreground`, colour `muted-foreground` |
| `command-shortcut` | type size `xs`, colour `muted-foreground` |

## Figma

`Command` in the starter's Figma file, where it has one.

# Select

Written from shadcn/ui's `select` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Select` | `select` | `SelectPrimitive.Root` |
| `SelectGroup` | `select-group` | `SelectPrimitive.Group` |
| `SelectValue` | `select-value` | `SelectPrimitive.Value` |
| `SelectTrigger` | `select-trigger` | `SelectPrimitive.Trigger` |
| `SelectContent` | `select-content` | `SelectPrimitive.Content` |
| `SelectLabel` | `select-label` | `SelectPrimitive.Label` |
| `SelectItem` | `select-item` | `SelectPrimitive.Item` |
| `SelectSeparator` | `select-separator` | `SelectPrimitive.Separator` |
| `SelectScrollUpButton` | `select-scroll-up-button` | `SelectPrimitive.ScrollUpButton` |
| `SelectScrollDownButton` | `select-scroll-down-button` | `SelectPrimitive.ScrollDownButton` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `select-trigger` | focus-visible | `focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50` |
| `select-trigger` | disabled | `disabled:cursor-not-allowed disabled:opacity-50` |
| `select-trigger` | invalid | `aria-invalid:border-destructive aria-invalid:ring-destructive/20` |
| `select-trigger` | dark | `dark:bg-input/30 dark:hover:bg-input/50 dark:aria-invalid:ring-destructive/40` |
| `select-content` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95` |
| `select-content` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95` |
| `select-item` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `select-item` | disabled | `data-[disabled]:pointer-events-none data-[disabled]:opacity-50` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `select` | none |
| `select-group` | none |
| `select-value` | none |
| `select-trigger` | radius `md`, colour `input`, type size `sm`, shadow `xs`, colour `ring`, colour `destructive`, colour `muted-foreground` |
| `select-content` | radius `md`, colour `popover`, colour `popover-foreground`, shadow `md` |
| `select-label` | type size `xs`, colour `muted-foreground` |
| `select-item` | radius `sm`, type size `sm`, colour `accent`, colour `accent-foreground`, colour `muted-foreground` |
| `select-separator` | colour `border` |
| `select-scroll-up-button` | none |
| `select-scroll-down-button` | none |

## Figma

`Select` in the starter's Figma file, where it has one.

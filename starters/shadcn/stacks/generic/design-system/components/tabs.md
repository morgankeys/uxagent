# Tabs

Written from shadcn/ui's `tabs` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Tabs` | `tabs` | `TabsPrimitive.Root` |
| `TabsList` | `tabs-list` | `TabsPrimitive.List` |
| `TabsTrigger` | `tabs-trigger` | `TabsPrimitive.Trigger` |
| `TabsContent` | `tabs-content` | `TabsPrimitive.Content` |

## Variants

`variant` (from `tabsListVariants`, default `default`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `bg-muted` | colour `muted` |
| `line` | `gap-1 bg-transparent` |  |

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `tabs-trigger` | hover | `hover:text-foreground` |
| `tabs-trigger` | focus-visible | `focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1 focus-visible:outline-ring` |
| `tabs-trigger` | disabled | `disabled:pointer-events-none disabled:opacity-50` |
| `tabs-trigger` | dark | `dark:text-muted-foreground dark:hover:text-foreground` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `tabs` | radius `lg`, colour `muted-foreground`, radius `none` |
| `tabs-list` | radius `lg`, colour `muted-foreground`, radius `none`, colour `muted` |
| `tabs-trigger` | radius `md`, type size `sm`, font weight `medium`, colour `foreground`, colour `ring`, shadow `sm`, shadow `none`, colour `muted-foreground` |
| `tabs-content` | none |

## Figma

`Tabs` in the starter's Figma file, where it has one.

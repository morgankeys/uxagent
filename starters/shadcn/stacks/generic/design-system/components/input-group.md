# Input Group

Written from shadcn/ui's `input-group` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `InputGroup` | `input-group` | `div` |
| `InputGroupAddon` | `input-group-addon` | `div` |
| `InputGroupInput` | `input-group-control` | `input` |
| `InputGroupTextarea` | `input-group-control` | `textarea` |

## Variants

`align` (from `inputGroupAddonVariants`, default `inline-start`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `inline-start` | `order-first pl-3 has-[>button]:ml-[-0.45rem] has-[>kbd]:ml-[-0.35rem]` |  |
| `inline-end` | `order-last pr-3 has-[>button]:mr-[-0.45rem] has-[>kbd]:mr-[-0.35rem]` |  |
| `block-start` | `order-first w-full justify-start px-3 pt-3 group-has-[>input]/input-group:pt-2.5 [.border-b]:pb-3` |  |
| `block-end` | `order-last w-full justify-start px-3 pb-3 group-has-[>input]/input-group:pb-2.5 [.border-t]:pt-3` |  |

`size` (from `inputGroupButtonVariants`, default `xs`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `xs` | `h-6 gap-1 rounded-[calc(var(--radius)-5px)] px-2 has-[>svg]:px-2 [&>svg:not([class*='size-'])]:size-3.5` |  |
| `sm` | `h-8 gap-1.5 rounded-md px-2.5 has-[>svg]:px-2.5` | radius `md` |
| `icon-xs` | `size-6 rounded-[calc(var(--radius)-5px)] p-0 has-[>svg]:p-0` |  |
| `icon-sm` | `size-8 p-0 has-[>svg]:p-0` |  |

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `input-group` | dark | `dark:bg-input/30` |
| `input-group-control` | focus-visible | `focus-visible:ring-0` |
| `input-group-control` | dark | `dark:bg-transparent` |
| `input-group-control` | focus-visible | `focus-visible:ring-0` |
| `input-group-control` | dark | `dark:bg-transparent` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `input-group` | radius `md`, colour `input`, shadow `xs`, type size `sm`, font weight `medium`, colour `muted-foreground` |
| `input-group-addon` | type size `sm`, shadow `none`, font weight `medium`, colour `muted-foreground` |
| `input-group-control` | radius `none`, shadow `none` |
| `input-group-control` | radius `none`, shadow `none` |

## Figma

`Input Group` in the starter's Figma file, where it has one.

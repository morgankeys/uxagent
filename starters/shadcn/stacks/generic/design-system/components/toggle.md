# Toggle

Written from shadcn/ui's `toggle` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Toggle` | `toggle` | `TogglePrimitive.Root` |

## Variants

`variant` (from `toggleVariants`, default `default`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `bg-transparent` |  |
| `outline` | `border border-input bg-transparent shadow-xs hover:bg-accent hover:text-accent-foreground` | colour `input`, shadow `xs`, colour `accent`, colour `accent-foreground` |

`size` (from `toggleVariants`, default `default`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `h-9 min-w-9 px-2` |  |
| `sm` | `h-8 min-w-8 px-1.5` |  |
| `lg` | `h-10 min-w-10 px-2.5` |  |

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `toggle` | hover | `hover:bg-muted hover:text-muted-foreground` |
| `toggle` | focus-visible | `focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50` |
| `toggle` | disabled | `disabled:pointer-events-none disabled:opacity-50` |
| `toggle` | invalid | `aria-invalid:border-destructive aria-invalid:ring-destructive/20` |
| `toggle` | dark | `dark:aria-invalid:ring-destructive/40` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `toggle` | radius `md`, type size `sm`, font weight `medium`, colour `muted`, colour `muted-foreground`, colour `ring`, colour `destructive`, colour `accent`, colour `accent-foreground`, colour `input`, shadow `xs` |

## Figma

`Toggle` in the starter's Figma file, where it has one.

# Button

Written from shadcn/ui's `button` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Button` | `button` | `button` |

## Variants

`variant` (from `buttonVariants`, default `default`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `bg-primary text-primary-foreground hover:bg-primary/90` | colour `primary`, colour `primary-foreground` |
| `destructive` | `bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:focus-visible:ring-destructive/40` | colour `destructive` |
| `outline` | `border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50` | colour `background`, shadow `xs`, colour `accent`, colour `accent-foreground`, colour `input` |
| `secondary` | `bg-secondary text-secondary-foreground hover:bg-secondary/80` | colour `secondary`, colour `secondary-foreground` |
| `ghost` | `hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50` | colour `accent`, colour `accent-foreground` |
| `link` | `text-primary underline-offset-4 hover:underline` | colour `primary` |

`size` (from `buttonVariants`, default `default`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `h-9 px-4 py-2 has-[>svg]:px-3` |  |
| `xs` | `h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3` | radius `md`, type size `xs` |
| `sm` | `h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5` | radius `md` |
| `lg` | `h-10 rounded-md px-6 has-[>svg]:px-4` | radius `md` |
| `icon` | `size-9` |  |
| `icon-xs` | `size-6 rounded-md [&_svg:not([class*='size-'])]:size-3` | radius `md` |
| `icon-sm` | `size-8` |  |
| `icon-lg` | `size-10` |  |

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `button` | focus-visible | `focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50` |
| `button` | disabled | `disabled:pointer-events-none disabled:opacity-50` |
| `button` | invalid | `aria-invalid:border-destructive aria-invalid:ring-destructive/20` |
| `button` | dark | `dark:aria-invalid:ring-destructive/40` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `button` | radius `md`, type size `sm`, font weight `medium`, colour `ring`, colour `destructive`, colour `primary`, colour `primary-foreground`, colour `background`, shadow `xs`, colour `accent`, colour `accent-foreground`, colour `input`, colour `secondary`, colour `secondary-foreground`, type size `xs` |

## Figma

`Button` in the starter's Figma file, where it has one.

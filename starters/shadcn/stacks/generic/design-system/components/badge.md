# Badge

Written from shadcn/ui's `badge` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Badge` | `badge` | `span` |

## Variants

`variant` (from `badgeVariants`, default `default`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `bg-primary text-primary-foreground [a&]:hover:bg-primary/90` | colour `primary`, colour `primary-foreground` |
| `secondary` | `bg-secondary text-secondary-foreground [a&]:hover:bg-secondary/90` | colour `secondary`, colour `secondary-foreground` |
| `destructive` | `bg-destructive text-white focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:focus-visible:ring-destructive/40 [a&]:hover:bg-destructive/90` | colour `destructive` |
| `outline` | `border-border text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground` | colour `border`, colour `foreground`, colour `accent`, colour `accent-foreground` |
| `ghost` | `[a&]:hover:bg-accent [a&]:hover:text-accent-foreground` | colour `accent`, colour `accent-foreground` |
| `link` | `text-primary underline-offset-4 [a&]:hover:underline` | colour `primary` |

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `badge` | focus-visible | `focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50` |
| `badge` | invalid | `aria-invalid:border-destructive aria-invalid:ring-destructive/20` |
| `badge` | dark | `dark:aria-invalid:ring-destructive/40` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `badge` | radius `full`, type size `xs`, font weight `medium`, colour `ring`, colour `destructive`, colour `primary`, colour `primary-foreground`, colour `secondary`, colour `secondary-foreground`, colour `border`, colour `foreground`, colour `accent`, colour `accent-foreground` |

## Figma

`Badge` in the starter's Figma file, where it has one.

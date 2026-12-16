# Alert

Written from shadcn/ui's `alert` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Alert` | `alert` | `div` |
| `AlertTitle` | `alert-title` | `div` |
| `AlertDescription` | `alert-description` | `div` |

## Variants

`variant` (from `alertVariants`, default `default`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `bg-card text-card-foreground` | colour `card`, colour `card-foreground` |
| `destructive` | `bg-card text-destructive *:data-[slot=alert-description]:text-destructive/90 [&>svg]:text-current` | colour `card`, colour `destructive` |

## States

What each state changes, by part, from the classes the part always has.

No state of its own.

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `alert` | radius `lg`, type size `sm`, colour `card`, colour `card-foreground`, colour `destructive` |
| `alert-title` | font weight `medium` |
| `alert-description` | type size `sm`, colour `muted-foreground` |

## Figma

`Alert` in the starter's Figma file, where it has one.

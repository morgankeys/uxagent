# Bubble

Written from shadcn/ui's `bubble` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `BubbleGroup` | `bubble-group` | `div` |
| `Bubble` | `bubble` | `div` |
| `BubbleContent` | `bubble-content` | `div` |
| `BubbleReactions` | `bubble-reactions` | `div` |

## Variants

`variant` (from `bubbleVariants`, default `default`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `*:data-[slot=bubble-content]:bg-primary *:data-[slot=bubble-content]:text-primary-foreground [&>[data-slot=bubble-content]:is(button,a):hover]:bg-primary/80` | colour `primary`, colour `primary-foreground` |
| `secondary` | `*:data-[slot=bubble-content]:bg-secondary *:data-[slot=bubble-content]:text-secondary-foreground [&>[data-slot=bubble-content]:is(button,a):hover]:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]` | colour `secondary`, colour `secondary-foreground` |
| `muted` | `*:data-[slot=bubble-content]:bg-muted [&>[data-slot=bubble-content]:is(button,a):hover]:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_5%)]` | colour `muted` |
| `tinted` | `*:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.93_calc(c*0.4)_h)] *:data-[slot=bubble-content]:text-foreground dark:*:data-[slot=bubble-content]:bg-[oklch(from_var(--primary)_0.3_calc(c*0.4)_h)] [&>[data-slot=bubble-content]:is(button,a):hover]:bg-[oklch(from_var(--primary)_0.88_calc(c*0.5)_h)] dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-[oklch(from_var(--primary)_0.35_calc(c*0.5)_h)]` | colour `foreground` |
| `outline` | `*:data-[slot=bubble-content]:border-border *:data-[slot=bubble-content]:bg-background [&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted [&>[data-slot=bubble-content]:is(button,a):hover]:text-foreground dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-input/30` | colour `border`, colour `background`, colour `muted`, colour `foreground`, colour `input` |
| `ghost` | `border-none *:data-[slot=bubble-content]:rounded-none *:data-[slot=bubble-content]:bg-transparent *:data-[slot=bubble-content]:p-0 [&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted [&>[data-slot=bubble-content]:is(button,a):hover]:text-foreground dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-muted/50` | radius `none`, colour `muted`, colour `foreground` |
| `destructive` | `*:data-[slot=bubble-content]:bg-destructive/10 *:data-[slot=bubble-content]:text-destructive dark:*:data-[slot=bubble-content]:bg-destructive/20 [&>[data-slot=bubble-content]:is(button,a):hover]:bg-destructive/20 dark:[&>[data-slot=bubble-content]:is(button,a):hover]:bg-destructive/30` | colour `destructive` |

`side` (from `bubbleReactionsVariants`, default `bottom`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `top` | `top-0 -translate-y-3/4` |  |
| `bottom` | `bottom-0 translate-y-3/4` |  |

`align` (from `bubbleReactionsVariants`, default `end`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `start` | `left-3` |  |
| `end` | `right-3` |  |

## States

What each state changes, by part, from the classes the part always has.

No state of its own.

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `bubble-group` | none |
| `bubble` | colour `primary`, colour `primary-foreground`, colour `secondary`, colour `secondary-foreground`, colour `muted`, colour `foreground`, colour `border`, colour `background`, colour `input`, radius `none`, colour `destructive` |
| `bubble-content` | radius `xl`, type size `sm`, colour `ring`, radius `full`, colour `muted`, colour `card` |
| `bubble-reactions` | radius `full`, colour `muted`, type size `sm`, colour `card` |

## Figma

`Bubble` in the starter's Figma file, where it has one.

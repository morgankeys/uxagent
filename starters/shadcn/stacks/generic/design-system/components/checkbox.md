# Checkbox

Written from shadcn/ui's `checkbox` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Checkbox` | `checkbox` | `CheckboxPrimitive.Root` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `checkbox` | focus-visible | `focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50` |
| `checkbox` | disabled | `disabled:cursor-not-allowed disabled:opacity-50` |
| `checkbox` | invalid | `aria-invalid:border-destructive aria-invalid:ring-destructive/20` |
| `checkbox` | checked | `data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground` |
| `checkbox` | dark | `dark:bg-input/30 dark:aria-invalid:ring-destructive/40 dark:data-[state=checked]:bg-primary` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `checkbox` | colour `input`, shadow `xs`, colour `ring`, colour `destructive`, colour `primary`, colour `primary-foreground` |

## Figma

`Checkbox` in the starter's Figma file, where it has one.

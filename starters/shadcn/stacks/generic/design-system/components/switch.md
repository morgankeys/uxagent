# Switch

Written from shadcn/ui's `switch` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Switch` | `switch` | `SwitchPrimitive.Root` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `switch` | focus-visible | `focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50` |
| `switch` | disabled | `disabled:cursor-not-allowed disabled:opacity-50` |
| `switch` | checked | `data-[state=checked]:bg-primary data-[state=checked]:translate-x-[calc(100%-2px)]` |
| `switch` | dark | `dark:data-[state=unchecked]:bg-input/80 dark:data-[state=checked]:bg-primary-foreground dark:data-[state=unchecked]:bg-foreground` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `switch` | radius `full`, shadow `xs`, colour `ring`, colour `primary`, colour `input`, colour `background`, colour `primary-foreground`, colour `foreground` |

## Figma

`Switch` in the starter's Figma file, where it has one.

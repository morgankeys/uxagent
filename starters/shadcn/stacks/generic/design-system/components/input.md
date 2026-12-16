# Input

Written from shadcn/ui's `input` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Input` | `input` | `input` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `input` | disabled | `disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50` |
| `input` | dark | `dark:bg-input/30` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `input` | radius `md`, colour `input`, type size `base`, shadow `xs`, colour `primary`, colour `primary-foreground`, type size `sm`, font weight `medium`, colour `foreground`, colour `muted-foreground` |

## Figma

`Input` in the starter's Figma file, where it has one.

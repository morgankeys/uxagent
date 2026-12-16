# Slider

Written from shadcn/ui's `slider` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Slider` | `slider` | `SliderPrimitive.Root` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `slider` | disabled | `data-[disabled]:opacity-50 disabled:pointer-events-none disabled:opacity-50` |
| `slider` | hover | `hover:ring-4` |
| `slider` | focus-visible | `focus-visible:ring-4 focus-visible:outline-hidden` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `slider` | radius `full`, colour `muted`, colour `primary`, shadow `sm`, colour `ring` |

## Figma

`Slider` in the starter's Figma file, where it has one.

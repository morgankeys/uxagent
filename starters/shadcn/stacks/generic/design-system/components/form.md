# Form

Written from shadcn/ui's `form` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `FormItem` | `form-item` | `div` |
| `FormLabel` | `form-label` | `LabelPrimitive.Root` |
| `FormControl` | `form-control` | `Slot.Root` |
| `FormDescription` | `form-description` | `p` |
| `FormMessage` | `form-message` | `p` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

No state of its own.

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `form-item` | none |
| `form-label` | colour `destructive` |
| `form-control` | none |
| `form-description` | type size `sm`, colour `muted-foreground` |
| `form-message` | type size `sm`, colour `destructive` |

## Figma

`Form` in the starter's Figma file, where it has one.

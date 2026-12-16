# Radio Group

Written from shadcn/ui's `radio-group` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `RadioGroup` | `radio-group` | `RadioGroupPrimitive.Root` |
| `RadioGroupItem` | `radio-group-item` | `RadioGroupPrimitive.Item` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `radio-group-item` | focus-visible | `focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50` |
| `radio-group-item` | disabled | `disabled:cursor-not-allowed disabled:opacity-50` |
| `radio-group-item` | invalid | `aria-invalid:border-destructive aria-invalid:ring-destructive/20` |
| `radio-group-item` | dark | `dark:bg-input/30 dark:aria-invalid:ring-destructive/40` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `radio-group` | none |
| `radio-group-item` | radius `full`, colour `input`, colour `primary`, shadow `xs`, colour `ring`, colour `destructive` |

## Figma

`Radio Group` in the starter's Figma file, where it has one.

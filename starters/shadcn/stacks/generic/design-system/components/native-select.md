# Native Select

Written from shadcn/ui's `native-select` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `NativeSelect` | `native-select-wrapper` | `select` |
| `NativeSelectOption` | `native-select-option` | `option` |
| `NativeSelectOptGroup` | `native-select-optgroup` | `optgroup` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `native-select-wrapper` | disabled | `disabled:pointer-events-none disabled:cursor-not-allowed` |
| `native-select-wrapper` | dark | `dark:bg-input/30 dark:hover:bg-input/50` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `native-select-wrapper` | radius `md`, colour `input`, type size `sm`, shadow `xs`, colour `primary`, colour `primary-foreground`, colour `muted-foreground` |
| `native-select-option` | none |
| `native-select-optgroup` | none |

## Figma

`Native Select` in the starter's Figma file, where it has one.

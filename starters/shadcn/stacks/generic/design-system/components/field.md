# Field

Written from shadcn/ui's `field` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `FieldSet` | `field-set` | `fieldset` |
| `FieldLegend` | `field-legend` | `legend` |
| `FieldGroup` | `field-group` | `div` |
| `Field` | `field` | `div` |
| `FieldContent` | `field-content` | `div` |
| `FieldLabel` | `field-label` | `Label` |
| `FieldTitle` | `field-label` | `div` |
| `FieldDescription` | `field-description` | `p` |
| `FieldSeparator` | `field-separator` | `div` |
| `FieldError` | `field-error` | `div` |

## Variants

`orientation` (from `fieldVariants`, default `vertical`):

| Value | Classes | Tokens |
| --- | --- | --- |

## States

What each state changes, by part, from the classes the part always has.

No state of its own.

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `field-set` | none |
| `field-legend` | font weight `medium` |
| `field-group` | colour `destructive` |
| `field` | colour `destructive` |
| `field-content` | none |
| `field-label` | none |
| `field-label` | type size `sm`, font weight `medium` |
| `field-description` | type size `sm`, font weight `normal`, colour `muted-foreground` |
| `field-separator` | type size `sm`, colour `background`, colour `muted-foreground` |
| `field-error` | type size `sm`, font weight `normal`, colour `destructive` |

## Figma

`Field` in the starter's Figma file, where it has one.

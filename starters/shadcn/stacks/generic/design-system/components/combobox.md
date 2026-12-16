# Combobox

Written from shadcn/ui's `combobox` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `ComboboxValue` | `combobox-value` |  |
| `ComboboxTrigger` | `combobox-trigger` |  |
| `ComboboxClear` | `combobox-clear` |  |
| `ComboboxInput` | `input-group-button` |  |
| `ComboboxContent` | `combobox-content` |  |
| `ComboboxList` | `combobox-list` |  |
| `ComboboxItem` | `combobox-item` |  |
| `ComboboxGroup` | `combobox-group` |  |
| `ComboboxLabel` | `combobox-label` |  |
| `ComboboxCollection` | `combobox-collection` |  |
| `ComboboxEmpty` | `combobox-empty` |  |
| `ComboboxSeparator` | `combobox-separator` |  |
| `ComboboxChips` | `combobox-chips` |  |
| `ComboboxChip` | `combobox-chip` |  |
| `ComboboxChipsInput` | `combobox-chip-input` |  |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `combobox-item` | disabled | `data-[disabled]:pointer-events-none data-[disabled]:opacity-50` |
| `combobox-chips` | dark | `dark:bg-input/30 dark:has-aria-invalid:border-destructive/50 dark:has-aria-invalid:ring-destructive/40` |
| `combobox-chip` | disabled | `has-disabled:pointer-events-none has-disabled:cursor-not-allowed has-disabled:opacity-50` |
| `combobox-chip` | hover | `hover:opacity-100` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `combobox-value` | none |
| `combobox-trigger` | colour `muted-foreground` |
| `combobox-clear` | none |
| `input-group-button` | none |
| `combobox-content` | radius `md`, colour `popover`, colour `popover-foreground`, shadow `md`, colour `foreground`, colour `input`, shadow `none` |
| `combobox-list` | none |
| `combobox-item` | radius `sm`, type size `sm`, colour `accent`, colour `accent-foreground` |
| `combobox-group` | none |
| `combobox-label` | type size `xs`, colour `muted-foreground`, type size `sm` |
| `combobox-collection` | none |
| `combobox-empty` | type size `sm`, colour `muted-foreground` |
| `combobox-separator` | colour `border` |
| `combobox-chips` | radius `md`, colour `input`, type size `sm`, shadow `xs`, colour `ring`, colour `destructive` |
| `combobox-chip` | radius `sm`, colour `muted`, type size `xs`, font weight `medium`, colour `foreground` |
| `combobox-chip-input` | none |

## Figma

`Combobox` in the starter's Figma file, where it has one.

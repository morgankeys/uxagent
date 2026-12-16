# Table

Written from shadcn/ui's `table` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Table` | `table-container` | `table` |
| `TableHeader` | `table-header` | `thead` |
| `TableBody` | `table-body` | `tbody` |
| `TableFooter` | `table-footer` | `tfoot` |
| `TableRow` | `table-row` | `tr` |
| `TableHead` | `table-head` | `th` |
| `TableCell` | `table-cell` | `td` |
| `TableCaption` | `table-caption` | `caption` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `table-row` | hover | `hover:bg-muted/50` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `table-container` | type size `sm` |
| `table-header` | none |
| `table-body` | none |
| `table-footer` | colour `muted`, font weight `medium` |
| `table-row` | colour `muted` |
| `table-head` | font weight `medium`, colour `foreground` |
| `table-cell` | none |
| `table-caption` | type size `sm`, colour `muted-foreground` |

## Figma

`Table` in the starter's Figma file, where it has one.

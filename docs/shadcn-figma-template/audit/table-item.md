# table item

- Page: Primitives (1:22). Component set: `table item` **21:1363** (355×192, no auto layout on the set, dashed #9747ff outline, radius 5).
- shadcn sources: `table.tsx` (data Table) and the typography docs table (`InlineTable`: `th: border px-4 py-2 text-left font-bold`, `td: border px-4 py-2 text-left`, `tr: even:bg-muted m-0 border-t p-0`). This component matches the **typography table** (px-4 py-2, bold 16px head, full borders), and the contract's `prose/table-head` / `prose/table-cell` styles.
- Component properties: `type` VARIANT (table head, table item; default `table head`), `state` VARIANT (Default, selected; default `Default`). No TEXT property.
- No variables. Fills: raw #fff, slate/100 style; strokes slate/200 style; text slate/900 style.

## Variants (3)

| Variant | id | Size |
| --- | --- | --- |
| type=table head, state=Default | 21:1361 | 315×40 |
| type=table item, state=Default | 21:1362 | 315×40 |
| type=table item, state=selected | 21:1364 | 315×40 |

Missing combination: `table head, selected` (not needed; set it to make the matrix valid or split props).

## Anatomy

```
COMPONENT  H, fixed width 315 × hug, pad 8/16/8/16, gap 10, fill (#fff | slate/100), stroke slate/200 1 CENTER (all sides)
└ TEXT  head: "King’s Treasury" style table head (Bold 16/24) | cell: style table item (Regular 16/24); fill slate/900
```
Texts: 21:1355 (head), 21:1359 (item), 21:1365 (selected).

## Raw values → tokens

Full list: `table-item.bindings.json` (32 entries).

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 21:1361, 21:1362 | fill | #fff raw | Theme/base/background (or remove: cells are transparent) | medium |
| 21:1364 | fill | slate/100 style | Theme/muted/muted (even/selected bg-muted) | high |
| all | stroke | slate/200 style, CENTER | Theme/border/border; align INSIDE | high |
| all | padding | 8/16 | Spacing/spacing/2 (T/B), spacing/4 (L/R) | high |
| all | gap | 10 | LEAVE (single child) | low |
| 21:1355 | text style | table head | Typography/text style prose/table-head | high |
| 21:1359, 21:1365 | text style | table item | Typography/text style prose/table-cell | high |
| texts | fill | slate/900 style | Theme/base/foreground | high |

## Divergences from shadcn

1. It is a typography-table cell, not the shadcn `Table` component. The data Table (`table.tsx`) uses text-sm (head `font-medium text-foreground h-10 px-2`, cell `p-2`), bottom borders only on rows, `hover:bg-muted/50`, `data-[state=selected]:bg-muted`, a muted/50 footer and a muted-foreground caption: none exist in Figma. If the template needs a data table, build `table-head`, `table-cell`, `table-row` separately with ui/text-sm(-medium).
2. Stroke CENTER on all four sides double-draws shared borders when cells are stacked; use INSIDE.
3. "selected" maps to the typography table's even-row stripe (bg-muted); naming should be `striped` or `selected` per intent.
4. No TEXT property for the cell content; "table item" should be "table cell".

## API after UXA-18 cleanup

`table item` 21:1363: `type` = head (was table head), cell (was table item); `state` = default, selected.

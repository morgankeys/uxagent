# table

Built for UXA-21 (2026-12-12). All values bound except the inherited checkbox radius.

- Page: Primitives (1:22), section `07 · Data & overlays` (3155:1045). Component set
  `table cell` **3155:1074**.
- shadcn source: `table.tsx` (new-york-v4). Parts: Table, TableHeader, TableBody,
  TableFooter, TableRow, TableHead, TableCell, TableCaption.
- Showcase: `Table` frame **3155:1075** on Components: `table-demo` (3155:1090, invoices,
  footer total, caption) and a selection table (3155:1278, checkbox column, selected and
  hover rows).

## Variants

| Variant | id | shadcn |
| --- | --- | --- |
| type=head, state=default | 3155:1049 | TableHead in a TableHeader row |
| type=body, state=default | 3155:1054 | TableCell in a TableRow |
| type=body, state=hover | 3155:1059 | row `hover:bg-muted/50` |
| type=body, state=selected | 3155:1064 | row `data-[state=selected]:bg-muted` |
| type=footer, state=default | 3155:1069 | cell in TableFooter (`border-t bg-muted/50 font-medium`) |

`type` is a Figma-only part selector (UXA-18 decision).

## Component properties

| Property | Type | Default |
| --- | --- | --- |
| `text#…` | TEXT | Cell |
| `show text#…` | BOOLEAN | true |
| `checkbox#…` | BOOLEAN | false (checkbox instance before the text) |

## Anatomy and bindings

```
type=head    COMPONENT  horizontal, 160 (spacing/40) × 40 (spacing/10), px spacing/2, gap spacing/2,
             align center, bottom border 1 border/border (strokes in layout)
type=body    COMPONENT  horizontal, 160 × hug (37), p spacing/2, gap spacing/2, bottom border border/border
             fill: none | muted/muted @50% (hover) | muted/muted (selected)
type=footer  COMPONENT  as body, top border instead of bottom, fill muted/muted @50%
├ checkbox  INSTANCE checkbox (1:115), its own label hidden, hidden by default
└ text  TEXT  fill-width, one line (whitespace-nowrap → truncate)
           head/footer ui/text-sm-medium, body ui/text-sm, all base/foreground
```

Rows are horizontal frames of cells (cells fill the width and the row height), a table is
a vertical frame of rows. The caption is a `ui/text-sm` `muted-foreground` text with
`spacing/4` above (`mt-4`).

## Divergence vs shadcn

- Row styling (border, hover, selected) lives on each cell, because Figma rows are plain
  frames. Hover/selected rows are built from cells of that state.
- `[&_tr:last-child]:border-0`: the last body row's cell borders are set to 0% opacity in
  the showcase (instance override).
- Column widths: the demo's `w-[100px]` first column is a fixed 100px cell; checkbox
  column 40px. Table width 640 (no Spacing variable; code is `w-full`).
- `[&:has([role=checkbox])]:pr-0` and the checkbox `translate-y-[2px]` are not modelled.
- The kit's checkbox has no checked variant yet, so the selected row's checkbox looks
  unchecked.
- The old `table item` set (21:1363, head/cell × default/selected) is superseded by this
  set; it was left in place (Morgan to decide whether to delete it).

## Exceptions

Checkbox `rounded-[4px]` inherited from the checkbox main (known exception).

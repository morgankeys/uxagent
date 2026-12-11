# popover (Components page)

- Component: `popover` **13:888** (single COMPONENT, no properties), page Components, in
  showcase frame Popover 13:1296. 320×265. Also instanced on the Cover (13:2311, no overrides).
- Primitives it instances: `input` set 2:285, variant **Size=small, State=completed,
  type=label to the left** 13:820 (×4: 13:849, 13:868, 13:875, 13:881; props button=true,
  helper text=true, label=true). See `input.md`.
- Bindings: `popover.bindings.json`.

## shadcn source (`popover.tsx` + demo)

PopoverContent: `w-72 rounded-md border bg-popover p-4 text-popover-foreground shadow-md`,
`sideOffset=4`, align center. v4 adds PopoverHeader `flex flex-col gap-1 text-sm`,
PopoverTitle `font-medium`, PopoverDescription `text-muted-foreground`. Demo: content
`w-80`, `grid gap-4`; header `space-y-2` with h4 `leading-none font-medium` and p
`text-sm text-muted-foreground`; fields `grid gap-2`, each row `grid grid-cols-3 items-center gap-4`
with Label and Input `col-span-2 h-8`.

## Anatomy

```
popover  COMPONENT  vertical, hug, pad 17, gap 16, radius 6, fill #fff raw, stroke slate/200 1 inside, effect `shadow`   13:888
├─ Frame 6 (header)  vertical, gap 8   13:848
│  ├─ Dimensions  TEXT raw Inter Medium 16/16, #000 raw   13:846
│  └─ Set the dimensions for the layer.  TEXT raw Inter Regular 14/20, slate/400   13:847
└─ Frame 6 (fields)  vertical, gap 9   13:874
   └─ 4 × input INSTANCE → 13:820 (label left + field)  286×36
      overrides: input/with button layoutAlign; label characters (Max. width, Heigh, Max. height);
      value characters (100%, 300px, 25px, none); instance width/height
```

## Raw values and tokens

| Node | Prop | Current | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- |
| 13:888 | fill | #fff raw | Theme/popover/popover | high | |
| 13:888 | stroke | slate/200 | Theme/border/border | high | |
| 13:888 | cornerRadius | 6 | Radius/radius-md | high | |
| 13:888 | effect | `shadow` | Effect shadow/md | high | shadow-md |
| 13:888 | padding | 17 ×4 | Spacing/spacing/4 | high | 16 + 1 px inside stroke |
| 13:888 | itemSpacing | 16 | Spacing/spacing/4 | high | gap-4 |
| 13:888 | width | 320 | Spacing/spacing/80 | high | demo w-80 |
| 13:848 | itemSpacing | 8 | Spacing/spacing/1 | medium | v4 header gap-1 (demo space-y-2) |
| 13:846 | fill / text | #000, raw 16/16 Medium | popover-foreground / ui/text-sm-medium | high / medium | |
| 13:847 | fill / text | slate/400, raw 14/20 | muted-foreground / ui/text-sm | high | |
| 13:874 | itemSpacing | 9 | Spacing/spacing/2 | high | gap-2 |

## Divergences

- Padding 17 (inside stroke compensation); gap 9 is off-scale.
- Title is 16 px raw, description slate/400 (lighter than muted-foreground slate/500).
- Inputs are 36 high (demo h-8 = 32); label column fixed 84 (grid-cols-3 ≈ 1/3 width with gap-4,
  here the row gap is 16 ✓).
- Copy typo "Heigh"; first label overrides nothing (stays "Width").
- No trigger shown, no side/align variants, no arrow (shadcn has none, OK).
- Composite is a component, not an instance-swappable slot: content can't be swapped.

## After UXA-18 cleanup

The four "label to the left" input instances (13:849, 13:868, 13:875, 13:881) are now \`field\` rows (3133:904, 3133:907, 3133:910, 3133:913): a Label text (ui/label, 84 wide) + an \`input\` state=filled instance, gap spacing/4.

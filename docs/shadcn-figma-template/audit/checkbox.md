# checkbox

- Page: Primitives (1:22). Component set: `checkbox` **1:117** (415×134, vertical auto layout, pad 20, gap 40, dashed #9747ff outline, radius 5).
- shadcn source: `checkbox.tsx` (Radix Checkbox, CheckIcon size-3.5).
- Component properties: `state` VARIANT (default, with text; default `default`). No TEXT/BOOLEAN/INSTANCE_SWAP.
- No variables bound; no paint styles (all raw).

## Variants (2)

| Variant | id | Size |
| --- | --- | --- |
| state=default | 1:115 | 207×14 |
| state=with text | 1:116 | 375×40 |

No nested instances.

## Anatomy

```
state=default (1:115)  H, hug, gap 8, align top
├ RECTANGLE "Rectangle 1" 1:108  14×14, radius 2, fill #fff, stroke #e5e7eb 1 INSIDE
└ TEXT 1:105 "Accept terms and condition"  style small (Medium 14/14), #000

state=with text (1:116)  H, hug, gap 8, align top
├ RECTANGLE 1:111  (same as 1:108)
└ FRAME "Frame 1" 1:114  V, hug, gap 6
  ├ TEXT 1:112 label  small, #000
  └ TEXT 1:113 "You agree to our Terms of Service and Privacy Policy."  subtle 14/20, #64748b raw
```

## Raw values → tokens

Full list: `checkbox.bindings.json` (25 entries).

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 1:108, 1:111 | fill | #ffffff raw | Theme/base/background (shadcn: none; dark input/30) | medium |
| 1:108, 1:111 | stroke | #e5e7eb raw (gray-200, not slate) | Theme/border/input | high |
| 1:108, 1:111 | radius | 2 | LEAVE: set 4 raw (rounded-[4px], contract exception) | high |
| 1:108, 1:111 | width/height | 14 | Spacing/spacing/4 (size-4 = 16) | high |
| 1:108, 1:111 | effect | none | Effect shadow/xs | high |
| 1:105, 1:112 | text style / fill | small / #000 | ui/label / base/foreground | high |
| 1:113 | text style / fill | subtle / #64748b | ui/text-sm / muted/muted-foreground | high |
| 1:115, 1:116 | gap | 8 | Spacing/spacing/3 (demo gap-3) | medium |
| 1:114 | gap | 6 | Spacing/spacing/2 (demo grid gap-2) | medium |

Checked-state values (to build): box fill `primary/primary`, stroke `primary/primary`, CheckIcon 14px (spacing/3_5) stroke `primary/primary-foreground`.

## Divergences from shadcn

1. **No checked state at all.** The `state` property holds content options (with/without description), not states. Need `checked` (false/true/indeterminate) × state (default, focus, disabled, invalid) and a BOOLEAN for the description.
2. Box is a RECTANGLE 14px with radius 2; shadcn is 16px, radius 4px, `shadow-xs`. Should be a frame holding a check icon instance.
3. Stroke `#e5e7eb` is Tailwind gray, not slate (a stray colour).
4. Missing focus-visible ring, disabled (opacity 50%), aria-invalid (border destructive).
5. Label and description should use ui/label and muted-foreground; label text has a typo ("condition" → "conditions").

## API after UXA-18 cleanup

`checkbox` 1:117: `state` = unchecked (both variants; there is no checked variant yet, P1), `description` = false (was state=default), true (was state=with text). `description` is a Field composition, not a Checkbox prop.

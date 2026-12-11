# input

- Page: Primitives (1:22). Component set: `input` **2:285** (444×1200, vertical auto layout, pad 20/30, gap 16, dashed #9747ff outline, radius 5).
- shadcn source: `input.tsx` (plus `label.tsx` / `field.tsx` for the label and description around it).
- **The set has errors**: `variantGroupProperties` throws "Component set has existing errors". Cause: two variants share the name `Size=default, State=completed, type=default` (6:296 and 6:341, identical content), and the matrix is incomplete (`type=label to the left` exists only for `Size=small`).
- Component properties (read from the set): `label#6:0` BOOLEAN true, `helper text#6:3` BOOLEAN true, `button#6:6` BOOLEAN true, `Size` VARIANT (default, small; default `default`), `State` VARIANT (disabled, completed, default, focused; default `default`), `type` VARIANT (label to the left, default; default `default`).
- Boolean references (the 9 `type=default` variants): label TEXT → `label#6:0`, helper TEXT → `helper text#6:3`, `button` FRAME → `button#6:6`. The four `label to the left` variants reference **no** properties (the three booleans do nothing there).
- No variables bound. Some text fills use slate paint styles; field fill/stroke and all label fills are raw.

## Variants (13)

| Variant | id | Size |
| --- | --- | --- |
| Size=default, State=default, type=default | 2:283 | 384×92 |
| Size=default, State=completed, type=default | 6:296 | 384×92 |
| Size=default, State=focused, type=default | 6:360 | 384×96 |
| Size=default, State=completed, type=default (**duplicate name**) | 6:341 | 384×92 |
| Size=default, State=disabled, type=default | 6:278 | 384×92 (opacity 50%) |
| Size=small, State=default, type=default | 6:244 | 384×88 |
| Size=small, State=completed, type=default | 6:305 | 384×88 |
| Size=small, State=focused, type=default | 6:371 | 384×92 |
| Size=small, State=disabled, type=default | 6:287 | 384×88 (opacity 50%) |
| Size=small, State=default, type=label to the left | 13:810 | 384×36 |
| Size=small, State=completed, type=label to the left | 13:820 | 384×36 |
| Size=small, State=focused, type=label to the left | 13:838 | 384×40 |
| Size=small, State=disabled, type=label to the left | 13:832 | 384×36 (inner `default` frame opacity 50%) |

Missing combinations: `Size=default × type=label to the left` (4). No nested component instances: the "button" inside is a **detached frame**, not an instance of `button` (1:85).

Instances of this set elsewhere in this audit: collapsible uses `Size=small, State=completed, type=default` (6:305) four times with label/helper/button off.

## Anatomy

type=default (State default / completed / disabled):
```
COMPONENT  V auto layout, hug×hug, gap 6
├ TEXT label "Email"  Inter Medium 14/20, no style, #0f172a      [label#6:0]
├ FRAME "input/with button"  H, fixed width 384 (fill), gap 8
│ ├ FRAME "default"  V, fill×hug, gap 6 (single child)
│ │ └ FRAME "field"  H, fill×hug, pad 8/56/8/12, gap 0, radius 6, fill #fff, stroke #cbd5e1 1 OUTSIDE
│ │   └ TEXT placeholder/value  default size: p-ui 16/24; small: subtle 14/20
│ └ FRAME "button" (detached button)  hug, pad 8/16/8/16, gap 10, radius 6, fill #0f172a   [button#6:6]
│   └ TEXT "Subscribe" (layer name "Continue")  body-medium 14/24 (small: raw Medium 14/20), #fff
└ TEXT helper "Enter your email address"  subtle 14/20, slate/500   [helper text#6:3]
```
Field height: default size 40 (8+24+8), small 36 (8+20+8).

State=focused adds a fake ring wrapper and a caret:
```
FRAME "input/with button"  gap 4, align center
├ FRAME "Frame 2"  V, hug, pad 2, gap 2, radius 8, fill #fff, stroke slate/400 2 OUTSIDE   (6:369 / 6:380)
│ └ FRAME "default" → FRAME "field" (same as above)
│     ├ LINE "Line 2" 24 (small 20) stroke #000 1   (caret)
│     └ TEXT HIDDEN ("typing something" / "Email")   (junk)
└ FRAME "button" (fill-sizing in 6:366)
```
type=label to the left:
```
COMPONENT  V, fixed 384 wide, gap 6 (single child)
└ FRAME "input/with button"  H, gap 16, align center
  ├ TEXT "Width"  fixed 84 wide, Inter Medium 14/20, #000, no style
  └ FRAME "default"  V, fill  (disabled: this frame opacity 50%)
    └ FRAME "field"  pad 8/56/8/12, radius 6, fill #fff, stroke #cbd5e1 OUTSIDE   (focused: wrapped in "Frame 6" 13:844, stroke slate/400 2 OUTSIDE, radius 6, pad 2)
      └ TEXT "Add value" / "100%"  subtle 14/20
```

## Node ids per variant

| Variant | label | row | default | field | text | button | button text | helper |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2:283 | 2:270 | 6:262 | 6:263 | 6:264 | 6:265 | 6:268 | 6:269 | 2:273 |
| 6:296 | 6:297 | 6:298 | 6:299 | 6:300 | 6:301 | 6:302 | 6:303 | 6:304 |
| 6:360 | 6:361 | 6:362 | 6:363 | 6:364 | 6:365 (hidden), caret 6:370, wrapper 6:369 | 6:366 | 6:367 | 6:368 |
| 6:341 | 6:342 | 6:343 | 6:344 | 6:345 | 6:346 | 6:347 | 6:348 | 6:349 |
| 6:278 | 6:279 | 6:280 | 6:281 | 6:282 | 6:283 | 6:284 | 6:285 | 6:286 |
| 6:244 | 6:245 | 6:270 | 6:271 | 6:272 | 6:273 | 6:276 | 6:277 | 6:247 |
| 6:305 | 6:306 | 6:307 | 6:308 | 6:309 | 6:310 | 6:311 | 6:312 | 6:313 |
| 6:371 | 6:372 | 6:373 | 6:374 | 6:375 | 6:376 (hidden), caret 6:381, wrapper 6:380 | 6:377 | 6:378 | 6:379 |
| 6:287 | 6:288 | 6:289 | 6:290 | 6:291 | 6:292 | 6:293 | 6:294 | 6:295 |
| 13:810 | 13:819 | 13:812 | 13:813 | 13:814 | 13:815 | – | – | – |
| 13:820 | 13:822 | 13:821 | 13:823 | 13:824 | 13:825 | – | – | – |
| 13:838 | 13:840 | 13:839 | 13:841 | 13:842 | 13:843 (hidden), caret 13:845, wrapper 13:844 | – | – | – |
| 13:832 | 13:834 | 13:833 | 13:835 | 13:836 | 13:837 | – | – | – |

## Raw values → tokens

Full list: `input.bindings.json` (351 entries).

| Part | Prop | Current | Bound? | Token | Conf. |
| --- | --- | --- | --- | --- | --- |
| field | fill | #ffffff | raw | Theme/base/background (shadcn bg-transparent; dark input/30) | high |
| field | stroke | #cbd5e1 1 OUTSIDE | raw | Theme/border/input (focused: border/ring); align INSIDE | high |
| field | radius | 6 | raw | Radius/radius-md | high |
| field | padding L | 12 | raw | Spacing/spacing/3 | high |
| field | padding R | 56 | raw | Spacing/spacing/3 (px-3) | medium |
| field | padding T/B | 8 | raw | Spacing/spacing/1 with fixed height spacing/9 (shadcn py-1 h-9) | medium |
| field | height | 40 / 36 | hug | Spacing/spacing/9 | high (small), medium (default) |
| field | effect | none | – | Effect shadow/xs; focused: Effect focus/ring | high |
| placeholder text | fill | #94a3b8 | style slate/400 | Theme/muted/muted-foreground | high |
| value text | fill | #0f172a | style slate/900 | Theme/base/foreground | high |
| field text | text style | p-ui / subtle / raw | mixed | ui/text-sm (small) · ui/text-base (Size=default) | high / medium |
| label | text style | raw Inter Medium 14/20 | raw | Typography/text style ui/label | high |
| label | fill | #0f172a / #000 | raw | Theme/base/foreground | high |
| helper | text style | subtle (6:286 raw) | style | ui/text-sm | high |
| helper | fill | #64748b | style slate/500 | Theme/muted/muted-foreground | high |
| component | gap | 6 | raw | Spacing/spacing/1_5 | high |
| row | gap | 8 (focused 4) | raw | Spacing/spacing/2 | high / medium |
| label-left row | gap | 16 | raw | Spacing/spacing/4 | medium |
| detached button | fill / text | #0f172a / #fff | raw | primary/primary / primary/primary-foreground | high |
| detached button | radius, pad, gap, text style | 6, 8/16, 10, body-medium | raw/style | radius-md, spacing/2 & 4, spacing/2, ui/text-sm-medium | high |
| focus wrappers 6:369, 6:380, 13:844 | stroke | slate/400 2px OUTSIDE | style | border/ring (better: delete wrapper, use focus/ring effect) | medium |
| caret lines 6:370, 6:381, 13:845 | stroke | #000 | raw | Theme/base/foreground | high |
| disabled variants | opacity | 0.5 | – | LEAVE (correct) | high |

## Divergences from shadcn

1. **Broken set**: duplicate variant `Size=default, State=completed, type=default` (6:296 = 6:341); `type=label to the left` only for small. Delete 6:341 and either drop `type` or complete it.
2. **Size axis**: shadcn input has one size (h-9, text-base on mobile, md:text-sm). `Size=small` (36, 14/20) is the shadcn input; `Size=default` (40, 16/24) is the old/mobile version. Recommend one size (36, ui/text-sm).
3. **Composite, not a primitive**: the component bundles Label + Input + Button + description. shadcn Input is the field only; label and description belong to Label/Field. The button is a **detached frame** (not an instance of 1:72): it will not follow button changes. Better: `input` = field only; an "input with button" / field composition uses instances.
4. **Focus state** fakes the ring with a 2px slate-400 OUTSIDE stroke on an extra wrapper frame (radius 8) and changes the row gap to 4. shadcn: border becomes `ring`, plus 3px `ring/50` ring (`focus/ring` effect). Hidden text layers (6:365, 6:376, 13:843) are junk.
5. **Missing**: `aria-invalid` / error state (border destructive + `focus/ring-destructive`), file input variant, `shadow-xs` on the field.
6. Field stroke is OUTSIDE (adds 2px to visual size); shadcn border is inside the box.
7. Padding right 56 is arbitrary; shadcn px-3 both sides. Padding top/bottom 8 vs shadcn py-1 + fixed h-9.
8. Field fill white; shadcn is transparent (dark: input/30). Bind background.
9. Label texts have no text style (raw Medium 14/20); shadcn Label is `text-sm leading-none font-medium` (ui/label, 14/14). Label-left labels are `#000`.
10. "completed" state name: in shadcn terms this is "filled" (not a real state). Disabled dims the whole stack (fine: label peer-disabled opacity-50); label-left disabled dims only the control.
11. Redundant single-child frames (`default`, component-level gap in label-left). Layer names don't match content (button text layer "Continue" shows "Subscribe").

## API after UXA-18 cleanup

Set `input` 2:285 rebuilt from scratch (6 variants, 320×36). Old 12 variants (Size × State × type) deleted; no instance used them after the swaps.

| Property | Type | Values |
| --- | --- | --- |
| `state` | VARIANT | default (empty), placeholder, filled, focus, invalid, disabled |

Each variant: horizontal auto layout, height spacing/9, px spacing/3, py spacing/1, radius-md, fill base/background, 1px INSIDE stroke, one TEXT `value` (ui/text-sm, FILL, truncates). default/placeholder/filled/disabled: stroke border/input + `shadow/xs`; focus: border/ring + `focus/ring`; invalid: destructive + `focus/ring-destructive`; disabled: layer opacity 50%. Placeholder text is muted-foreground, values base/foreground. No `size`, no label, helper text or button: those are Label / Field / Input Group. Instances swapped (text kept): dialog Name/Username 3118:794, 3118:803; collapsible 13:2159, 13:2183, 13:2207, 13:2215; tab card 6:382, 6:406 (now inside a `field` group with a Label text); popover 13:849, 13:868, 13:875, 13:881 ("label to the left" → a `field` row: Label text 84 wide + input); showcase 13:1589 (placeholder).

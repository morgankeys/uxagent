# textarea

- Page: Primitives (1:22). Component set: `textarea` **8:268** (570×708, vertical auto layout, pad 20, gap 40, dashed #9747ff outline, radius 5).
- shadcn source: `textarea.tsx`.
- Component properties: `label#8:4` BOOLEAN true (→ label TEXT), `helper text#8:7` BOOLEAN true (→ helper TEXT), `type` VARIANT (default, with button; default `default`), `state` VARIANT (Default, disabled; default `Default`).
- No variables bound. Textarea stroke uses paint style `slate/300`; text fills use `slate/400`, `slate/500`; other fills raw.

## Variants (4)

| Variant | id | Size |
| --- | --- | --- |
| type=default, state=Default | 8:266 | 530×126 |
| type=default, state=disabled | 25:1091 | 530×126, opacity 50% |
| type=with button, state=Default | 8:267 | 530×148 |
| type=with button, state=disabled | 25:1098 | 530×148, opacity 50% |

Nested instances: `button` → `type=default, state=Default` (1:72) in 8:267 as **8:264** and in 25:1098 as **25:1104**. Overrides: width FILL (530), primaryAxisSizingMode, label text "Send message" (and textStyleId listed as overridden, value still body-medium).

## Anatomy

```
COMPONENT  V, hug, gap 6 (single child)
└ FRAME "Frame 3"  V, hug, gap 8
  ├ GROUP "Group 2"  530×126 (with button: 530×100)   ← group inside auto layout, children absolutely placed
  │ ├ TEXT "label" "Your message"  style small (Medium 14/14), #000       [label#8:4]
  │ ├ FRAME "textarea"  H, fixed 530×80, pad 8/12/8/12, gap 10, radius 6, fill #fff, stroke slate/300 1 INSIDE
  │ │ └ TEXT placeholder "Type your message here"  subtle 14/20, slate/400, fill width
  │ └ TEXT "helper text"  subtle 14/20, slate/500     [helper text#8:7]   (type=default only)
  └ INSTANCE button (1:72), fill width   (type=with button only)
```
Node ids: 8:266 → Frame 3 8:237, Group 8:236, label 8:229, textarea 8:228, placeholder 8:227, helper 8:232. 25:1091 → 25:1092, 25:1093, 25:1094, 25:1095, 25:1096, 25:1097. 8:267 → 8:258, 8:259, 8:260, 8:261, 8:262, button 8:264 (text I8:264;1:59). 25:1098 → 25:1099, 25:1100, 25:1101, 25:1102, 25:1103, button 25:1104 (text I25:1104;1:59).

## Raw values → tokens

Full list: `textarea.bindings.json` (76 entries).

| Part | Prop | Current | Bound? | Token | Conf. |
| --- | --- | --- | --- | --- | --- |
| textarea frame | fill | #ffffff | raw | Theme/base/background (shadcn transparent) | high |
| textarea frame | stroke | #cbd5e1 1 INSIDE | style slate/300 | Theme/border/input | high |
| textarea frame | radius | 6 | raw | Radius/radius-md | high |
| textarea frame | padding | 8/12/8/12 | raw | Spacing/spacing/2 (T/B), spacing/3 (L/R) | high |
| textarea frame | height | 80 fixed | raw | Spacing/spacing/16 as min height (min-h-16); spacing/20 if 80 kept | medium |
| textarea frame | effect | none | – | Effect shadow/xs | high |
| placeholder | text style / fill | subtle / slate/400 | style | ui/text-sm / muted/muted-foreground | high |
| label | text style / fill | small / #000 | style / raw | ui/label / base/foreground | high |
| helper | text style / fill | subtle / slate/500 | style | ui/text-sm / muted/muted-foreground | high |
| Frame 3 | gap | 8 | raw | Spacing/spacing/2 (textarea + button: grid gap-2) | high |
| component | gap | 6 | raw | LEAVE (single child; flatten) | low |
| textarea frame | gap | 10 | raw | not bound (single child, no effect) | – |
| button instance | text style | body-medium override | style | clear override; main → ui/text-sm-medium | medium |
| disabled | opacity | 0.5 | – | LEAVE (correct) | high |

## Divergences from shadcn

1. Label, textarea and helper are in a **GROUP** inside auto layout: the 6/8 gaps don't apply between them; positions are manual. Replace with a vertical auto-layout stack (gap 1.5 / Field gap-3).
2. Bundles label + description + button; shadcn Textarea is the field only.
3. Height fixed 80; shadcn `min-h-16` (64) with `field-sizing-content`.
4. Missing `shadow-xs`, focus-visible state (border-ring + `focus/ring`), aria-invalid state.
5. `type=with button` has no helper text, but the `helper text` property still exists (does nothing there).
6. Fill white vs transparent; stroke slate-300 (role input: correct token).
7. Text is 14px (desktop `md:text-sm`); fine.
8. Redundant wrappers (component → Frame 3 → Group).

## UXA-21 group 3 (2026-12-12): states

`textarea` 8:268 `state` now has default, filled, focus, invalid, disabled for
`type=default` (7 variants; `type=with button` keeps default and disabled).

| state | How it is drawn |
| --- | --- |
| default | placeholder text `muted/muted-foreground` (kept as it was, so existing instances don't change) |
| filled | value text `base/foreground` |
| focus | `border/ring` stroke + `focus/ring` effect style |
| invalid | `destructive/destructive` stroke + `focus/ring-destructive` |
| disabled | 50% layer opacity (unchanged) |

Not done: the GROUP wrapper, fixed 80 height and `with button` (→ Input Group) are left
as in the audit above. The set was re-gridded (1156 × 824).

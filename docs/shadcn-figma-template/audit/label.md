# label (Components page)

- Component: `label` **21:1142** (single COMPONENT, no variants, no component properties),
  page Components (4:6598), inside showcase frame Label 13:1266. 207×14.
- Also instanced on the Cover (21:1146, text "v1.0.0").
- Header: see `showcase-frame-2.md`. Bindings: `label.bindings.json`.

## shadcn source (new-york-v4 `label.tsx`)

`flex items-center gap-2 text-sm leading-none font-medium select-none`
`group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50`. The demo pairs it with
`<Checkbox id="terms" />` and the text "Accept terms and conditions".

## Anatomy

```
label  COMPONENT  horizontal auto layout, hug×hug, pad 0, gap 8, align center   21:1142
├─ Rectangle 1  RECTANGLE 14×14, fill-sizing FILL/FILL, radius 2, fill #ffffff raw, stroke #e5e7eb raw 1 inside   21:1140
└─ Accept terms and condition  TEXT  hug, text style `small` (Inter Medium 14/14), fill #000000 raw   21:1141
```

No nested instances: the checkbox is a drawn rectangle, not an instance of the
Primitives checkbox.

## Raw values and tokens

| Node | Prop | Current | Bound? | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- |
| 21:1142 | itemSpacing | 8 | no | Spacing/spacing/2 | high | gap-2 |
| 21:1140 | fill | #ffffff | raw | Theme/base/background | medium | checkbox is bg-transparent; better: replace with checkbox instance |
| 21:1140 | stroke | #e5e7eb (gray-200, not slate) | raw | Theme/border/input | high | border-input |
| 21:1140 | strokeWeight | 1 | — | LEAVE | high | |
| 21:1140 | cornerRadius | 2 | no | LEAVE (set 4 raw) | high | checkbox `rounded-[4px]`, contract exception |
| 21:1140 | width / height | 14 | no | Spacing/spacing/4 | medium | size-4 = 16 |
| 21:1140 | effect | none | — | Effect shadow/xs | medium | checkbox shadow-xs |
| 21:1141 | fill | #000000 | raw | Theme/base/foreground | high | |
| 21:1141 | text | small (14/14 Medium) | style | ui/label | high | exact match |

Cover instance 21:1146 overrides characters only.

## Divergences

- **Not a label**: shadcn `Label` is the text only; this component bundles a fake checkbox.
  For the template make `label` text-only (with a `disabled` variant at 50% opacity) and
  build the demo from a checkbox instance + label instance.
- Checkbox drawn 14 px, radius 2, gray-200 border, no shadow, no checked state. shadcn:
  16 px, radius 4, border-input, shadow-xs.
- Copy typo: "Accept terms and condition" (missing "s").
- No disabled state (peer-disabled / group-data-[disabled] opacity-50).
- Text is pure black (#000), not a theme colour.
- Cover instance (21:1146) uses the label as a plain version tag "v1.0.0", so the stray
  checkbox square renders next to it.

## UXA-21 group 3 (2026-12-12): Label primitive

New component set `label` **3164:655** on Primitives (section 06): `state=default`
(3164:651) and `state=disabled` (3164:653, 50% layer opacity). Text `ui/label`,
`base/foreground`, TEXT property `label` (default "Email"), gap `spacing/2`.

This Components-page `label` (21:1142) was rebuilt as the shadcn demo: a checked
`checkbox` instance (its own text hidden) + a `label` instance "Accept terms and
conditions". The Cover's version tag (21:1146) was swapped to the new Label primitive with
"v1.0.0", which removes the stray checkbox square noted above.

# tab card (Primitives)

- Component: `tab card` **6:420** (single COMPONENT), page Primitives (1:22). 400x294.
- Used by: "tabs and content" (13:492, 1).

## What it is in shadcn

The `TabsContent` panel of the shadcn **tabs demo** ("Account" tab): a `Card`
(`flex flex-col gap-6 rounded-xl border bg-card py-6 text-card-foreground shadow-sm`) with
`CardHeader` (`px-6 gap-2`: `CardTitle` `leading-none font-semibold`, `CardDescription`
`text-sm text-muted-foreground`), `CardContent` (`px-6`, demo `grid gap-6`, each field `grid gap-3`
of `Label` + `Input`) and `CardFooter` (`px-6`, `Button` "Save changes"). It is not a primitive of
its own; ideally it is built from the Card component.

## Properties

No variants, no component properties.

## Anatomy

```
tab card  COMPONENT VERTICAL pad 25 gap 25, hug 400x294, radius 6, fill #fff, stroke slate/200 1 inside   6:420
└─ Frame 1  FRAME VERTICAL pad 0 gap 16, hug 350x244                                                       6:418
   ├─ description TEXT 350 fixed / hug, "subtle" 14/20, slate/500                                         6:214
   ├─ Frame 1  FRAME VERTICAL gap 8, hug                                                                   6:417
   │  ├─ input INSTANCE → input/Size=small, State=completed, type=default (6:305)  "Name" / "Pietro Schirano"  6:382 (W fixed 350)
   │  └─ input INSTANCE → same (6:305)  "Username" / "@skirano"                                          6:406 (W fill)
   └─ button INSTANCE → button/type=default, state=Default (1:72)  "Save changed"  127x40                 6:414
```

Inside the input instances (from their main 6:305, not overrides): label TEXT has no text style and
raw #0f172a; field FRAME radius 6, fill #fff, stroke slate/300 1 **outside**, padding 8/56/8/12. The
button main has radius 6, fill slate/900, label body-medium (14/24) white. Those belong to the input
and button audits; no raw-value overrides here except characters.

## Raw values and target tokens

| Node | Layer | Property | Current | Bound today | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 6:420 | tab card | fill | #ffffff | no | Theme/card/card | high | Card bg-card |
| 6:420 | tab card | stroke | #e2e8f0 (style slate/200) | paint style | Theme/border/border | high | Card border |
| 6:420 | tab card | strokeWeight | 1 | no | LEAVE | high | 1px border |
| 6:420 | tab card | cornerRadius | 6 | no | Radius/radius-xl | high | Card rounded-xl = 14 |
| 6:420 | tab card | paddingTop | 25 | no | Spacing/spacing/6 | high | Card py-6 + header/content/footer px-6 = 24 |
| 6:420 | tab card | paddingRight | 25 | no | Spacing/spacing/6 | high | Card py-6 + header/content/footer px-6 = 24 |
| 6:420 | tab card | paddingBottom | 25 | no | Spacing/spacing/6 | high | Card py-6 + header/content/footer px-6 = 24 |
| 6:420 | tab card | paddingLeft | 25 | no | Spacing/spacing/6 | high | Card py-6 + header/content/footer px-6 = 24 |
| 6:420 | tab card | itemSpacing | 25 | no | Spacing/spacing/6 | high | Card gap-6 (single child frame here) |
| 6:420 | tab card | effectStyle | none | no | Effect shadow/sm | high | Card shadow-sm; missing |
| 6:420 | tab card | width | 400 | no | Spacing/spacing/96 | low | tabs demo is max-w-sm = 384; or leave width raw |
| 6:418 | Frame 1 | itemSpacing | 16 | no | Spacing/spacing/6 | medium | header / content / footer are separated by Card gap-6 |
| 6:214 | description | fill | #64748b (style slate/500) | paint style | Theme/muted/muted-foreground | high | CardDescription text-muted-foreground |
| 6:214 | description | textStyle | subtle (Inter Regular 14/20) | text style | Typography/text style ui/text-sm | high | CardDescription text-sm |
| 6:417 | Frame 1 (fields) | itemSpacing | 8 | no | Spacing/spacing/6 | medium | CardContent grid gap-6 between fields in the tabs demo |

15 raw values; confidence: high 12, low 1, medium 2. No node in this component is bound to a variable today.

## Divergences from shadcn (new-york-v4)

1. **No CardTitle**: the header has only the description. Add "Account": `leading-none font-semibold` at the inherited size (16px in the demo). The contract has no base/semibold/leading-none style; propose one (e.g. `ui/card-title`) or use ui/text-base-medium as a stand-in.
2. Radius 6 → rounded-xl (14); padding 25 → 24; gap 25 → 24; no shadow-sm.
3. Inner gaps 16 and 8 should be gap-6 (between header/content/footer, and between fields in the demo's `CardContent grid gap-6`). Label→input inside each field is `gap-3` (12) in the demo; the input main uses 6 (input audit).
4. Button text typo "Save changed" (demo: "Save changes"); button is 40px (old `h-10`), shadcn default button is h-9.
5. Hard-coded Frames named "Frame 1" twice; should be header / content / footer slots, ideally an instance of Card.
6. Inputs: one is fixed width 350, the other FILL; both should FILL.

## After UXA-18 cleanup

The Name and Username inputs (6:382, 6:406) are now \`field\` groups (3133:887, 3133:890): a Label text (ui/label) above an \`input\` state=filled instance, gap spacing/3 (shadcn tabs demo \`grid gap-3\`).

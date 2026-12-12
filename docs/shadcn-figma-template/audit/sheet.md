# sheet

Built for UXA-21 (2026-12-12). All values bound.

- Page: Primitives (1:22), section `07 · Data & overlays` (3155:1045). Component set
  `sheet` **3156:545**.
- shadcn source: `sheet.tsx` (new-york-v4). Parts: Sheet, SheetTrigger, SheetClose,
  SheetOverlay, SheetContent (`side`, `showCloseButton`), SheetHeader, SheetFooter,
  SheetTitle, SheetDescription.
- Showcase: `Sheet` frame **3156:1267** on Components: a 728×560 viewport (3156:1281)
  with an outline "Open" trigger, the overlay (3156:1285) and a right sheet (3156:1286).

## Variants

| Variant | id | Size | Border |
| --- | --- | --- | --- |
| side=right | 3156:437 | 384 (spacing/96) × 640 | left |
| side=left | 3156:464 | 384 × 640 | right |
| side=top | 3156:491 | 640 × hug | bottom |
| side=bottom | 3156:518 | 640 × hug | top |

## Component properties

| Property | Type | Default |
| --- | --- | --- |
| `title#3156:10` | TEXT | Edit profile |
| `description text#3156:15` | TEXT | Make changes to your profile here. Click save when you're done. |
| `description#3156:20` | BOOLEAN | true |
| `showCloseButton#3156:25` | BOOLEAN | true (shadcn's prop name) |
| `body#3156:8` | SLOT | two `field` instances (Name, Username), filled |
| `footer#3156:9` | SLOT | default "Save changes" + outline "Close", full width |

## Anatomy

```
side=…  COMPONENT  vertical, gap spacing/4, fill base/background, effect shadow/lg,
│       1px INSIDE border/border on the inner edge only
├ header  FRAME  vertical, fill, p spacing/4, gap spacing/1_5
│ ├ title  TEXT  ui/text-base-semibold, base/foreground
│ └ description  TEXT  ui/text-sm, muted/muted-foreground
├ body  SLOT  vertical, fill (grows on left/right), px spacing/4, gap spacing/6
├ footer  SLOT  vertical, fill × hug, p spacing/4, gap spacing/2  (mt-auto)
└ close  INSTANCE icon/x 16 (spacing/4), base/foreground, 70% layer opacity,
         absolute top 16 / right 16
```

Overlay (showcase): RECTANGLE filling the viewport, `Tailwind/color/black` at 50% paint
opacity (`bg-black/50`), the published fixed colour from the token contract.

## Divergence vs shadcn

- Title is `font-semibold` at the inherited 16px: `ui/text-base-semibold` (added in
  UXA-21 group 3, approved by Morgan).
- Width is `w-3/4 sm:max-w-sm`; Figma uses the `sm` max (384). Height 640 and the top/bottom
  width 640 are arbitrary (full viewport in code).
- Close button focus ring and `data-[state=open]:bg-secondary` are not modelled.
- Slide animations are code-only.
- The sheet-demo body is `grid flex-1 auto-rows-min gap-6 px-4`; the fields are `field`
  instances (vertical, no description) with filled inputs.

## Exceptions

None raw. Light and Dark checked.

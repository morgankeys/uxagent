# Hover Card (Components page showcase)

Showcase frame: `Hover Card` 13:1246 (header: showcase-frame.md; its description is one
line, so the header is 112 high). Example: main COMPONENT `hover card` **4:462** (parent:
the showcase frame, page Components 4:6598), 320×118. Not a set, no variants, no
component properties, empty description. Bindings: `hover-card.bindings.json`.

## Instances it uses

None. Everything is drawn in place: the avatar is a black ELLIPSE, the calendar icon is
a hand-drawn FRAME with 10 vectors (not `icon/calendar` 4:4953 from the Icons page, not the
Primitives `avatar` set 8:297).

## Anatomy

```
hover card  COMPONENT 4:462  horizontal, hug×hug 320×118, pad 17 all, gap 16, fill #ffffff raw,
│   stroke #e5e7eb (gray-200) 1px INSIDE, radius 6, effect DROP_SHADOW 0,4 blur 4 #aeaeae 25% (raw)
├─ Ellipse 1  ELLIPSE 4:444  40×40, fill #000000 raw                       ← Avatar
└─ Frame 7  FRAME 4:448  vertical, hug (230×84), gap 4                      ← space-y-1
   ├─ @nextjs  TEXT 4:445  raw Inter Semi Bold 14/20, fill #0f172a raw         ← h4 text-sm font-semibold
   ├─ bio  TEXT 4:446  fill-width, raw Inter Regular 14/20, #0f172a raw        ← p text-sm
   └─ Frame 2  FRAME 4:460  horizontal, fill-width, gap 4, counter CENTER
      ├─ calendar  FRAME 4:449  16×16, fill hidden → Vector 4:450…4:459 stroke #64748b raw w1.333
      └─ Joined December 2021  TEXT 4:447  raw Inter Regular 12/16, #64748b raw   ← text-xs text-muted-foreground
```

## Raw values and tokens

| Node | Prop | Current | Bound | Token | Conf. |
| --- | --- | --- | --- | --- | --- |
| 4:462 | fill | #ffffff | no | Theme/popover/popover | high |
| 4:462 | stroke | #e5e7eb inside 1px | no | Theme/border/border | high |
| 4:462 | radius | 6 | no | Radius/radius-md | high |
| 4:462 | padding ×4 | 17 | no | Spacing/spacing/4 (`p-4`; 17 compensates for the stroke) | high |
| 4:462 | gap | 16 | no | Spacing/spacing/4 (`gap-4`) | high |
| 4:462 | effect | raw drop shadow | no | Effect shadow/md | high |
| 4:462 | width | 320 | — | Spacing/spacing/80 (demo `w-80`) | high |
| 4:444 | fill | #000000 | no | replace with Avatar instance (fallback bg = muted/muted) | medium |
| 4:448 | gap | 4 | no | Spacing/spacing/1 | high |
| 4:445 | fill / text | #0f172a / raw SemiBold 14/20 | no | popover-foreground / ui/text-sm-semibold | high |
| 4:446 | fill / text | #0f172a / raw Regular 14/20 | no | popover-foreground / ui/text-sm | high |
| 4:460 | gap | 4 | no | Spacing/spacing/1 | medium |
| 4:450–4:459 | stroke | #64748b w1.333 | no | muted/muted-foreground (after swapping to icon/calendar); weight LEAVE | medium |
| 4:447 | fill / text | #64748b / raw Regular 12/16 | no | muted/muted-foreground / ui/text-xs | high |

## Divergences vs shadcn `hover-card.tsx` (new-york-v4)

- **Content**: shadcn `w-64 rounded-md border bg-popover p-4 text-popover-foreground
  shadow-md`. Figma: width 320 (demo overrides to `w-80` ✓), padding 17 (should be 16),
  radius 6 (→ 8), border gray-200 (a stray palette, not slate or neutral), raw grey
  shadow (#aeaeae 25%, blur 4) instead of `shadow-md`.
- **Avatar** is a black circle, not an Avatar instance with image/fallback ("VC").
- **Icon** is a detached drawing; the current v4 demo shows "Joined December 2021" as
  `text-xs text-muted-foreground` without a calendar icon (older demos had CalendarIcon
  `mr-2 h-4 w-4 opacity-70`). Either drop it or use an `icon/calendar` instance.
- **Raw type** everywhere; no text styles.
- **Trigger missing**: demo trigger is `Button variant="link"` "@nextjs".
- **Side/align offsets and animations** not representable; fine.
- **No component properties** (handle, bio, joined date, avatar swap).

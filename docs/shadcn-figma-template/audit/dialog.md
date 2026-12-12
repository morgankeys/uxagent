# Dialog (Components page showcase)

Showcase frame: `Dialog` 13:1154 (header: showcase-frame.md). Example: main COMPONENT
`dialog` **4:329** (parent: the showcase frame, page Components 4:6598), 425×316. Not a set,
no variants, no component properties, empty description. Bindings: `dialog.bindings.json`.

## Instances it uses

| Instance | Main | Main id | Overrides |
| --- | --- | --- | --- |
| 4:328 input/small ("Email") | `input/small` | **4:324 — orphaned**: no parent, not on any page (deleted main kept alive by its instances) | none |
| 4:325 input/small ("@peduarte") | `input/small` | 4:324 (orphan) | width/height (279×36), characters |
| 3:305 button ("Save changes") | button / type=default, state=Default | 1:72 (set `button` 1:85, Primitives) | width/height (126×40), characters |

The orphan main 4:324 is a single field: horizontal, pad 8/12, radius 6, fill #ffffff,
stroke #cbd5e1, text raw Inter Regular 14/20 #0f172a. It is not the Primitives `input`
set (2:285). Swap both instances to `input` Size=small / State=completed (6:305) or a plain
field variant, so the dialog follows the real input.

## Anatomy

```
dialog  COMPONENT 4:329  vertical, hug×hug, pad 24 all, gap 16, fill #ffffff raw, stroke #cbd5e1 raw 1px INSIDE, radius 8, no effect
└─ Frame 2  FRAME 4:327  vertical, hug, gap 32           ← extra wrapper (shadcn: header/body/footer are direct children, gap-4)
   ├─ Content  FRAME 3:300  vertical, gap 8                ← DialogHeader
   │  ├─ Title  TEXT 3:301  "Edit profile"  style `large` (18/28 semibold), fill slate/900 style
   │  └─ description  TEXT 3:302  fill-width, style `subtle` 14/20, fill #64748b raw
   ├─ inputs  FRAME 4:314  vertical, fill-width, gap 16   ← body
   │  ├─ Frame 2  FRAME 4:316  horizontal, gap 16, counter CENTER
   │  │  ├─ Name  TEXT 4:315  82 wide, right-aligned, style `small` (14/14 medium), fill #000000 raw
   │  │  └─ input/small  INSTANCE 4:328  fill-width 279×36
   │  └─ Frame 2  FRAME 4:319  (same) Username 4:318 + input/small 4:325
   └─ button section  FRAME 3:303  horizontal, fill-width, gap 8, align right   ← DialogFooter
      └─ button  INSTANCE 3:305  default "Save changes"
```

## Raw values (main 4:329 and overrides)

| Node | Prop | Current | Bound | Token | Conf. |
| --- | --- | --- | --- | --- | --- |
| 4:329 | fill | #ffffff | no | Theme/base/background (`bg-background`) | high |
| 4:329 | stroke | #cbd5e1, 1px inside | no | Theme/border/border | high |
| 4:329 | radius | 8 | no | Radius/radius-lg (10) | high |
| 4:329 | padding ×4 | 24 | no | Spacing/spacing/6 | high |
| 4:329 | gap | 16 | no | Spacing/spacing/4 | high |
| 4:329 | effect | none | — | add Effect shadow/lg | high |
| 4:329 | width | 425 | — | LEAVE (demo `sm:max-w-[425px]`) | high |
| 4:327 | gap | 32 | no | remove wrapper; else spacing/4 | medium |
| 3:300 | gap | 8 | no | Spacing/spacing/2 (`gap-2`) | high |
| 3:301 | fill | #0f172a | style slate/900 | Theme/base/foreground | high |
| 3:301 | text | `large` 18/28 | style | prose/large (shadcn 18/18 leading-none: no such style) | medium |
| 3:302 | fill | #64748b | no | Theme/muted/muted-foreground | high |
| 3:302 | text | `subtle` | style | ui/text-sm | high |
| 4:314 | gap | 16 | no | Spacing/spacing/4 | high |
| 4:316, 4:319 | gap | 16 | no | Spacing/spacing/3 (v4 demo `gap-3`, label above input) | medium |
| 4:315, 4:318 | fill | #000000 | no | Theme/base/foreground | high |
| 4:315, 4:318 | text | `small` 14/14 medium | style | ui/label | high |
| 4:325 | size | 279×36 override | — | LEAVE; reset after swap | high |
| 4:328 (via orphan main) | fill / stroke / radius / text | #ffffff / #cbd5e1 / 6 / raw 14/20 | no | background (shadcn transparent) / border/input / radius-md / ui/text-sm — fix by swapping, not binding | low |
| 3:303 | gap | 8 | no | Spacing/spacing/2 | high |
| 3:305 | size | 126×40 override | — | LEAVE; reset to hug | high |

## Divergences vs shadcn `dialog.tsx` (new-york-v4)

- **Close button missing**: `DialogContent` renders an X (`absolute top-4 right-4
  rounded-xs opacity-70`, XIcon size-4, `showCloseButton` defaults true). Add an absolute
  `icon/x` instance (16px, at 16/16 from the top right, 70% opacity, focus ring) behind a
  boolean property.
- **Overlay missing**: `DialogOverlay` `bg-black/50` (Tailwind/color/black at 50%).
- **No shadow**: `shadow-lg`. **Radius** 8 vs `rounded-lg` (10). **Border** slate-300 vs
  `--border`.
- **Header** gap 8 ✓ (`gap-2`); title should be `leading-none` (18/18), Figma 18/28.
- **Footer** `flex-col-reverse gap-2 sm:flex-row sm:justify-end` ✓ (desktop). v4 adds a
  `showCloseButton` footer option that renders an outline "Close" button; the v4 demo
  footer has "Cancel" (outline) + "Save changes".
- **Body layout**: old demo (4-col grid, right-aligned labels). The v4 demo stacks
  `Label` over `Input` in `grid gap-3`, rows in `grid gap-4`, and wraps everything in a
  `<form>`; Figma is horizontal rows with fixed 82px labels.
- **Extra wrapper** `Frame 2` (gap 32) between content and its children: shadcn spaces
  header/body/footer with the content's `gap-4` (16). Visual gap here is 32.
- **Orphaned input main** 4:324 (see above): detached from the design system; values
  hard-coded (h36, slate-300, white fill, no shadow-xs).
- **Input value** in the first field reads "Email" (placeholder copy) instead of
  "Pedro Duarte".
- **Button** height 40 vs `h-9`.
- **No component properties** (title, description, show close button, body slot).
- Labels are #000000 (not even slate-900).

## After UXA-18 cleanup

Name and Username (3118:794, 3118:803) are \`input\` state=filled instances, values kept.

## UXA-21 group 3 (2026-12-12): Dialog parts

New components in section `07 · Data & overlays` on Primitives, all values bound:

| Part | Node | API |
| --- | --- | --- |
| dialog header | 3179:836 | vertical, gap `spacing/2`; TEXT `title` (`prose/large`), TEXT `description text` + BOOLEAN `description` (`ui/text-sm`, `muted/muted-foreground`) |
| dialog footer | 3179:839 | horizontal, gap `spacing/2`, right-aligned (`sm:justify-end`); slot `actions` (outline Cancel + default Save changes); BOOLEAN `showCloseButton` (false) adds an outline "Close" button last |
| dialog content | 3179:850 | 512 wide (`sm:max-w-lg`, no Spacing variable), `p spacing/6`, gap `spacing/4`, `base/background`, `border/border`, `radius-lg`, `shadow/lg`; header instance, slot `body` (two `field` instances), footer instance; BOOLEAN `showCloseButton` (true) shows the X (16, 70% layer opacity, top 16 / right 16) |

The showcase 13:1154 now shows a 728×560 viewport (3179:1867): an outline "Open Dialog"
trigger, the overlay (`Tailwind/color/black` at 50%, the allowed exception) and a
`dialog content` instance centred. The old `dialog` 4:329 had no instances; it was moved
to section 07 and renamed `dialog (old, superseded)`, not deleted.

Not modelled: the mobile layout (centred header text, stacked reversed footer), the close
button's focus ring and open-state background, animations.

# Alert Dialog (Components page showcase)

Showcase frame: `Alert Dialog` 13:1026 (header: showcase-frame.md). Example: main
COMPONENT `alter dialog` **1:78** (typo for "alert dialog"; parent is the showcase frame on
page Components 4:6598), 512×180. Not a set; no variants; no component properties; empty
description. Bindings: `alert-dialog.bindings.json`.

## Primitives it instances

| Instance | Main | Main id | Props | Overrides |
| --- | --- | --- | --- | --- |
| 1:76 button ("Cancel") | button / type=outline, state=Default | 1:73 (set `button` 1:85, Primitives) | type=outline, state=Default | none |
| 1:77 button ("Continue") | button / type=default, state=Default | 1:72 (set 1:85) | type=default, state=Default | none |

## Anatomy

```
alter dialog  COMPONENT 1:78  vertical, hug×hug (512 wide), pad 24 all, gap 16, fill #ffffff (raw),
│   stroke #cbd5e1 (slate-300, raw) 1px INSIDE, radius 6, no effects
├─ Content  FRAME 1:58  vertical, hug×hug (464×76), gap 8          ← AlertDialogHeader
│  ├─ Title  TEXT 1:56  "Are you sure absolutely sure?"  style `large` (Inter Semi Bold 18/28), fill #0f172a raw
│  └─ <description>  TEXT 1:57  fill-width, style `subtle` (14/20), fill #64748b raw
└─ button section  FRAME 1:74  horizontal, fill-width×hug, gap 8, primary MAX (right), counter CENTER   ← AlertDialogFooter
   ├─ button 1:76  INSTANCE outline "Cancel"  79×40 (pad 8/16, gap 10, radius 6, fill #ffffff, stroke slate/200, text body-medium #0f172a)
   └─ button 1:77  INSTANCE default "Continue" 93×40 (fill slate/900, text body-medium #ffffff)
```

## Raw values (main 1:78)

| Node | Prop | Current | Bound | Token | Conf. |
| --- | --- | --- | --- | --- | --- |
| 1:78 | fill | #ffffff | no | Theme/base/background (`bg-background`) | high |
| 1:78 | stroke | #cbd5e1 inside, 1px | no | Theme/border/border (weight LEAVE) | high |
| 1:78 | radius | 6 | no | Radius/radius-lg (`rounded-lg`) | high |
| 1:78 | padding ×4 | 24 | no | Spacing/spacing/6 (`p-6`) | high |
| 1:78 | gap | 16 | no | Spacing/spacing/4 (`gap-4`) | high |
| 1:78 | effect | none | — | add Effect shadow/lg | high |
| 1:78 | width | 512 | — | LEAVE (`sm:max-w-lg` = 32rem, off the spacing scale) | high |
| 1:58 | gap | 8 | no | Spacing/spacing/1_5 (`gap-1.5`) | high |
| 1:56 | fill | #0f172a | no | Theme/base/foreground | high |
| 1:56 | text | `large` 18/28 semibold | style | prose/large | high |
| 1:57 | fill | #64748b | no | Theme/muted/muted-foreground | high |
| 1:57 | text | `subtle` 14/20 | style | ui/text-sm | high |
| 1:74 | gap | 8 | no | Spacing/spacing/2 (`gap-2`) | high |

Note on fill: the contract's mapping table suggests card/card for dialogs, but shadcn
v4 `AlertDialogContent` uses `bg-background`, so base/background is used here.

Button instance values (fill, stroke, 40px height, radius 6, 14/24 label) come from the
button mains and belong to the Primitives button audit (shadcn: h-9, rounded-md, outline
has shadow-xs and border = border/border, default = primary/primary-foreground).

## Divergences vs shadcn `alert-dialog.tsx` (new-york-v4)

- **Overlay missing**: `AlertDialogOverlay` is `fixed inset-0 bg-black/50`. Add an
  optional overlay frame (Tailwind/color/black at 50% paint opacity) or a separate
  "alert dialog / with overlay" example.
- **No shadow**: content is `shadow-lg`.
- **Radius** 6 vs `rounded-lg` (10). **Border colour** slate-300 vs `--border`.
- **Header gap** 8 vs `gap-1.5` (6). Header is `text-center` on mobile and
  `sm:text-left`; Figma shows the desktop layout only (fine).
- **Footer**: shadcn is `flex-col-reverse` on mobile, `sm:flex-row sm:justify-end gap-2`
  ✓ for desktop.
- **Sizes**: v4 has `size="default" | "sm"` (`data-[size=sm]:max-w-xs`, footer becomes a
  2-col grid). Figma has only the default size; no `size` variant.
- **Media slot** (`AlertDialogMedia`: size-16 rounded-md bg-muted, icon size-8) is missing.
- **Buttons** are 40 high (shadcn `h-9` = 36); `AlertDialogAction`/`Cancel` accept
  `variant`/`size`, so a destructive action example could be shown.
- **Title** text uses `large` with raw (unstyled) slate fill; description fill is raw.
- **No component properties** for title/description text or the button labels.
- **Name**: `alter dialog` → `alert dialog`. Lives on the Components page as a main
  component rather than on Primitives like other building blocks.

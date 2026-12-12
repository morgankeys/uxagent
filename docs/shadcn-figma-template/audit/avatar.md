# avatar

- Page: Primitives (1:22). Component set: `avatar` **8:297** (144×80, no auto layout on the set, dashed #9747ff outline, radius 5).
- shadcn source: `avatar.tsx` (Avatar root `size-8` rounded-full overflow-hidden, sizes sm 24 / default 32 / lg 40; AvatarImage aspect-square size-full; AvatarFallback bg-muted text-sm text-muted-foreground (sm: text-xs); AvatarBadge; AvatarGroup `-space-x-2` with ring-2 ring-background; AvatarGroupCount).
- Component properties: `type` VARIANT (avatar image, avatar initials; default `avatar initials`). No TEXT property for the initials, no image swap.
- No variables. Fallback fill uses paint style slate/200; text slate/900 style.

## Variants (2)

| Variant | id | Size |
| --- | --- | --- |
| type=avatar initials | 8:295 | 40×40 |
| type=avatar image | 8:296 | 40×40 |

## Anatomy

```
type=avatar initials (8:295)  no auto layout, 40×40, no clip
├ ELLIPSE "Ellipse 1" 8:289  40×40, fill slate/200
└ TEXT "CN" 8:290  24×28, style p (Regular 16/28), slate/900 — manually centred

type=avatar image (8:296)  no auto layout
└ ELLIPSE "Ellipse 1" 8:293  40×40, IMAGE fill
```

## Raw values → tokens

Full list: `avatar.bindings.json` (12 entries).

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 8:295, 8:296 | width/height | 40 | Spacing/spacing/8 (default size-8); 40 = lg (spacing/10) | medium |
| 8:295, 8:296 | radius | (ellipse) | Radius/radius-full on a rebuilt frame | high |
| 8:289 | fill | #e2e8f0 slate/200 style | Theme/muted/muted | high |
| 8:290 | text style | p (16/28) | ui/text-sm (sm: ui/text-xs) | high |
| 8:290 | fill | #0f172a slate/900 style | Theme/muted/muted-foreground | medium (visual change: grey initials) |
| 8:293 | fill | IMAGE | LEAVE | high |

## Divergences from shadcn

1. Size is 40 (shadcn `lg`); default is now 32 and there is a `size` prop (sm 24, default 32, lg 40). Add a `size` variant.
2. Built from ELLIPSE with a free-floating text; should be a frame (radius-full, clip, auto layout centre) with image fill or fallback child, so size and radius bind.
3. Fallback: bg slate-200 (→ muted), text 16px dark; shadcn text-sm muted-foreground.
4. Missing AvatarBadge, AvatarGroup (overlap -8 with 2px background ring), AvatarGroupCount.
5. No TEXT property for initials.

## API after UXA-18 cleanup

`avatar` 8:297: `type` = fallback (was avatar initials, AvatarFallback), image (was avatar image, AvatarImage). Part selector, not a code prop; `size` not added (P2).

## UXA-21 group 3 (2026-12-12): shape

New variant property `shape`: `circle` (8:295, 8:296) and `rounded-lg` (3164:659 fallback,
3164:663 image). The rounded variants clip to `radius-lg`; the ellipse is replaced by a
rectangle `shape` bound to `radius-lg`. shadcn has no shape prop: sidebar-07 and the
avatar demo pass `rounded-lg` as a className. The sidebar footer avatar now uses it. The
Avatar showcase shows circle image, rounded-lg image and fallback. Sizes sm/lg, badge and
group are still missing (P2).

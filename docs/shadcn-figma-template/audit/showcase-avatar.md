# Avatar showcase

Showcase frame: `Avatar` 13:1051 (header: showcase-frame.md). No component of its own.
Example: INSTANCE `avatar` **13:1603**, 40×40, of `avatar / type=avatar image` **8:296**
(set `avatar` 8:297, Primitives). Props: `type` = avatar image. Overrides: none. Bindings:
`showcase-avatar.bindings.json` (no raw overrides to bind; one LEAVE note).

## Anatomy

```
avatar  INSTANCE 13:1603  40×40, no auto layout, no fill, no radius on the instance
└─ Ellipse 1  ELLIPSE I13:1603;8:293  40×40, IMAGE fill (circle by geometry, not by radius)
```

Set `avatar` 8:297 variants: `type=avatar initials` (8:295, default), `type=avatar image`
(8:296). No size property.

## Raw values

None overridden on the instance. The main's values (ellipse 40×40, image fill; initials
variant fill/text) belong to the Primitives avatar audit. shadcn targets: root
`size-8` (32) `rounded-full` → Radius/radius-full; fallback `bg-muted text-sm
text-muted-foreground` (sm size: text-xs); badge `bg-primary text-primary-foreground ring-2
ring-background`.

## Divergences vs shadcn `avatar.tsx` (new-york-v4)

- **Size**: 40 here; shadcn default is `size-8` (32), with `data-[size=sm]` 24 and
  `data-[size=lg]` 40. No `size` variant in Figma (sm/default/lg).
- **Shape**: an ELLIPSE with an image fill instead of a frame with `radius-full` and
  clip; a frame lets radius bind to Radius/radius-full and lets the image/fallback swap.
- **Missing parts**: `AvatarBadge` (status dot, sizes 2/2.5/3), `AvatarGroup`
  (`-space-x-2`, `ring-2 ring-background`), `AvatarGroupCount` (`bg-muted` "+3").
  The v4 demo shows a single avatar, a rounded-lg avatar, and a group of three.
- **Showcase** shows only the image variant; the initials fallback (`CN`) is not shown.

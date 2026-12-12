# sonner

Built for UXA-21 (2026-12-12). All values bound except the library's toast width.

- Page: Primitives (1:22), section `07 · Data & overlays` (3155:1045). Component set
  `sonner` **3157:549**.
- shadcn source: `sonner.tsx` (new-york-v4): `Toaster` wraps the `sonner` library and
  sets `--normal-bg: var(--popover)`, `--normal-text: var(--popover-foreground)`,
  `--normal-border: var(--border)`, `--border-radius: var(--radius)`, with Lucide icons
  per type.
- Showcase: `Sonner` frame **3157:1299** on Components: one toast per type, the default
  one with description and an "Undo" action (`sonner-demo` and `sonner-types`).

## Variants (`type`, sonner's toast types)

| Variant | id | Icon |
| --- | --- | --- |
| type=default | 3157:493 | none |
| type=success | 3157:502 | icon/check-circle (CircleCheckIcon) |
| type=info | 3157:511 | icon/info |
| type=warning | 3157:521 | icon/alert-triangle (TriangleAlertIcon) |
| type=error | 3157:531 | icon/x-octagon (OctagonXIcon) |
| type=loading | 3157:541 | icon/loader-2 (spins in code) |

## Component properties

| Property | Type | Default |
| --- | --- | --- |
| `title#3157:0` | TEXT | Event has been created |
| `description text#3157:7` | TEXT | Sunday, December 03, 2023 at 9:00 AM |
| `description#3157:14` | BOOLEAN | true |
| `action#3157:21` | BOOLEAN | false |
| `action label#3157:28` | TEXT | Undo |

## Anatomy and bindings

```
type=…  COMPONENT  horizontal, 356 × hug, p spacing/4, gap spacing/1_5, align center,
│       radius Radius/radius (10), fill popover/popover, stroke border/border, shadow/lg
├ icon  INSTANCE 16 (spacing/4), popover/popover-foreground
├ content  FRAME  vertical, fill, gap spacing/0_5
│ ├ title  TEXT  ui/text-sm-medium, popover/popover-foreground
│ └ description  TEXT  ui/text-sm, muted/muted-foreground
└ action  FRAME  h spacing/6, px spacing/2, radius-sm, fill popover/popover-foreground
  └ label  TEXT  ui/text-xs-medium, popover/popover
```

## Divergence vs shadcn / sonner

- **Width 356** is sonner's `--width`; there is no Spacing variable for it (raw, like
  the dialog's 425 demo width).
- Sonner's text is 13px (title 500, description 400); `ui/text-sm` (14) is used.
- Sonner's description colour is its own grey, not a theme token; `muted-foreground` is
  used.
- Sonner's shadow is `0 4px 12px rgb(0 0 0 / 0.1)`; `shadow/lg` is the closest style.
- The action button radius is 4px in sonner; `radius-sm` (6) is used. The cancel button
  and close button, rich colours, stacking and positions are not modelled.
- The icon is fixed per type (no swap property), because one swap property is shared by
  all variants.

## Exceptions

- Toast width 356 (library constant).

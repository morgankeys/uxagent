# badge

Built for UXA-21 (2026-12-12). All values bound.

- Page: Primitives (1:22), section `05 · Display & feedback` (3148:398). Component set
  `badge` **3150:486** (312×292).
- shadcn source: `badge.tsx` (new-york-v4, cva).
- Showcase: `Badge` frame **3150:943** on Components.

## Variants (18)

`variant` = default, secondary, destructive, outline, ghost, link × `state` = default,
focus, invalid. Rows are variants, columns states.

| variant | default | focus | invalid |
| --- | --- | --- | --- |
| default | 3150:396 | 3150:401 | 3150:406 |
| secondary | 3150:411 | 3150:416 | 3150:421 |
| destructive | 3150:426 | 3150:431 | 3150:436 |
| outline | 3150:441 | 3150:446 | 3150:451 |
| ghost | 3150:456 | 3150:461 | 3150:466 |
| link | 3150:471 | 3150:476 | 3150:481 |

## Component properties

| Property | Type | Default |
| --- | --- | --- |
| `label#3150:0` | TEXT | Badge |
| `icon start#3150:19` | BOOLEAN | false |
| `icon#3150:38` | INSTANCE_SWAP | icon/check-circle (4:4964) |

## Anatomy (every variant)

```
variant=…, state=…  COMPONENT  horizontal, hug, px spacing/2, py spacing/0_5, gap spacing/1,
│                   radius-full, 1px INSIDE stroke (included in layout → 22px tall), clip
├ icon  INSTANCE icon/check-circle, 12×12 (spacing/3), hidden by default, stroke = text token
└ label TEXT  ui/text-xs-medium
```

## Bindings

| variant | fill | text + icon | border (state=default) |
| --- | --- | --- | --- |
| default | primary/primary | primary/primary-foreground | border/border @0% (`border-transparent`) |
| secondary | secondary/secondary | secondary/secondary-foreground | border/border @0% |
| destructive | destructive/destructive | destructive/destructive-foreground | border/border @0% |
| outline | none | base/foreground | border/border |
| ghost | none | base/foreground | border/border @0% |
| link | none | primary/primary | border/border @0% |

States: focus = stroke `border/ring` + effect `focus/ring` (destructive: `focus/ring-destructive`,
as `focus-visible:ring-destructive/20`); invalid = stroke `destructive/destructive` + effect
`focus/ring-destructive`.

## Divergence vs shadcn

- `text-white` on destructive follows the theme (`destructive-foreground`), as decided for
  the button (2026-12-11). `dark:bg-destructive/60` can't be modelled per mode, so the Dark
  destructive badge (red-400 + neutral-50 text) has lower contrast than the browser.
- Hover exists only when the badge is rendered as a link (`[a&]:hover:…`); not modelled.
- `dark:aria-invalid:ring-destructive/40` is not modelled (one ring style for both modes).
- Transparent borders are a `border/border` paint at 0% opacity (stroke kept so the focus
  and invalid states only change the colour).
- Count pills in the showcase (`8`, `99`, `20+`) override padding L/R to spacing/1; code
  uses `h-5 min-w-5 rounded-full px-1 font-mono tabular-nums` (mono font not applied).

## Exceptions

None raw. Light and Dark checked.

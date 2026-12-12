# alert

Built for UXA-21 (2026-12-12). All values bound.

- Page: Primitives (1:22), section `05 · Display & feedback` (3148:398). Component set
  `alert` **3150:503**.
- shadcn source: `alert.tsx` (new-york-v4, cva). Parts: Alert, AlertTitle, AlertDescription.
- Showcase: `Alert` frame **3150:896** on Components (the three `alert-demo` alerts).

## Variants

| Variant | id |
| --- | --- |
| variant=default | 3150:487 |
| variant=destructive | 3150:495 |

## Component properties

| Property | Type | Default |
| --- | --- | --- |
| `show icon#3150:57` | BOOLEAN | true |
| `icon#3150:60` | INSTANCE_SWAP | icon/alert-circle (4:4822) |
| `title#3150:63` | TEXT | Alert title |
| `description text#3150:66` | TEXT | Alert description. |
| `description#3150:69` | BOOLEAN | true |

## Anatomy

```
variant=…  COMPONENT  horizontal, 384 (spacing/96) × hug, px spacing/4, py spacing/3,
│          gap spacing/3, align top, radius-lg, fill card/card, stroke border/border INSIDE
├ icon  FRAME  vertical, pt spacing/0_5 (`translate-y-0.5`)
│ └ icon  INSTANCE 16×16 (spacing/4), stroke = title colour
└ content  FRAME  vertical, fill, gap spacing/0_5
  ├ title  TEXT  ui/text-sm-medium, one line (truncate, `line-clamp-1`)
  └ description  TEXT  ui/text-sm
```

## Bindings

| Node | default | destructive |
| --- | --- | --- |
| root fill / stroke | card/card / border/border | card/card / border/border |
| title, icon | card/card-foreground | destructive/destructive |
| description | muted/muted-foreground | destructive/destructive at 90% paint opacity (`text-destructive/90`) |

## Divergence vs shadcn

- Code is `w-full`; Figma fixes 384 (spacing/96). The demo uses `max-w-xl` (576), which has
  no spacing variable; resize instances as needed.
- `tracking-tight` on the title is not applied (`ui/text-sm-medium` has 0 tracking).
- Description `[&_p]:leading-relaxed` (14/22.75) uses `ui/text-sm` (14/20).
- The icon swap is one property for both variants (default alert-circle). The demo's
  default alert uses CheckCircle2 (`icon/check-circle-2`), set on the showcase instance.
- Without an icon the grid column collapses to 0; in Figma the hidden icon frame drops out
  of auto layout, same result.

## Exceptions

None raw. Light and Dark checked.

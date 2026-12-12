# card

Built for UXA-21 (2026-12-12). Bindings: none to apply; everything below is already bound.

- Page: Primitives (1:22), section `05 · Display & feedback` (3148:398). Component `card`
  **3149:392** (not a set: shadcn Card has no variants), 384×hug.
- shadcn source: `card.tsx` (new-york-v4). Parts: Card, CardHeader, CardTitle,
  CardDescription, CardAction, CardContent, CardFooter.
- Showcase: `Card` frame **3150:1051** on Components (4:6598), example = `card` instance
  3150:1065 laid out as the `login-01` block.

## Component properties

| Property | Type | Default | Drives |
| --- | --- | --- | --- |
| `title#3149:3` | TEXT | Card Title | title 3149:395 |
| `description text#3149:4` | TEXT | Card Description | description 3149:396 |
| `header#3149:5` | BOOLEAN | true | header 3149:393 (CardHeader) |
| `description#3149:6` | BOOLEAN | true | description 3149:396 |
| `action#3149:0` | SLOT | link Button "Action" | action 3149:397 (CardAction) |
| `content#3149:1` | SLOT | text "Card content goes here." | content 3149:401 (CardContent) |
| `footer#3149:2` | SLOT | default Button "Save" | footer 3149:403 (CardFooter) |
| `show action#3149:7`, `show content#3149:8`, `show footer#3149:9` | BOOLEAN | true | visibility of the three slots |

Slots take any content in an instance (drop or append children); they are Figma's native
`SLOT` nodes, not instance swaps.

Nested instances: `button` variant=link 1:92 (3149:398, in the action slot), `button`
variant=default 1:72 (3149:404, in the footer slot).

## Anatomy

```
card  COMPONENT 3149:392  vertical, 384 (spacing/96) × hug, py spacing/6, gap spacing/6,
│                         radius-xl, fill card/card, stroke border/border 1 INSIDE
│                         (strokes included in layout), effect shadow/sm
├ header  FRAME 3149:393  horizontal, fill × hug, px spacing/6, gap spacing/2, align top
│ ├ title + description  FRAME 3149:394  vertical, fill, gap spacing/2
│ │ ├ title  TEXT 3149:395  ui/text-base-medium, card/card-foreground
│ │ └ description  TEXT 3149:396  ui/text-sm, muted/muted-foreground
│ └ action  SLOT 3149:397  horizontal, hug
│   └ button (link) INSTANCE 3149:398
├ content  SLOT 3149:401  vertical, fill × hug, px spacing/6, gap spacing/4
│ └ placeholder  TEXT 3149:402  ui/text-sm, card/card-foreground
└ footer  SLOT 3149:403  horizontal, fill × hug, px spacing/6, gap spacing/2, align center
  └ button (default) INSTANCE 3149:404
```

## Bindings

| Node | Prop | Token | shadcn class |
| --- | --- | --- | --- |
| 3149:392 | fill / stroke | card/card / border/border | `bg-card border` |
| 3149:392 | radius | Radius/radius-xl (14) | `rounded-xl` |
| 3149:392 | padding T/B, gap | spacing/6, spacing/6 | `py-6 gap-6` |
| 3149:392 | width | spacing/96 (384) | `max-w-sm` in login-01 (code: `w-full`) |
| 3149:392 | effect | shadow/sm | `shadow-sm` |
| 3149:393, 3149:401, 3149:403 | padding L/R | spacing/6 | `px-6` |
| 3149:393, 3149:394 | gap | spacing/2 | `gap-2` |
| 3149:395 | text / fill | ui/text-base-medium / card/card-foreground | `leading-none font-semibold` |
| 3149:396 | text / fill | ui/text-sm / muted/muted-foreground | `text-sm text-muted-foreground` |
| 3149:401 | gap | spacing/4 | Figma-only, for stacked content |
| 3149:403 | gap | spacing/2 | Figma-only (login-01 footer `gap-2`) |

## Divergence vs shadcn

- **Title style.** Code is 16px `font-semibold leading-none` (16/16). No text style has
  that; `ui/text-base-medium` (16/24, 500) is used. A `ui/text-base-semibold` or
  card-title style would close it (decision for Morgan).
- **Header grid.** CardHeader is a 2-column grid with the action spanning both rows;
  Figma uses a row (title column fills, action hugs, top aligned). Same visual result.
- `[.border-b]:pb-6` / `[.border-t]:pt-6` (separated header/footer) are not modelled.
- Width is fixed at 384 (`max-w-sm`, as in the login block); code is `w-full`.
- Footer gap and content gap are Figma additions so slot content has a sensible default.

## Showcase (login-01)

`card` instance 3150:1065: title "Login to your account", description "Enter your email
below to login to your account", action = link Button "Sign Up"; content slot = `form`
(3150:1095, gap spacing/6) with Email (input placeholder "m@example.com") and Password
(label row with "Forgot your password?") fields; footer slot = `buttons` (3150:1127,
vertical, gap spacing/2) with full-width default "Login" and outline "Login with Google".
The footer slot's own layout cannot be overridden in an instance, so the buttons sit in a
vertical frame inside it.

## Exceptions

None raw. Checked Light and Dark (temporary frame with Theme = Dark, deleted).

# shadcn Figma template: build log

Components built into `GeggzmrjuzaRR0IiOGPp7g` after the binding and cleanup passes. One
section per build batch. Specs are in `audit/<name>.md`.

## UXA-21 group 1: Card, Badge, Alert, Skeleton, Spinner, Empty, Breadcrumb, Field (2026-12-12)

Where things go:

- Primitives: two new sections inside `Primitive library` (3146:132, grown to 2656×3308):
  `05 · Display & feedback` (3148:398) and `06 · Forms & navigation` (3148:400).
- Components: a new showcase row at y 3660 (same 882px column grid as the rows above), in
  alphabetical order within the batch. Each showcase is a clone of the Button showcase
  header (title `prose/h2`, description `prose/lead`, "View docs" linked to
  `ui.shadcn.com/docs/components/<name>`, divider), then the example.
- Optional parts use Figma's native `SLOT` properties where shadcn takes children (Card
  action/content/footer), and BOOLEAN / TEXT / INSTANCE_SWAP elsewhere.
- Every node is bound: Theme colours, Spacing, Radius, `ui/*` text styles, `shadow/*` and
  `focus/*` effect styles. Scan (scan-raw logic over the new sections and showcases): 0 raw
  values. Component-set outlines (#9747ff dashed, radius 5) are Figma's set chrome, as on
  every other set.

### Batch 1: Card, Badge, Alert (Figma version "UXA-21: Card, Badge, Alert")

| Component | Primitives | Showcase |
| --- | --- | --- |
| card | COMPONENT 3149:392 | Card 3150:1051 (login-01) |
| badge | COMPONENT_SET 3150:486 (variant × state, 18) | Badge 3150:943 |
| alert | COMPONENT_SET 3150:503 (variant default, destructive) | Alert 3150:896 |

Decisions for Morgan:

- **Card title style.** shadcn's CardTitle is 16px semibold `leading-none`; no text style
  matches, so it uses `ui/text-base-medium` (16/24, 500). Add `ui/text-base-semibold`?
- **Transparent borders** (badge `border-transparent`) are a `border/border` stroke at 0%
  paint opacity, so focus and invalid only recolour the stroke.
- **Badge destructive text** follows the theme (`destructive-foreground`), like the
  button. Dark contrast is low because Figma can't model `dark:bg-destructive/60`.
- **Badge hover** is not modelled: it only exists when the badge is a link.
- **Alert width** is fixed at 384 (spacing/96); the shadcn demo uses `max-w-xl` (576),
  which has no spacing variable.
- **Alert icon** is one swap property for both variants (default `icon/alert-circle`).
- Translucent tokens: alert destructive description = `destructive` at 90% paint opacity
  (`text-destructive/90`).

### Batch 2: Skeleton, Spinner, Empty (Figma version "UXA-21: Skeleton, Spinner, Empty")

| Component | Primitives | Showcase |
| --- | --- | --- |
| skeleton | COMPONENT 3151:402 | Skeleton 3152:847 |
| spinner | COMPONENT 3151:403 (icon/loader-2) | Spinner 3152:872 |
| empty media | COMPONENT_SET 3151:412 (variant default, icon) | in Empty |
| empty | COMPONENT 3151:413 (content slot) | Empty 3152:802 |

Decisions for Morgan:

- **Empty title style**: `text-lg font-medium` has no style; `prose/large` (semibold) is
  used. Together with the Card title, this argues for two small styles
  (`ui/text-base-semibold`, `ui/text-lg-medium`).
- **Spinner colour** is `currentColor` in code; Figma can't inherit it, so the main is
  `base/foreground` and instances recolour the icon strokes to the surrounding foreground.
- **Button `state=loading`** is left as is; Spinner in a button is shown as `icon start` +
  icon swapped to `spinner` + 50% layer opacity. Whoever rebuilds the button variants
  should drop `loading` for this.
- Skeleton demo sizes (`w-[250px]`, `w-[200px]`, `h-[125px]`) snap to Spacing variables
  (256, 192, 128).
- The Empty outline look (dashed border) is an instance override, since `border-dashed`
  needs an extra `border` class in code.

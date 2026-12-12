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

### Batch 3: Breadcrumb, Field (Figma version "UXA-21: Breadcrumb, Field")

| Component | Primitives | Showcase |
| --- | --- | --- |
| breadcrumb item | COMPONENT_SET 3153:422 (type link/page/ellipsis, link hover) | in Breadcrumb |
| breadcrumb separator | COMPONENT 3153:423 | in Breadcrumb |
| breadcrumb | COMPONENT 3153:426 (`ellipsis` toggle) | Breadcrumb 3153:1027 |
| field | COMPONENT_SET 3153:485 (orientation × state, 6) | Field 3153:1088 |
| field legend | COMPONENT_SET 3153:490 (variant legend, label) | in Field |
| field separator | COMPONENT 3153:491 | in Field |

Skeleton and Spinner showcases moved to y 4822 (row below the tallest frame, Field 976).
The two new Primitives sections were trimmed to 960 tall, `Primitive library` to 2868.

Final scan over everything built in UXA-21 group 1: only the checkbox `rounded-[4px]`
inherited inside the horizontal fields (known exception).

Decisions for Morgan:

- **`type` on breadcrumb item** is a Figma-only part selector (link, page, ellipsis), in
  line with the UXA-18 decision; shadcn has separate parts, not a prop.
- **Field `responsive`** orientation is not a variant (it depends on container width).
- **No Label primitive**: field labels are `ui/label` text. A `label` component (with
  the disabled state from gaps.md §2) would let Field nest it, as shadcn does.
- **Checkbox has no checked/invalid variants**, so the invalid horizontal field overrides
  the checkbox box; fix when the checkbox gets its states (another agent's scope).
- **Breadcrumb slash separator**: the kit's `icon/slash` is the old circle-slash, so the
  custom-separator demo isn't shown (Icons refresh is separate work).
- The Card's login form keeps label + input groups (the password row needs a link the
  field has no slot for); a `field` with a label-row slot could replace them.

Not done here: Table, Sheet, Sonner, Sidebar and the variant gaps of existing components
(other agents).

## UXA-21 group 2: Table, Sheet, Sonner, Sidebar (2026-12-12)

New Primitives sections inside `Primitive library`: `07 · Data & overlays` (3155:1045) and
`08 · Sidebar` (3155:1047). New showcases continue the row at y 4822 (Sheet, Sonner,
Table), Sidebar below it.

**Bug found and fixed:** a paint created with a bound variable and an opacity below 1 lost
its opacity on first assignment (it came back as 100%), and instances created from it
kept a 100% override. Affected and fixed: alert destructive description (90%), table
hover and footer cells (50%) and their showcase instances, the sheet overlay (50%). (The
badge's 0% borders were fixed the same way in group 1.) Every script now sets such
opacities in a second pass and checks them.

### Batch 4: Table, Sheet, Sonner (Figma version "UXA-21: Table, Sheet, Sonner")

| Component | Primitives | Showcase |
| --- | --- | --- |
| table cell | COMPONENT_SET 3155:1074 (type head/body/footer, body hover/selected) | Table 3155:1075 |
| sheet | COMPONENT_SET 3156:545 (side right/left/top/bottom; body + footer slots) | Sheet 3156:1267 |
| sonner | COMPONENT_SET 3157:549 (type default/success/info/warning/error/loading) | Sonner 3157:1299 |

Decisions for Morgan:

- **Table is built from cells**, each carrying the row look (border, hover, selected),
  since Figma rows are plain frames. The old `table item` set (21:1363) is superseded but
  not deleted.
- **Sheet overlay** is `Tailwind/color/black` at 50% (token contract's fixed overlay).
- **Sheet title** uses `ui/text-base-medium` (same missing semibold style as Card).
- **Sonner** follows the library's metrics where shadcn delegates to it: width 356 stays
  raw (library constant); 13px text uses `ui/text-sm`; the description uses
  `muted-foreground`; the toast shadow uses `shadow/lg`.
- **Sonner icons** are fixed per `type`, with no swap property.

### Batch 5: Sidebar (Figma version "UXA-21: Sidebar")

| Component | Primitives | Showcase |
| --- | --- | --- |
| sidebar menu button | COMPONENT_SET 3160:578 (size default/lg × state) | Sidebar 3162:1605 |
| sidebar menu sub button | COMPONENT_SET 3160:585 (state default/hover/active) | Sidebar 3162:1605 |
| sidebar group label | COMPONENT 3160:586 | Sidebar 3162:1605 |
| sidebar menu sub | COMPONENT 3160:588 (`items` slot) | Sidebar 3162:1605 |
| sidebar group | COMPONENT 3161:532 (`menu` slot) | Sidebar 3162:1605 |
| sidebar | COMPONENT 3161:593 (`header`, `content`, `footer` slots) | Sidebar 3162:1605 |

Sections `07` and `08` were grown to 2142 to fit their contents, and `Primitive library`
(3146:132) to 5066 tall; nothing else on the page overlaps it.

Decisions for Morgan:

- **Scope**: main parts only. Collapsing to icons, the right side, floating and inset
  variants, rail, menu actions and badges, skeleton, input, separator and `size=sm` are
  not built. Tell me which of these the kit needs.
- **Menu button properties**: the default and `lg` sizes have separate properties
  (`label` vs `title`/`description`, `chevron` vs `show trailing`), because a property's
  default value is shared by all variants. The `lg` media is a slot, so the team switcher
  shows a logo square and the user menu an avatar.
- **The kit's avatar is round**; sidebar-07 uses `rounded-lg`. An avatar `shape` variant
  would close this.
- **The kit has no Separator component**, so the inset header's vertical separator is a
  1px frame filled with `border/border`. Same for the sidebar trigger (no ghost icon
  button size `icon-sm` in the button set).
- **Showcase width**: the Sidebar showcase spans two columns (1664 wide).

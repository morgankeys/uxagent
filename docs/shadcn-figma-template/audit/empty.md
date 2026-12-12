# empty

Built for UXA-21 (2026-12-12). All values bound.

- Page: Primitives (1:22), section `05 · Display & feedback` (3148:398).
  - Component `empty` **3151:413** (480×hug).
  - Component set `empty media` **3151:412**: `variant=default` 3151:406,
    `variant=icon` 3151:409.
- shadcn source: `empty.tsx` (new-york-v4). Parts: Empty, EmptyHeader, EmptyMedia
  (`variant` default/icon), EmptyTitle, EmptyDescription, EmptyContent.
- Showcase: `Empty` frame **3152:802** on Components (`empty-demo` with the outline
  look).

## Component properties

`empty` 3151:413:

| Property | Type | Default | Drives |
| --- | --- | --- | --- |
| `title#3151:4` | TEXT | No Projects Yet | title 3151:419 |
| `description text#3151:5` | TEXT | You haven't created any projects yet. Get started by creating your first project. | description 3151:420 |
| `description#3151:6` | BOOLEAN | true | description |
| `media#3151:7` | BOOLEAN | true | media wrapper 3151:415 |
| `content#3151:3` | SLOT | row of default "Create Project" + outline "Import Project" | content 3151:421 (EmptyContent) |
| `show content#3151:8` | BOOLEAN | true | content slot |

The nested `empty media` instance (3151:416) is exposed, so its `variant` and `icon` show
on the `empty` instance.

`empty media` 3151:412: `variant` default/icon; `icon#3151:0` INSTANCE_SWAP, default
`icon/folder` (4:5213).

## Anatomy

```
empty  COMPONENT 3151:413  vertical, hug, align center, p spacing/12 (md:p-12), gap spacing/6,
│                          radius-lg, no fill, no stroke
├ header  FRAME 3151:414  vertical, 384 (spacing/96, max-w-sm) × hug, center, gap spacing/2
│ ├ media  FRAME 3151:415  vertical, pb spacing/2 (`mb-2`)
│ │ └ empty media  INSTANCE 3151:416 (variant=icon)
│ ├ title  TEXT 3151:419  prose/large, base/foreground, centred
│ └ description  TEXT 3151:420  ui/text-sm, muted/muted-foreground, centred
└ content  SLOT 3151:421  vertical, 384 (spacing/96) × hug, center, gap spacing/4
  └ actions  FRAME  horizontal, gap spacing/2: button default + button outline

empty media variant=icon  40×40 (spacing/10), radius-lg, fill muted/muted, icon 24 (spacing/6) base/foreground
empty media variant=default  hug, no fill, icon 24 (spacing/6) base/foreground
```

## Divergence vs shadcn

- **Title** is `text-lg font-medium tracking-tight` (18/28, 500, −0.025em); no such style,
  so `prose/large` (18/28, 600, no tracking). Decision for Morgan: a `ui/text-lg-medium`
  style would fix this and the Card title together.
- Description `text-sm/relaxed` (14/22.75) uses `ui/text-sm` (14/20).
- Padding is the desktop value (`md:p-12`); mobile is `p-6`.
- `border-dashed` only shows when a `border` class is added; the main has no stroke. The
  showcase instance adds a 1px INSIDE `border/border` stroke with dash pattern 4/4 (dash
  pattern is a raw number, like every dashed stroke in Figma).
- The demo's "Learn More" link button (`variant=link size=sm text-muted-foreground`) is a
  direct child of Empty in code; in the showcase it sits in the content slot (gap 16
  instead of 24), with its label recoloured `muted-foreground`. The arrow icon after the
  label is not shown (the button only has a leading icon).
- `text-balance` is not modelled.

## Exceptions

None raw (the showcase dash pattern is not a token). Light and Dark checked.

# shadcn Figma template: tier alignment (UXA-20)

How the file's variable collections map onto the primitive and semantic tiers that
`npx uxagent design-tokens` reads, and what Morgan would need to approve to finish the
alignment. This is documentation only: nothing in the Figma file was renamed, moved or
split for it.

## What `"tier": "primitive"` means

Draft PR #16 (UXA-22) adds two settings to `.uxagent/config.json`:

- `tokens.engine: "tailwind"`: the styling engine provides the primitive tier, so the
  token script writes only the semantic tier, as Tailwind's `theme.css`. Colours go under
  `:root` and `.dark` and are mapped under `@theme inline`. Names that already sit in a
  Tailwind namespace (`--radius-md`, `--font-sans`, `--text-sm`) and have one value go
  under `@theme`.
- `tokens.collections.<name>.tier`: `"primitive"` or `"semantic"` (the default). A
  primitive collection is **read to resolve aliases and never written**, because Tailwind
  already ships those values (`--color-neutral-900` and the rest). Without an engine,
  `tier` changes nothing.

So a semantic variable that aliases a primitive comes out as
`--primary: var(--color-neutral-900)`, and Tailwind supplies `--color-neutral-900`.

## What the file has (read from Figma, 2026-12-12)

| Collection | Modes | Variables | Values | Tier |
| --- | --- | --- | --- | --- |
| `Tailwind` | Value | 288 COLOR | all raw | primitive |
| `Spacing` | Value | 29 FLOAT | all raw | primitive |
| `Theme` | Light, Dark | 32 COLOR | 61 aliases, 3 raw | semantic |
| `Radius` | Value | 10 FLOAT | all raw | semantic |
| `Typography` | Value | 2 STRING, 24 FLOAT | all raw | mixed |

Checks:

- **Theme aliases.** All 61 aliases in `Theme` (both modes) point at `Tailwind`. None
  point at another collection or at a missing or remote variable.
- **Theme values that are not Tailwind variables.** Three Dark values are raw, because a
  Figma alias can't add alpha and Tailwind has no translucent white:

  | Variable | Dark value |
  | --- | --- |
  | `border/border` | white at 10% |
  | `border/input` | white at 15% |
  | `sidebar/sidebar-border` | white at 10% |

  These match shadcn's `oklch(1 0 0 / 10%)` and `/ 15%`. PR #16 writes them as
  `rgb(255 255 255 / 0.1)`, so they need no change.
- **Web names.** Every variable has a WEB code syntax: `var(--color-neutral-500)`,
  `var(--background)`, `var(--radius-md)`, `var(--spacing-1_5)`, `var(--font-sans)`,
  `var(--text-sm)`, `var(--text-sm--line-height)`, `var(--font-weight-medium)`.
- **Radius** values are raw numbers (`radius-md` = 8). In shadcn they are calculated from
  `--radius` (`calc(var(--radius) - 2px)`). The export writes fixed values, so changing
  `--radius` in code won't move the others. That's fine for a template, and worth knowing.
- **Tailwind** is published (`hiddenFromPublishing` false) and has no scopes, except
  `color/black` (fill scopes, for the overlay). It stays out of pickers by its scopes.

## Proposed config for this file

With the Typography recommendation below:

```json
"tokens": {
  "engine": "tailwind",
  "collections": {
    "Tailwind": { "tier": "primitive" },
    "Spacing": { "tier": "primitive" },
    "Typography": { "exclude": ["text/*", "leading/*", "font-weight/*"] }
  }
}
```

`Theme`, `Radius` and `Typography` are semantic by default. This writes the Theme colours
(`:root` and `.dark`, mapped in `@theme inline`), the radius scale in `@theme`, and
`--font-sans` and `--font-mono` in `@theme`.

## The Typography question

`Typography` holds two kinds of variable. `font/sans` (Inter) and `font/mono` (Geist Mono)
are the project's choice, so they're semantic. The 24 sizes, line heights and weights copy
Tailwind's defaults, so they're primitives. One collection can only have one tier.

**Option 1: split the font families into their own collection.** Make a `Font` collection
with `font/sans` and `font/mono`, mark `Typography` primitive.

- Clean tiers, with no `exclude` list to keep up to date.
- It's a Figma change: Figma can't move a variable between collections, so the two font
  variables are recreated in the new collection, every text style's font family is
  rebound to them (all 22 text styles: 21 on `font/sans`, 1 on `font/mono`), and the old two are deleted.
  The web names can stay the same.

**Option 2: keep one collection and export Typography as semantic.**

- No Figma change.
- Written as it is, the 24 scale variables would go into `@theme` as px values
  (`--text-sm: 14px`), replacing Tailwind's rem values with equal but fixed pixel sizes,
  which no longer follow the reader's browser font size. `--leading-7` would also become a
  theme value. They add nothing Tailwind doesn't already have.
- PR #16's per-collection `exclude` avoids that: exclude `text/*`, `leading/*` and
  `font-weight/*`, and only the two font families are written.

**Recommendation: option 2, with the `exclude` list.** It needs no Figma change and gives
the same `theme.css` as option 1. Text styles keep binding to the same variables, and the
`@utility` text styles PR #16 writes still resolve, because Tailwind provides `--text-*`.
Option 1 is better only if the file is meant to be the model for other projects' tier
layout. In that case, do it as one approved Figma change.

Either way, `--font-sans: "Inter"` replaces Tailwind's whole font stack. Adding a
fallback stack is a follow-up on UXA-22, not here.

## The overlay question

shadcn draws the Dialog, Sheet and Alert Dialog overlays as `bg-black/50`, a fixed colour,
not a theme token. The file binds the overlay to `Tailwind/color/black` at 50% paint
opacity. That's the one primitive bound directly on the canvas, and the reason
`color/black` has fill scopes.

**Option 1: keep it as a listed exception.** The output matches shadcn's code, which uses
`bg-black/50` and has no overlay token. The export writes nothing for it, because Tailwind
is primitive and Tailwind ships `--color-black`. The cost is one primitive in the pickers
and one exception to the "bind only semantic tokens" rule.

**Option 2: an `overlay` Theme variable.** For example `overlay/overlay`, aliasing
`Tailwind/color/black` in both modes, with the 50% kept as paint opacity (an alias can't
carry alpha). Then nothing on the canvas binds a primitive. But the export writes
`--overlay`, which shadcn's components don't use, so it's a dead token unless the project
changes its Dialog, Sheet and Alert Dialog to `bg-overlay/50`.

**Recommendation: option 1.** It keeps the file a faithful copy of shadcn. Take option 2
only if the project wants to theme the overlay itself.

## Figma changes Morgan would approve

None of these has been made.

1. **Typography (only with option 1):** create a `Font` collection with `font/sans` and
   `font/mono` (same web names, font family scope), rebind every text style's font family
   to them, and delete the two from `Typography`.
2. **Overlay (only with option 2):** add `overlay/overlay` to `Theme` (alias
   `Tailwind/color/black` in Light and Dark, fill scopes), rebind the Sheet and Dialog
   overlays to it at 50%, and remove the fill scopes from `Tailwind/color/black`.
3. **Optional, with overlay option 2:** hide `Tailwind` from publishing, so files that
   use the library are offered only the semantic tokens and the spacing scale. Don't do
   this with overlay option 1: those files would lose `color/black`.
4. **No change needed** for the three raw Dark border values, the Theme aliases, or
   Radius.

With the recommendations (Typography option 2, overlay option 1), the Figma file needs no
change: only the project's config.

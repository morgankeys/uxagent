# shadcn Figma template: action plan

Goal: a clean Figma library, based on the community "shadcn/ui Design System" kit, that
matches the current shadcn codebase (new-york-v4 registry, Tailwind v4) and is driven
entirely by Figma variables, so a uxagent project can export the variables and build them
with `npx uxagent design-tokens` into the CSS names shadcn components already use. It
becomes one quick-start option for uxagent projects.

## How it fits uxagent

- **Opt-in, never a default.** During setup, a user who is starting from scratch can ask
  for a design system and a Figma file to bootstrap the project. shadcn is one of several
  starter systems to choose from; nothing about it is baked into uxagent's defaults.
- **Stays true to shadcn.** Every value comes from shadcn's code (new-york-v4 registry,
  its theme CSS variables) and the Tailwind v4 theme it builds on. Nothing comes from
  Material Design or any other system.
- **The Figma file ships with the starter.** The finished file will be exported to the
  repo (a `.fig` saved with Figma's "Save local copy"), so a user can import it into
  their own Figma organization and change it from there. The Plugin API and MCP tools
  can't write a `.fig`, so that export is a manual step; the file size decides whether it
  needs Git LFS.
- **Two tiers, as Tailwind expects.** The
  [Figma ↔ Tailwind theme sync plan](https://claude.ai/artifact/P4gDoEYSqWXoaMQGBNL1Y6)
  governs the variables. Tailwind's defaults are the primitive tier, mirrored in Figma and
  validated but never exported. The semantic tier (shadcn's names) is what the design
  system owns: it exports to a generated `theme.css` (`:root`, `.dark`, `@theme inline`),
  and Figma styles bind only to it. The file doesn't fully match yet: `Radius` and
  `Typography` mix the two tiers, text and effect styles bind primitives or raw values,
  and the overlay binds `color/black` directly. That cleanup is UXA-20; the export is
  UXA-22, and the validator checks are UXA-29.

Working file (a duplicate, free to edit): `GeggzmrjuzaRR0IiOGPp7g`
("mk - shadcn ui - Design System (Community) (Copy)").

## Starting point (audited 2026-12-10)

- Pages: Cover, Components (27 showcase frames), Typography, Colors, Primitives (the
  component sets the showcases are built from), Icons (~877 icons).
- No Figma variables. ~220 paint styles (Tailwind v3 hex, 50–900), 21 text styles (Inter),
  1 effect style. Built on the old shadcn `slate` theme; no dark mode.
- About 33 component sets / components covering 27 of shadcn's 61 registry components.

## Phases

| # | Phase | Output | Status |
| --- | --- | --- | --- |
| 1 | Deep audit, Primitives page (two agents) | `audit/<component>.md` + `.bindings.json` | running |
| 2 | Deep audit, Components page and doc pages (two agents) | same | running |
| 3 | Gap analysis against shadcn source | `gaps.md` (the to-do list) | running |
| 4 | Variable system | Figma collections per `token-contract.md` | collections done; styles next |
| 5 | Apply variables to every component | rebinding, sequential, one agent at a time | after 1, 2, 4 |
| 6 | Clean up, document, verify light/dark, commit | file hygiene, doc pages, this folder | last |

### 4. Variable system

Collections (see `token-contract.md` for every name and value):

- `Tailwind`: 26 Tailwind v4 palettes × 11 shades (OKLCH converted to sRGB) + white,
  black. Hidden from publishing, no scopes: only `Theme` uses them.
- `Theme`: the 31 shadcn semantic colours, modes Light and Dark, aliasing `Tailwind`
  (base colour neutral, shadcn's default).
- `Radius`: the shadcn radius scale driven by `--radius` (10px).
- `Spacing`: Tailwind's 4px scale (padding, gap, sizes).
- `Typography`: font families, sizes, line heights, weights.

Then: rename and rebuild text styles into `ui/*` and `prose/*`, bound to `Typography`;
merge `body` into `ui/text-sm` and `body-medium` into `ui/text-sm-medium`; replace the one
shadow with Tailwind's `shadow/2xs`…`xl`; add focus-ring effect styles.

Every variable has a WEB code syntax equal to shadcn's CSS name (`var(--primary)`,
`var(--radius-md)`, `var(--text-sm)`), so the uxagent token build keeps those names under
the project namespace.

### 5. Apply variables

Per audited component, using its bindings map: bind fills and strokes to `Theme`, corner
radii to `Radius`, padding/gap/fixed sizes to `Spacing`, apply text and effect styles.
Instance overrides with raw values are rebound or reset to the main. `use_figma` writes
are strictly sequential, so binding runs one agent at a time, page by page. Acceptance:
a scan of Primitives and Components finds no raw solid fill or stroke, no unbound radius,
and no text without a text style, except the documented exceptions (icon vectors, image
fills, Figma's component-set outline, 1px stroke weights, arbitrary 4px radii).

Values move to the current shadcn look where they differ (slate → neutral, `rounded-md`
6px → 8px, menu item line height 24 → 20). That is intended: the file should match code.

### 6. Clean up and verify

- Fix names (`Inout`, `alter dialog`, `suble - semibold`, `diabled`, `defaukt`, mixed
  `Default`/`default` variant values) and the broken `input` variant set.
- Delete the old paint styles once nothing uses them.
- Rebuild the Colors and Typography pages to show the variables and text styles.
- Screenshot every component in Light and Dark.
- Write a short README for the template: how a uxagent project uses it.

## After this pass

`gaps.md` is the to-do list: missing components, variants, sizes, and states. Building
those is follow-up work, best tracked as one Linear issue per group.

## Requested fixes (done 2026-12-10)

- Dialog: swap the two `input/small` instances (4:328, 4:325) of the orphaned main 4:324
  for the Primitives `input` set, variant `Size=small, State=completed, type=default`
  (6:305), label/helper/button off, fill width, keep the values.
- Tooltip (13:896): make it match v4: `bg-foreground`, `text-background`, `text-xs`,
  `rounded-md`, `px-3 py-1.5`, no shadow, plus the 10px rotated arrow in foreground.

## Done after the variant cleanup (decision 2026-12-11: follow the theme)

- Add `Theme/destructive/destructive-foreground` (neutral-50 / neutral-50, WEB
  `var(--destructive-foreground)`); bind the destructive button text (1:87, 13:906) to it.
- Bind the slider thumb (13:2118) fill to `base/background` (border stays `primary`).
- Hide `Tailwind/color/white` again; keep `color/black` published for overlays.

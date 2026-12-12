# shadcn Figma template

Work on a shadcn/ui starter design system for uxagent: a Figma library rebuilt on Figma
variables that match the current shadcn code, offered to projects that start from
scratch. It is one opt-in starter among several, never a default. See `plan.md` for how
it fits setup.

Figma working file: `GeggzmrjuzaRR0IiOGPp7g` (a duplicate of the community "shadcn/ui
Design System" kit). Checkpoint saved in its version history as "Variable-driven shadcn
(new-york-v4 / Tailwind v4) baseline".

## What is in the file now

- **Variables**, each with a WEB code syntax equal to shadcn's CSS name, so
  `npx uxagent design-tokens` builds them into the names shadcn components use:
  - `Tailwind`: 288 hidden primitives (26 Tailwind v4 palettes × 11 shades, white, black).
  - `Theme`: the 32 shadcn semantic colours (base, card, popover, primary, secondary,
    muted, accent, destructive, border/input/ring, chart-1…5, sidebar-*), Light and Dark.
  - `Radius` (10), `Spacing` (29), `Typography` (26).
- **Styles:** 22 text styles (`ui/*`, `prose/*`) bound to `Typography`; effect styles
  `shadow/2xs`…`xl`, `focus/ring`, `focus/ring-destructive`. No paint styles.
- **Components:** every component, showcase, icon and doc page is bound to variables
  and styles. The raw values left are listed, with reasons, in `binding-log.md` and
  `cleanup-log.md` (mostly values shadcn hardcodes too, like `text-white` on the
  destructive button and the 4px checkbox radius).

## Files here

| File | What |
| --- | --- |
| `plan.md` | The plan, how the starter fits uxagent setup, and decisions. |
| `token-contract.md` | Every variable and style: name, CSS name, value, scope, and each collection's tier. |
| `tier-alignment.md` | How the collections map onto the primitive and semantic tiers of `design-tokens` (UXA-20), and the open questions. |
| `gaps.md` | The to-do list: missing components, variants, sizes, states, and hygiene. |
| `audit/` | One structural spec and one binding map per component and page. |
| `binding-log.md` | What the binding passes did, page by page. |
| `cleanup-log.md` | Renames, deletions, rebuilt doc pages, remaining raw values. |
| `build-log.md` | Components built after the cleanup (UXA-21 onwards): node ids and open decisions. |
| `tools/` | The `use_figma` scripts used: `apply-bindings.js`, `scan-raw.js`. |

## Not done yet

- The components and variants in `gaps.md`.
- Exporting the `.fig` into the repo (manual: Figma's "Save local copy").
- Wiring the starter into `npx uxagent setup` as a choice.

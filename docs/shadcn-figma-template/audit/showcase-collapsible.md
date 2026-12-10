# Collapsible showcase

Showcase frame: `Collapsible` 13:1633 (header: showcase-frame.md; description is the
Checkbox copy by mistake). No component of its own. Example: INSTANCE `collapsible`
**13:2294**, 350×76, of `collapsible / state=closed` **13:2287** (set `collapsible`
13:2293, Primitives; variants `state=closed` 13:2287, `state=open` 13:2289). Overrides:
none. Bindings: `showcase-collapsible.bindings.json` (nothing to bind).

## Nested instances (inside the main)

| Node | Main | Main id | Props |
| --- | --- | --- | --- |
| I13:2294;13:2262 button | button / type=just icon, state=Default | 13:2231 (set 1:85) | — |
| I13:2294;13:2262;13:2236 icon | icon/chevrons-down-up | 4:4975 (Icons) | — |
| I13:2294;13:2159 input | input / Size=small, State=completed, type=default | 6:305 (set 2:285) | label=false, helper text=false, button=false |

## Anatomy

```
collapsible  INSTANCE 13:2294  vertical, hug 350×76, gap 8, counter CENTER, no fill
├─ Frame 9  FRAME  horizontal, fill-width, pad 0/16/0/16, gap 8, counter CENTER
│  ├─ Group 8  GROUP 278×20
│  │  └─ "@peduarte stared 3 repositories"  TEXT  style `suble - semibold` (14/20 600), fill #000000 raw
│  └─ button  INSTANCE just icon 32×32, pad 8, radius 6, fill `white` style, strokes EMPTY (main 13:2231 has slate-200)
│     └─ icon/chevrons-down-up  16×16, vectors stroke #000000 w2
└─ input  INSTANCE small/completed 350×36
   └─ … field FRAME pad 8/56/8/12, fill #ffffff, stroke #cbd5e1 OUTSIDE, radius 6
         └─ text "@radix-ui/primitives"  style subtle, fill slate/900
```

## Raw values

None overridden on the showcase instance. Values inside 13:2287 (Primitives audit) map to:
title → ui/text-sm-semibold + base/foreground; header padding 16 → spacing/4, gap →
spacing/4 (demo `gap-4`); outer gap 8 → spacing/2; repo row → see below.

## Divergences vs shadcn `collapsible.tsx` / v4 demo

- `Collapsible` is unstyled Radix (Root/Trigger/Content); the look comes from the demo:
  `flex w-[350px] flex-col gap-2`; header `flex items-center justify-between gap-4 px-4`
  with `h4 text-sm font-semibold` and a `Button variant="ghost" size="icon"
  className="size-8"` with `ChevronsUpDown`; rows `rounded-md border px-4 py-2 font-mono
  text-sm`.
- **Trigger button** should be the ghost variant (transparent, no border, hover
  bg-accent); Figma uses `just icon` with white fill (its border was removed inside the
  main without an override flag). Icon is `chevrons-down-up` vs `ChevronsUpDown`; icon
  strokes #000000.
- **Repo rows** are an Input instance (field with 56px right padding, `subtle` sans text,
  slate-300 border OUTSIDE). shadcn rows are plain bordered boxes: `rounded-md border px-4
  py-2 font-mono text-sm` → radius-md, border/border, spacing/4 + spacing/2,
  prose/inline-code-like mono 14/20 (no ui mono style in the contract; flag).
- **Open state** (13:2289) is in the set but not shown; v4 demo open state shows 3 rows.
- **Copy**: "stared" → "starred". Title colour #000000.
- `Group 8` wraps a single text inside auto layout (junk).

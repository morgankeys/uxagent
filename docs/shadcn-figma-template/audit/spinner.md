# spinner

Built for UXA-21 (2026-12-12). All values bound.

- Page: Primitives (1:22), section `05 · Display & feedback` (3148:398). Component
  `spinner` **3151:403**, 16×16 (spacing/4 × spacing/4). No variants, no properties.
- shadcn source: `spinner.tsx` (new-york-v4): `Loader2Icon` with `size-4 animate-spin`,
  `role="status"`, `aria-label="Loading"`.
- Showcase: `Spinner` frame **3152:872** on Components.

## Anatomy and bindings

```
spinner  COMPONENT 3151:403  16×16, no fill, width/height spacing/4
└ icon  INSTANCE 3151:404  icon/loader-2 (4:5336), 16×16, constraints SCALE/SCALE,
        vector strokes base/foreground (currentColor)
```

Size is a class in code (`size-3`, `size-6`, `size-8`): rebind the instance's width and
height to another Spacing variable and the icon scales with it.

Colour is `currentColor` in code. The main is `base/foreground`; inside a coloured
surface, override the icon strokes to that surface's foreground token (done in the
showcase for the default button, `primary-foreground`, and the secondary button and
badges).

## Showcase

- `sizes` row: spacing/3, 4, 6, 8.
- `buttons` row: default "Loading...", outline "Please wait", secondary "Processing";
  each a `button` instance with `icon start` on, `icon` swapped to `spinner`, layer
  opacity 50% (`disabled`), like `spinner-button`.
- `badges` row: default "Syncing", secondary "Updating", outline "Processing", `badge`
  instances with the spinner in the icon slot (12px), like `spinner-badge`.

## Divergence vs shadcn

- `animate-spin` is code-only.
- The kit's `button` `state=loading` variant predates Spinner. gaps.md says Spinner +
  Button replaces it; the variant was left alone (button variants are another agent's
  scope).
- Stroke weight does not scale with the instance (vector geometry, documented exception).
- The demo buttons use `size="sm"`; the kit's button has no sm size yet, so default size.

## Exceptions

Icon vector geometry and stroke weight (as for every icon).

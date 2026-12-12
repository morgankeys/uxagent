# skeleton

Built for UXA-21 (2026-12-12). All values bound.

- Page: Primitives (1:22), section `05 · Display & feedback` (3148:398). Component
  `skeleton` **3151:402**, 256×16. No variants, no properties (shadcn has none).
- shadcn source: `skeleton.tsx` (new-york-v4): `animate-pulse rounded-md bg-accent`.
- Showcase: `Skeleton` frame **3152:847** on Components (`skeleton-demo` and
  `skeleton-card`).

## Anatomy and bindings

```
skeleton  COMPONENT 3151:402  256×16, no children
          fill accent/accent, radius radius-md, width spacing/64, height spacing/4
```

Shapes are made by overriding the instance: width/height rebound to other Spacing
variables, radius to `radius-full` (avatar) or `radius-xl` (card image).

## Showcase

`examples` (3152:861, row, gap spacing/4) holds:

- `skeleton-demo`: circle 48 (spacing/12, radius-full) + lines 256×16 and 192×16
  (gap spacing/4 / spacing/2).
- `skeleton-card`: 256×128 (spacing/64 × spacing/32, radius-xl) + lines 256 and 192
  (gap spacing/3 / spacing/2).

## Divergence vs shadcn

- The demos use arbitrary widths `w-[250px]`, `w-[200px]`, `h-[125px]`; Figma uses the
  nearest Spacing variables (256, 192, 128).
- `animate-pulse` is code-only.
- In Light mode the skeleton is `accent` (neutral-100) on white, faint by design.

## Exceptions

None raw. Light and Dark checked.

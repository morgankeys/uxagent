# Button showcase

Showcase frame: `Button` 13:1070 (header: showcase-frame.md). No component of its own.
Example: INSTANCE `button` **13:1598**, 93×40, of `button / type=default, state=Default`
**1:72** (set `button` 1:85, Primitives). Props: type=default, state=Default. Overrides:
none. Bindings: `showcase-button.bindings.json` (nothing to bind on the instance).

## Anatomy

```
button  INSTANCE 13:1598  horizontal, hug×hug 93×40, pad 8/16/8/16, gap 10, align center/center,
│   fill #0f172a (slate/900 style), radius 6
└─ Continue  TEXT I13:1598;1:59  "Continue", style body-medium (Inter Medium 14/24), fill #ffffff raw
```

## Raw values

None overridden. The main's values (fill slate/900 → primary/primary, label #ffffff →
primary/primary-foreground, body-medium → ui/text-sm-medium, radius 6 → radius-md, pad
8/16 → spacing/2 + spacing/4, gap 10 → spacing/2) belong to the Primitives button audit.

## Divergences vs shadcn `button.tsx` (new-york-v4) visible here

- **Height** 40 (8 + 24 line height + 8) vs `h-9` (36): the label uses 14/24 instead of
  `text-sm` 14/20. **Gap** 10 vs `gap-2`. **Radius** 6 vs `rounded-md` (8).
- The showcase shows only the default variant; v4 demo shows a row of variants
  (default/outline/secondary/ghost/link/destructive?), sizes and icon buttons. The set 1:85
  has: default, primary button (hover only), destructive, outline, subtle (= secondary),
  ghost, link, with icon, just icon, just icon circle, loading; states Default/hover.
- Set gaps (Primitives audit): no `secondary` name (it is `subtle`), no sizes
  (sm h-8, lg h-10, icon size-9, icon-sm, icon-lg, xs), no focus-visible ring, no
  disabled (50%), no aria-invalid; hover of `default` is named `primary button`.

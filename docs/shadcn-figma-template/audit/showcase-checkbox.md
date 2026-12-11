# Checkbox showcase

Showcase frame: `Checkbox` 13:1086 (header: showcase-frame.md). No component of its own.
Example: INSTANCE `checkbox` **13:1600**, 207×14, of `checkbox / state=default` **1:115**
(set `checkbox` 1:117, Primitives; variants `state=default` 1:115, `state=with text`
1:116). Overrides: none. Bindings: `showcase-checkbox.bindings.json` (nothing to bind).

## Anatomy

```
checkbox  INSTANCE 13:1600  horizontal, hug×hug 207×14, gap 8, no fill
├─ Rectangle 1  RECTANGLE I13:1600;1:108  14×14, fill #ffffff raw, stroke #e5e7eb (gray-200) 1px INSIDE, radius 2
└─ Accept terms and condition  TEXT I13:1600;1:105  style `small` (14/14 medium), fill #000000 raw
```

## Raw values

None overridden. Main values (Primitives audit) map to: box stroke → border/input; box
fill → none (shadcn transparent, dark: bg-input/30) or base/background; radius 2 → 4px
raw (contract exception for `rounded-[4px]`); label → ui/label + base/foreground; gap 8 →
spacing/2 (demo gap-3 → spacing/3).

## Divergences vs shadcn `checkbox.tsx` (new-york-v4)

- **Size** 14 vs `size-4` (16). **Radius** 2 vs `rounded-[4px]`.
- **Border colour** gray-200 (stray palette) vs `border-input`; no `shadow-xs`.
- **No checked state** in the set (`state` is only default / with text): shadcn checked is
  `bg-primary border-primary text-primary-foreground` with CheckIcon `size-3.5`. No
  focus-visible ring, disabled (50%), aria-invalid (destructive border + ring).
- **"state=with text"** mixes a layout option into the state axis; the label should be a
  boolean or a separate `Label` next to the checkbox.
- **Copy**: "Accept terms and condition" → "Accept terms and conditions". Label colour
  #000000 instead of a role.
- The v4 demo shows four examples (unchecked, checked with description, disabled, card
  style with `has-[[aria-checked=true]]:bg-blue-50`); only one is shown.

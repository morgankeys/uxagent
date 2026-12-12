# field

Built for UXA-21 (2026-12-12). All values bound except the inherited checkbox radius.

- Page: Primitives (1:22), section `06 · Forms & navigation` (3148:400).
  - Component set `field` **3153:485** (orientation × state, 6 variants).
  - Component set `field legend` **3153:490** (`variant` legend 3153:486, label 3153:488).
  - Component `field separator` **3153:491**.
- shadcn source: `field.tsx` (new-york-v4). Parts: FieldSet, FieldLegend, FieldGroup,
  Field, FieldContent, FieldLabel, FieldTitle, FieldDescription, FieldSeparator,
  FieldError. Deps: label, separator.
- Showcase: `Field` frame **3153:1088** on Components (a "Profile" field set).

## Variants

| orientation | default | invalid | disabled |
| --- | --- | --- | --- |
| vertical | 3153:447 | 3153:452 | 3153:458 |
| horizontal | 3153:463 | 3153:470 | 3153:478 |

## Component properties

`field` 3153:485:

| Property | Type | Default |
| --- | --- | --- |
| `label#3153:7` | TEXT | Label |
| `description text#3153:14` | TEXT | Helper text for this field. |
| `description#3153:21` | BOOLEAN | true |
| `error#3153:28` | TEXT | This field is required. (only in state=invalid) |
| `orientation` | VARIANT | vertical, horizontal |
| `state` | VARIANT | default, invalid, disabled |

The `control` instance is exposed (`isExposedInstance`), so its own `state` shows on the
field instance; swap it for textarea, select, switch or radio as needed.

`field legend` 3153:490: `label#3153:35` TEXT, `variant` legend | label.
`field separator` 3153:491: `label#3153:38` TEXT ("Or continue with"), `content#3153:39`
BOOLEAN.

## Anatomy

```
orientation=vertical  COMPONENT  vertical, 320 (spacing/80) × hug, gap spacing/3
├ label  TEXT  ui/label, base/foreground (invalid: destructive; disabled: 50% layer opacity)
├ control  INSTANCE input (default: state=placeholder; invalid: state=invalid; disabled: state=disabled), fill width
├ description  TEXT  ui/text-sm, muted/muted-foreground
└ error  TEXT  ui/text-sm, destructive/destructive   (invalid only)

orientation=horizontal  COMPONENT  horizontal, 320 × hug, gap spacing/3, align top
├ control  INSTANCE checkbox (description=false, its own text hidden);
│          invalid: box stroke destructive + focus/ring-destructive; disabled: 50% opacity
└ content  FRAME  vertical, fill, gap spacing/1_5 (FieldContent)
  ├ label, description, error  (as above)

field legend  variant=legend: ui/text-base-medium; variant=label: ui/text-sm-medium; base/foreground
field separator  COMPONENT 3153:491  320×20 (spacing/80 × spacing/5), centred
├ separator  RECTANGLE (absolute, stretch) height spacing/px, fill border/border
└ content  FRAME  px spacing/2, fill base/background
  └ label  TEXT  ui/text-sm, muted/muted-foreground
```

## Divergence vs shadcn

- `orientation=responsive` (vertical below the `@md` container width, horizontal above) is
  not a variant: use vertical or horizontal.
- FieldLabel is `leading-snug` (14/19.25); `ui/label` is 14/14 (Label's `leading-none`).
- The kit's checkbox has no checked or aria-invalid variant yet, so the invalid
  horizontal field overrides the box stroke and ring; the radio and switch are the same.
- `data-invalid` colours the label only; FieldDescription keeps `muted-foreground` (its
  own class), as in code.
- FieldLabel as a choice card (`has-[>[data-slot=field]]:border`, checked
  `bg-primary/5`) is not modelled.
- FieldSet, FieldGroup and FieldContent are auto-layout frames in the showcase, not
  components (gap-6, gap-7, gap-1.5). FieldLegend's `mb-3` is the set's gap.
- There is no Label primitive in the kit: labels are text nodes with `ui/label`.
- The Card showcase (login-01) still uses plain label + input groups because the password
  row has a "Forgot your password?" link that the field component has no slot for.

## Showcase

`field set` 3153:1102 (gap spacing/6): legend "Profile" + description; `field group`
(gap spacing/7) with Full name (filled "Evil Rabbit"), Email (invalid, "evil@rabbit",
error), Username (disabled), a field separator without content, "Send me product
updates" (horizontal), "I agree to the terms of service" (horizontal, invalid); actions
Submit + Cancel.

## Exceptions

- Checkbox box radius 4 (`rounded-[4px]`), inherited from the checkbox main: the known
  exception (3 instances on Primitives, 2 on the showcase).

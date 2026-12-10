# Switch showcase (Components page)

- Showcase frame Switch **13:1482** has no component of its own: its example is
  `switch` INSTANCE **13:1577** → `switch` set 9:338, variant **state=off** 9:336
  (Primitives). No overrides. 149×24.
- The set is specified in `switch.md` / `switch.bindings.json` (Primitives audit); the
  Cover uses state=on 9:337 (instance 13:2480). Bindings here: `showcase-switch.bindings.json`
  (one LEAVE entry: nothing to bind on the instance).

## shadcn source (`switch.tsx`)

Root `inline-flex shrink-0 items-center rounded-full border border-transparent shadow-xs`,
size default `h-[1.15rem] w-8`, sm `h-3.5 w-6`; checked `bg-primary`, unchecked `bg-input`
(`dark:bg-input/80`); focus-visible ring 3px ring/50; disabled 50%. Thumb `rounded-full
bg-background size-4` (sm size-3), translated `calc(100%-2px)` when checked
(`dark:` checked thumb primary-foreground, unchecked thumb foreground). Demo: `flex items-center space-x-2`
with Label "Airplane mode".

## Anatomy of what is shown (9:336)

```
state=off  COMPONENT horizontal, gap 8, align center   9:336
├─ toggle  GROUP 44×24
│  ├─ Rectangle 2  44×24, radius 50, slate/200   9:327
│  └─ Ellipse 2  20×20, #fff raw   9:329
└─ Label  TEXT `small`, #000 raw "Airplane mode"   9:326
```

Mapping (from switch.md): track off → border/input, on → primary/primary, radius-full,
width → spacing/8, height 18.4 raw; thumb → base/background, spacing/4; label → foreground + ui/label; gap → spacing/2; add shadow/xs.

## Divergences

- Old shadcn size (44×24 track, 20 thumb); v4 is 32×18.4 with a 16 thumb; no `sm` size.
- Track + thumb drawn as a GROUP of shapes rather than an auto-layout frame; no 1 px transparent border.
- Label baked into the switch component (shadcn Switch has no label).
- No focus, disabled, or dark-mode thumb colours; property `state` = on/off (prefer `checked` boolean variant).

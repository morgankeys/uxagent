# Input showcase (frame `Inout`)

Showcase frame: `Inout` 13:1256 (misspelt; title text reads "Input"; header:
showcase-frame.md). No component of its own. Example: INSTANCE `input` **13:1589**, 384×92,
of `input / Size=default, State=default, type=default` **2:283** (set `input` 2:285,
Primitives). Props: label=true, helper text=true, button=true, Size=default,
State=default, type=default. Overrides: `textStyleId` on the helper text (I13:1589;2:273).
Bindings: `showcase-input.bindings.json`.

## Anatomy

```
input  INSTANCE 13:1589  vertical, hug 384×92, gap 6
├─ Email  TEXT I13:1589;2:270  raw Inter Medium 14/20, fill #0f172a raw          ← Label
├─ input/with button  FRAME I13:1589;6:262  horizontal, fill-width, gap 8
│  ├─ default  FRAME 6:263  vertical, fill-width, gap 6
│  │  └─ field  FRAME 6:264  276×40, horizontal, pad 8/56/8/12, counter CENTER, fill #ffffff raw,
│  │     stroke #cbd5e1 (slate-300) 1px OUTSIDE, radius 6
│  │     └─ Email  TEXT 6:265  placeholder, style p-ui (16/24), fill slate/400 style
│  └─ button  FRAME 6:268  (a detached copy of the button, not an instance) 100×40, pad 8/16, gap 10,
│     fill #0f172a raw, radius 6 → "Subscribe" TEXT body-medium #ffffff
└─ Enter your email address  TEXT 2:273  style subtle (override), fill slate/500 style   ← helper text
```

## Raw values

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| I13:1589;2:273 | textStyle | subtle (override of textStyleId) | Typography/text style ui/text-sm (reset to main once bound) | high |

Main values (Primitives audit) map to: label → ui/label + base/foreground; field fill →
none (`bg-transparent`, dark `bg-input/30`); stroke → border/input, INSIDE; radius 6 →
radius-md; pad-left 12 → spacing/3; height 40 → spacing/9 (36); placeholder → ui/text-sm +
muted-foreground; helper → ui/text-sm + muted-foreground; button frame → swap to a button
instance (primary).

## Divergences vs shadcn `input.tsx` (new-york-v4)

- **Height** 40 vs `h-9` (36); placeholder 16/24 vs `text-base md:text-sm` (14/20 on
  desktop); `py-1`, `px-3` (right padding 56 in Figma has no basis).
- **Border** slate-300 OUTSIDE vs `border-input` (inside); no `shadow-xs`; fill white vs
  transparent.
- **States**: set has default / completed / focused / disabled; shadcn adds
  `aria-invalid` (destructive border + `ring-destructive/20`) and focus ring
  `focus-visible:ring-[3px] ring-ring/50` (check the focused variant uses focus/ring).
  The set contains **two variants with the same name** `Size=default, State=completed,
  type=default` (6:296 and 6:341): broken set.
- **Composite**: label, helper text and the "Subscribe" button are baked into the input
  component behind booleans; in shadcn they are separate `Label`, `Button` and text
  (input-with-label, input-with-button, input-with-text demos). The v4 input demo is a
  bare `<Input type="email" placeholder="Email" />`. The button inside is a detached
  frame, not a Button instance.
- **File input** variant (`file:` styles) missing.
- **Frame name** `Inout` → `Input`.

## After UXA-18 cleanup

The example is a \`field\` group (3133:916, 384 wide, gap spacing/3): Label "Email" (ui/label), \`input\` state=placeholder (13:1589), description "Enter your email address." (ui/text-sm, muted-foreground). The Subscribe button is gone (that is Input Group or Button Group).

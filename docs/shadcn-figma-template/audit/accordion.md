# Accordion (Components page showcase)

Showcase frame: `Accordion` 13:1023 (header: see showcase-frame.md). Example: main
COMPONENT `accordion` **6:237** (page Components 4:6598), 498×252. Not a set, no variants,
no component properties, empty description. Bindings: `accordion.bindings.json`.

## Primitives it instances

| Instance | Main | Main id | Props | Overrides |
| --- | --- | --- | --- | --- |
| 6:219 accordion Item | accordion Item / State=closed | 1:53 (set 1:55, Primitives) | State=closed | none ("Is it accessible") |
| 6:223 accordion Item | accordion Item / State=closed | 1:53 | State=closed | label characters → "is it styled" |
| 6:227 accordion Item | accordion Item / State=open | 1:54 | State=open | label → "Is it anymated", body → "Yes. It's animated by default, but you can disable it if you prefer." |

The set `accordion Item` has no component properties: the trigger text and content text
are edited by direct text overrides; there is no TEXT property, no `disabled` / focus state.

## Anatomy

```
accordion  COMPONENT 6:237  vertical, hug×hug, pad 24 all, gap 0, fill #ffffff (raw)
├─ accordion Item 6:219  INSTANCE (closed) 450×56, horizontal, pad 16/0/16/0, gap 18, counter CENTER, fill #ffffff,
│   effect INNER_SHADOW 0,-1 blur 0 #e2e8f0 100% (fake border-bottom)
│  ├─ Is it accessible  TEXT fill-width, raw Inter Medium 16/24, fill #0f172a (raw)
│  └─ chevron-down  FRAME 16×16 (hand-drawn, not an Icons instance), fill hidden
│     └─ Vector 8×4  stroke #0f172a w1.333
├─ accordion Item 6:223  same (closed)
└─ accordion Item 6:227  INSTANCE (open) 450×92, vertical, pad 0/0/16/0, gap 0, fill #ffffff, same inner shadow
   ├─ Accordio item Opened  FRAME 450×56 horizontal pad 16/0/16/0 gap 18 (same as closed row)
   │  ├─ Is it accessible TEXT  Medium 16/24 #0f172a
   │  └─ chevron-down FRAME 16×16 → Vector stroke #0f172a w1.333 (not rotated: open state should be chevron-up / rotate-180)
   └─ content TEXT  "Yes. …"  style subtle (14/20), fill slate/900 style, hug (423 wide, not fill)
```

## Raw values in the main component (6:237) and overrides

| Node | Prop | Current | Bound | Token | Conf. |
| --- | --- | --- | --- | --- | --- |
| 6:237 | fill | #ffffff | no | Theme/base/background, or remove (shadcn root is transparent) | medium |
| 6:237 | padding ×4 | 24 | no | Spacing/spacing/6, or 0 (showcase only) | low |
| 6:219/6:223/6:227 | — | text characters only | — | no raw overrides | — |

Values inside the `accordion Item` mains (1:53, 1:54) belong to the Primitives audit; for
reference, shadcn maps them to: trigger text → ui/text-sm-medium + base/foreground; row
padding 16 → spacing/4; gap 18 → spacing/4 (gap-4); chevron → muted-foreground, 16px
(size-4); item border → stroke-bottom border/border (not an inner shadow); content text →
ui/text-sm + base/foreground; content bottom padding 16 → spacing/4; item fill → none.

## Divergences vs shadcn `accordion.tsx` (new-york-v4)

- **Trigger text size**: Figma 16/24 medium, shadcn `text-sm font-medium` (14/20). Raw font,
  no style.
- **Border**: shadcn `AccordionItem` is `border-b last:border-b-0`. Figma fakes it with an
  INNER_SHADOW 0,-1 #e2e8f0 on every item, including the last one (should have none).
  Effects cannot bind to a colour variable cleanly; use a bottom stroke bound to
  border/border and hide it on the last item (boolean or `last` variant).
- **Chevron colour**: shadcn `text-muted-foreground`, Figma #0f172a. It is a hand-drawn
  frame, not an instance of `icon/chevron-down` from the Icons page.
- **Open state**: chevron not rotated (shadcn rotates 180° when open). Content is
  `pt-0 pb-4 text-sm` ✓ (pad-bottom 16, subtle 14/20) but the content text hugs instead of
  filling the width.
- **Gap**: 18 vs `gap-4` (16). `items-start` in shadcn vs CENTER in Figma (only differs
  for multi-line triggers).
- **States missing**: hover (`hover:underline`), focus-visible ring (`focus/ring`),
  disabled (opacity 50%). Only closed/open exist.
- **No component properties** for the trigger label, content text, or open/closed on the
  composite; the composite is a fixed three-item example.
- **Wrapper**: the composite adds 24px padding and a white fill that shadcn's
  `Accordion` (`w-full`) does not have.
- **Copy typos**: "anymated" (6:227), layer `Accordio item Opened`, lowercase "is it
  styled". shadcn demo copy: "Is it accessible?", "Is it styled?", "Is it animated?".
- Slate theme colours (#0f172a, #e2e8f0) to be rebound to neutral roles.

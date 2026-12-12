# select + select options (Components page)

- Components (both single COMPONENTs, no properties), page Components, in showcase frame
  Select 13:1448 inside `Frame 7` 13:2111 (vertical, gap 6):
  - `select` **8:302** (trigger) 204×40.
  - `select options` **13:2034** (content) 204×510.
- Primitives they instance: `icon/chevron-down` 4:4969 (Icons page, trigger), `menu item`
  set 4:6163 (State=default 4:6157 ×14 incl. hidden; State=hover 4:6337 ×4 incl. 3 hidden;
  State=diabled 4:6553 ×1), `icon/check` 4:4966 (via the hover item's `icon` swap),
  `section items` set 2:257 type=divider 2:199 (×3, one hidden). See `menu-item.md`,
  `section-items.md`, `icons.md`.
- Bindings: `select.bindings.json` (98 entries: trigger, content, every section frame and
  every item override).

## shadcn source (`select.tsx`)

- SelectTrigger: `flex w-fit items-center justify-between gap-2 rounded-md border border-input
  bg-transparent px-3 py-2 text-sm whitespace-nowrap shadow-xs`, `data-[size=default]:h-9`,
  `data-[size=sm]:h-8`, `data-[placeholder]:text-muted-foreground`, focus-visible `border-ring
  ring-[3px] ring-ring/50`, `aria-invalid:border-destructive ring-destructive/20`, disabled 50%,
  `dark:bg-input/30 dark:hover:bg-input/50`; icon ChevronDown `size-4 opacity-50` (svg text-muted-foreground).
- SelectContent: `min-w-[8rem] rounded-md border bg-popover text-popover-foreground shadow-md`,
  position `item-aligned` (default) or `popper` (sideOffset 4, `h-[var(--radix-select-trigger-height)]`).
  Viewport `p-1`. Scroll up/down buttons `py-1` with size-4 chevrons.
- SelectLabel `px-2 py-1.5 text-xs text-muted-foreground`.
- SelectItem `gap-2 rounded-sm py-1.5 pr-8 pl-2 text-sm`, focus `bg-accent text-accent-foreground`,
  disabled 50%; check indicator `absolute right-2 size-3.5` with CheckIcon `size-4`.
- SelectSeparator `-mx-1 my-1 h-px bg-border`.

## Showcase layout

Trigger ("Select an option", chevron) and, 6 px below, the open list: Fruits (label),
Apple, Banana, Blueberry, Grapes (hover + check), Pineapple; divider; Vegetables (label),
Auberigine, Broccoli, Carrot (disabled), Leek; divider; Meat (label), Beef, Chicken, Lamb.

## Anatomy

```
select  COMPONENT  horizontal, fill-width×hug, pad 8/12, gap 10, align center, radius 6,
        fill #fff raw, stroke slate/300 1 inside   8:302
├─ Select an option  TEXT `body` (14/24), slate/900, fill-width   8:298
└─ icon/chevron-down  INSTANCE → 4:4969, 16×16; override: vector stroke style → slate/400   8:300

select options  COMPONENT  horizontal, radius 6, no fill, stroke slate/100 1 OUTSIDE, effect `shadow`   13:2034
└─ Frame 3  vertical, fill   13:1818
   ├─ title section  FRAME pad 5/5/0/5, fill #fff   13:1919
   │  └─ menu item → 4:6157 "Fruits" (paddingLeft 32 override; text fill+font override → slate/900 subtle-medium)
   ├─ top section  FRAME pad 0/5/5/5, fill #fff   13:1819
   │  ├─ menu item → 4:6157 Apple / Banana / Blueberry / Pineapple (paddingLeft 32, radius 0 overrides)
   │  ├─ menu item → 4:6337 Grapes (hover: slate/100, radius 6, left icon = icon/check, pad 8)
   │  └─ menu item → 4:6337 "More Tools"  HIDDEN
   ├─ section 1  INSTANCE → 2:199 divider (Line slate/100)
   ├─ title section 13:1949 "Vegetables" / top section 13:1962 (Auberigine, Broccoli,
   │  Carrot → 4:6553 disabled, Leek, hidden More Tools)
   ├─ section items 13:1829 divider
   ├─ title section 13:2001 "Meat" / top section 13:2008 (Beef, Chicken, Lamb, hidden More Tools)
   ├─ section items 13:1832  HIDDEN
   └─ bottom section 13:1833  HIDDEN (Pedro Duarte, Colm Tuite, Pietro Schirano)
```

Menu item main (4:6157): horizontal, pad 6/8/6/8, gap 8, fill #fff; hidden "⇤" text;
icon/mail 16 (strokes slate/700); label `subtle-medium` slate/700; shortcut `detail`
slate/500; secondary icon chevron-right. Booleans left icon / right icon / right text,
INSTANCE_SWAP icon / secondary icon, TEXT label / right label.

## Raw values and tokens (summary; full list in the JSON)

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 8:302 | fill | #fff raw | Theme/base/background (code: transparent) | medium |
| 8:302 | stroke | slate/300 | Theme/border/input | high |
| 8:302 | radius / pad / gap / height | 6 / 8·12 / 10 / 40 | radius-md / spacing/2·3 / spacing/2 / spacing/9 | high |
| 8:302 | effect | none | Effect shadow/xs | high |
| 8:298 | fill / text | slate/900, body 14/24 | muted-foreground (placeholder) / ui/text-sm | high |
| I8:300;4:1220 | stroke | slate/400 | muted-foreground + icon opacity 50% | high |
| 13:2034 | fill / stroke / radius / effect | none, slate/100 outside, 6, `shadow` | popover / border (inside) / radius-md / shadow/md | high |
| section frames | fill / padding | #fff, 5 | remove / spacing/1 | medium |
| group labels (Fruits…) | paddingLeft, fill, text | 32, slate/900, subtle-medium | spacing/2, muted-foreground, ui/text-xs | high |
| items | paddingLeft / paddingRight / radius | 32 / 8 / 0 | spacing/2 / spacing/8 / radius-sm | high |
| Grapes 13:1933 | fill, radius, check stroke | slate/100, 6, slate/700 | accent, radius-sm, muted-foreground | high/medium |

## Divergences

- **Check on the wrong side**: items use pl-8 with the check on the left (old shadcn); v4
  uses `pl-2 pr-8` with the check at `right-2`.
- Group labels are styled darker and medium (slate/900 subtle-medium) instead of
  `text-xs text-muted-foreground`.
- Trigger: 40 high (h-9 = 36), text uses `body` (line height 24), placeholder dark instead of
  muted, chevron slate/400 without 50% opacity, no shadow-xs, white fill (code transparent),
  no size `sm` variant, no focus / invalid / disabled / open states. Two separate components
  (trigger + list) instead of one set with an `open` state.
- Content border slate/100 outside, sections padded 5 with their own white fills; items radius 0
  except the hovered one; selected item and hover state conflated (Grapes is both).
- Instance swap `icon` default is `icon/mail`, and the left-icon slot is reused as the check indicator.
- **Hidden junk**: 3 hidden "More Tools" items (13:1823, 13:1968, 13:2013), hidden divider
  13:1832 and hidden "bottom section" 13:1833 with people names — copied from the dropdown menu.
- Copy typo "Auberigine"; menu-item variant value typo "diabled"; `State` has both
  "default" and "Default".
- Width 204 fixed for both; content `min-w-[8rem]` and matches trigger width via `--radix-select-trigger-width`.
- No scroll buttons.

## UXA-21 group 3 (2026-12-12): Select parts

New primitives in section `02 · Menus & navigation`, bound to Theme, Spacing and Radius
variables, `ui/*` text styles and `shadow/*` / `focus/*` effect styles:

| Part | Node | API |
| --- | --- | --- |
| select trigger | 3170:721 | `size` default (h-9) / sm (h-8) × `state` placeholder, filled, focus, invalid, disabled; TEXT `placeholder` ("Select a fruit", shown in placeholder and disabled) and `value` ("Apple", shown in the others) |
| select item | 3170:746 | `state` default, highlighted (`accent`), selected (check right, `muted-foreground` per the source), disabled; TEXT `label`, BOOLEAN `show icon`, INSTANCE_SWAP `icon` |
| select label | 3170:747 | TEXT `label`; `ui/text-xs`, `muted-foreground` |
| select separator | 3170:749 | a `separator` instance (3164:658, `border/border`, 1px) with `my-1` |
| select scroll button | 3170:757 | `direction` up / down |
| select content | 3170:758 | popper content: `popover`, `border`, `radius-md`, `shadow/md`, `p-1`; slot `items` (Fruits label + 5 items) |

Trigger: `shadow/xs`, `border/input`, `radius-md`, chevron `muted-foreground` at 50%
opacity; focus `border/ring` + `focus/ring`; invalid `destructive` + `focus/ring-destructive`;
disabled 50% layer opacity. The open state is a composition (trigger + content), as in
the Select showcase 13:1448, not a variant. `position` item-aligned is not drawn.

The old `select` (8:302) and `select options` (13:2034) had no instances; they were moved
into section 02 (not deleted) and are superseded by the parts above.

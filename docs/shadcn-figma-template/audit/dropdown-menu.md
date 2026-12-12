# Dropdown Menu (Components page showcase)

Showcase frame: `Dropdown Menu` 13:1236 (header: showcase-frame.md). Example: main
COMPONENT `dropdown menu` **4:6588** (parent: the showcase frame, page Components 4:6598),
224×424. Not a set, no variants, no component properties, empty description. Bindings:
`dropdown-menu.bindings.json`.

## Primitives it instances

| Main | Id | Used by |
| --- | --- | --- |
| menu item / State=Default, type=section title | 12:349 (set 4:6163, Primitives) | 4:6364 "My Account" |
| menu item / State=default, type=default | 4:6157 | 13:337 Profile Item, 4:6375 Biling, 4:6386 Settings, 4:6396 Keyboard shortcuts, 4:6477 Team, 4:6478 Invite users, 4:6479 New team, 4:6526 Github, 4:6527 Suppor, 4:6571 Log out |
| menu item / State=diabled, type=default | 4:6553 | 4:6528 API |
| section items / type=divider | 2:199 (set 2:257) | 13:347, 4:6413, 4:6523 |
| Icons | user 4:5647, credit-card 4:5056, settings 4:5518, keyboard 4:5296, users 4:5648, plus 4:5460, cloud 4:5026, log-out 4:5343, chevron-right 4:4973 | left / secondary icons |

See command.md for the `menu item` property list.

## Anatomy

```
dropdown menu  COMPONENT 4:6588  vertical, hug×hug 224×424, gap 0, counter CENTER, NO fill, stroke slate/100 style 1px INSIDE,
│   radius 6, effect style `shadow`
├─ Frame 3  FRAME 13:349  pad 5, gap 10, fill #ffffff
│  └─ 4:6364 "My Account"  section title, pad-left override 8                      ← DropdownMenuLabel
├─ section items 13:347  divider (Line 246 wide inside a 224 frame: layoutAlign override missing → overflows)
├─ Section  FRAME 4:6383  pad 5, fill #ffffff                                        ← DropdownMenuGroup
│  ├─ 13:337 Profile Item   icon/user, right text "⌘⇧B︎"
│  ├─ 4:6375 Biling         icon/credit-card, "⌘⇧B︎"
│  ├─ 4:6386 Settings       icon/settings, "⌘⇧B︎"
│  └─ 4:6396 Keyboard shortcuts  icon/keyboard (vectors mixed slate-700 / slate-600), "⌘⇧B︎"
├─ section items 4:6413  divider
├─ Section  FRAME 4:6476  pad 5, fill #ffffff                                        ← DropdownMenuGroup
│  ├─ 4:6477 Team           icon/users (2 vectors left black)
│  ├─ 4:6478 Invite users   icon/credit-card (wrong), right icon chevron-right        ← SubTrigger
│  └─ 4:6479 New team       icon/plus, "⌘⇧B︎"
├─ Section  FRAME 4:6525  pad 0/5/0/5 (no top/bottom), fill #ffffff                  ← (no separator before it)
│  ├─ 4:6526 Github         icon/users (wrong icon)
│  ├─ 4:6527 Suppor         icon/credit-card, right icon chevron-right (wrong: Support is a plain item)
│  └─ 4:6528 API            diabled: icon + label 50% opacity, icon/cloud
├─ section items 4:6523  divider
└─ Frame 2  FRAME 4:6584  pad 5, gap 10, fill #ffffff
   └─ 4:6571 Log out        icon/log-out (one vector black), "⌘⇧B︎"
```

## Raw values and tokens (main 4:6588 + overrides)

| Node | Prop | Current | Bound | Token | Conf. |
| --- | --- | --- | --- | --- | --- |
| 4:6588 | fill | none | — | add Theme/popover/popover | high |
| 4:6588 | stroke | #f1f5f9 inside | style slate/100 | Theme/border/border | high |
| 4:6588 | radius | 6 | no | Radius/radius-md | high |
| 4:6588 | effect | `shadow` | style | Effect shadow/md | high |
| 4:6588 | width | 224 | — | LEAVE (`w-56`; spacing/56 not in the contract scale) | high |
| 4:6588 | padding | 0 | — | Spacing/spacing/1 all sides (`p-1`) | high |
| 13:349, 4:6383, 4:6476, 4:6525, 4:6584 | fill | #ffffff | no | Theme/popover/popover (or none) | high |
| same | padding | 5 (4:6525 only L/R) | no | Spacing/spacing/1 → move to root, groups 0 | high |
| 13:349, 4:6584 | gap | 10 (one child) | no | LEAVE → remove | high |
| 4:6364 | pad-left | 8 (override, main 32) | — | Spacing/spacing/2 | high |
| 21 icon vectors (list in JSON) | stroke | #334155 (override) | style slate/700 | Theme/muted/muted-foreground | high |
| I4:6396;4:6249;4:2755–2761 | stroke | #475569 (override) | style slate/600 | Theme/muted/muted-foreground | high |
| users 4:4400/4401 (×2), log-out 4:2998 | stroke | #000000 (not overridden) | no | Theme/muted/muted-foreground | high |
| I4:6528;4:6555 | opacity | 0.5 | — | LEAVE (disabled) | high |

## Divergences vs shadcn `dropdown-menu.tsx` (new-york-v4)

- **Content box**: shadcn `rounded-md border bg-popover p-1 shadow-md min-w-[8rem]`
  (demo `w-56`). Figma: no root fill, slate-100 border, p5 per section, root padding 0.
- **Separators**: `-mx-1 my-1 h-px bg-border`; Figma slate-100, no margins, and the first
  divider (13:347) is 246 wide in a 224 menu (missing `layoutAlign` override) and is
  clipped by nothing (root clip off).
- **Missing separator** between the "Team" group and the "Github / Support / API" group
  (v4 demo has one) and the last section has no top/bottom padding.
- **Label** "My Account": `suble - semibold` 14/20 600 slate-700 vs `px-2 py-1.5 text-sm
  font-medium` (500, popover-foreground).
- **Item text** medium slate-700 vs `text-sm` (400); icons slate-700/600/black vs
  `text-muted-foreground`; shortcuts all "⌘⇧B︎" placeholders (v4 demo: ⇧⌘P, ⌘B, ⌘S, ⌘K,
  ⌘+T, ⇧⌘Q) and not `tracking-widest`.
- **Sub menu**: "Invite users" sub-trigger uses a credit-card icon (demo has no icon) and
  no `DropdownMenuSubContent` (`shadow-lg`) example; "Support" wrongly shows a chevron.
- **Missing item types**: `DropdownMenuCheckboxItem`, `RadioGroup`/`RadioItem`,
  `variant="destructive"` (text-destructive, focus bg-destructive/10), inset items.
- **Disabled** "API": main fades icon+label only; shadcn fades the whole item.
- **Hover/focus** (`focus:bg-accent focus:text-accent-foreground`) not shown on any row.
- **Trigger** (Button variant outline "Open") not shown.
- **Copy typos**: "Biling", "Suppor", "Profile Item"; "Github" → "GitHub" with a users icon.
- **Icon colours** set per vector by strokeStyleId overrides; several vectors were missed.
  Bind icon colour once in the menu item main.

## UXA-21 group 4 (2026-12-12): rebuilt from the menu parts

The showcase example is now a frame (3182:2787) following shadcn's `dropdown-menu-demo`:
an outline "Open" button, a `menu content` instance (224, `shadow/md`) whose `items` slot
holds a `menu label` ("My Account"), `menu item`s with shortcuts (Profile ⇧⌘P, Billing
⌘B, Settings ⌘S, Keyboard shortcuts ⌘K), `section items` dividers, a `menu sub trigger`
(Invite users, open), New Team ⌘+T, GitHub, Support, API (disabled) and Log out ⇧⌘Q.
The open sub-menu is a `menu content` type=sub-content (Email, Message, divider, More…)
4px to the right of the trigger.

The old `dropdown menu` 4:6588 was moved to section `02 · Menus & navigation` on
Primitives as `dropdown menu (old, superseded)`, not deleted; the Cover instance
(13:2363) still points at it.

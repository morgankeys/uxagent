# Command (Components page showcase)

Showcase frame: `command` 55:1102 (lowercase; header: showcase-frame.md). Example: main
COMPONENT `command` **57:1305** (parent: the showcase frame, page Components 4:6598),
690×320. Not a set, no variants, no component properties, empty description. Bindings:
`command.bindings.json`.

## Primitives it instances

| Main | Id | Used by |
| --- | --- | --- |
| `menu item` set | 4:6163 (Primitives) | all rows |
| ↳ State=default, type=default | 4:6157 | 55:1130 (search row), 57:1185, 57:1214, 57:1246, 57:1247, 57:1248 |
| ↳ State=hover, type=default | 4:6337 | 57:1163 ("Calendar", the selected row) |
| ↳ State=Default, type=section title | 12:349 | 57:1153 ("Suggestions"), 57:1245 ("Settings") |
| `section items` set / type=divider | 2:199 (set 2:257) | 57:1239, 57:1242 |
| Icons (Icons page) via the menu item `icon` swap | search 4:5509, calendar 4:4953, smile 4:5556, calculator 4:4940, user 4:5647, credit-card 4:5056, settings 4:5518 | left icons |

`menu item` component properties (from instances): `label` TEXT, `right label` TEXT
(default "⌘⇧B︎"), `left icon` BOOLEAN, `right text` BOOLEAN, `right icon` BOOLEAN, `icon`
INSTANCE_SWAP, `secondary icon` INSTANCE_SWAP (default chevron-right 4:4973). Variants:
`State` = default | hover | diabled (typo) | Default (capital, section-title only),
`type` = default | section title. The section-title rows set `label`="Menu Item" and
override the heading text's characters directly (heading text is not wired to `label`).

## Anatomy

```
command  COMPONENT 57:1305  vertical, hug×hug (690×320), gap 0, counter CENTER, NO fill, stroke slate/200 style 1px OUTSIDE,
│   radius 6, effect style `shadow` (0,4 blur 6 #000 9%), clip off
├─ Search  FRAME 57:1304  vertical, fill-width, pad 0/8/0/8, gap 10, fill #ffffff raw, radius 8/8/0/0      ← CommandInput wrapper
│  └─ menu item 55:1130  INSTANCE default/default 672×40, overrides: pad T/B 10, label "Type a command or search..."
│     ├─ icon/search  INSTANCE (opacity 0.5 override), vectors stroke slate/900 style (override)
│     └─ Menu Item TEXT  fill slate/400 style (override), opacity 0.5 (override), style subtle (override)
├─ section items 57:1239  INSTANCE divider, 690×0 → Line 1 stroke slate/100 style 1px      ← (should be border-b of the input wrapper)
├─ Frame 9  FRAME 57:1238  vertical, fill-width, pad 6/8/6/8, gap 0, fill `white` style        ← CommandGroup "Suggestions"
│  ├─ menu item 57:1153  section title, pad-left override 8, text "Suggestions" (suble - semibold, slate/700)
│  ├─ menu item 57:1163  hover: fill slate/100, radius 6, icon/calendar, "Calendar" (subtle-medium, slate/700)
│  ├─ menu item 57:1185  default: icon/smile, "Search Emojii"
│  └─ menu item 57:1214  default: icon/calculator, "Calculator"
├─ section items 57:1242  INSTANCE divider                                                     ← CommandSeparator
└─ bottom  FRAME 57:1244  vertical, fill-width, pad 6/8/6/8, fill `white` style, radius 0/0/8/8   ← CommandGroup "Settings"
   ├─ menu item 57:1245  section title "Settings"
   ├─ menu item 57:1246  icon/user, "Profile", right text "⌘P" (detail 12/20 medium, slate/500)
   ├─ menu item 57:1247  icon/credit-card, "Billing", "⌘B︎"
   └─ menu item 57:1248  icon/settings, "Settings", "⌘S︎"
```

Menu item rows (from the mains): horizontal, pad 6/8, gap 8, 32 high, icon 16, label
`subtle-medium` (14/20 medium) slate/700, shortcut `detail` slate/500, hover fill slate/100
radius 6, other states radius 0.

## Raw values and tokens (main 57:1305 + overrides)

| Node | Prop | Current | Bound | Token | Conf. |
| --- | --- | --- | --- | --- | --- |
| 57:1305 | fill | none | — | add Theme/popover/popover (`bg-popover`) | high |
| 57:1305 | stroke | #e2e8f0 OUTSIDE | style slate/200 | Theme/border/border, set INSIDE | high |
| 57:1305 | radius | 6 | no | Radius/radius-lg (demo `rounded-lg`; Command itself `rounded-md`) | medium |
| 57:1305 | effect | `shadow` style | style | Effect shadow/md | high |
| 57:1304 | fill | #ffffff | no | Theme/popover/popover (or none) | high |
| 57:1304 | radius TL/TR | 8 | no | LEAVE → remove; clip on root | medium |
| 57:1304 | pad L/R | 8 | no | Spacing/spacing/3 (`px-3`) | high |
| 57:1304 | height | 40 | — | Spacing/spacing/9 (`h-9`) | high |
| 55:1130 | pad T/B | 10 (override, main 6) | — | LEAVE; rebuild as input part | low |
| I55:1130;4:5778 | fill | #94a3b8 (override) | style slate/400 | Theme/muted/muted-foreground | high |
| I55:1130;4:5778 | opacity | 0.5 (override) | — | LEAVE → reset to 1 | high |
| I55:1130;4:5778 | text | subtle (override) | style | ui/text-sm | high |
| I55:1130;4:6249 | opacity | 0.5 | — | LEAVE (`opacity-50`) | high |
| I55:1130;4:6249;4:3730/3731 | stroke | #0f172a (override) | style slate/900 | Theme/popover/popover-foreground | medium |
| 57:1238, 57:1244 | fill | #ffffff | style `white` | Theme/popover/popover (or none) | high |
| 57:1238, 57:1244 | padding | 6/8/6/8 | no | Spacing/spacing/1 all sides (`p-1`) | high |
| 57:1244 | radius BL/BR | 8 | no | LEAVE → remove; clip on root | medium |
| 57:1153, 57:1245 | pad-left | 8 (override, main 32) | — | Spacing/spacing/2 | high |
| 12 icon vectors (list in JSON) | stroke | #334155 (strokeStyleId override) | style slate/700 | Theme/muted/muted-foreground | high |
| 12 icon vectors (calendar 4:1152/1153, smile 4:3961/3962, calculator 4:1055–1062) | stroke | #000000 (not overridden, from Icons main) | no | Theme/muted/muted-foreground | high |

Row/divider values that come from the Primitives mains (menu item, section items) are
not repeated here; shadcn targets for them are: item `px-2 py-1.5 gap-2 rounded-sm
text-sm` → spacing/2, spacing/1_5, spacing/2, radius-sm, ui/text-sm (normal weight!);
selected `bg-accent text-accent-foreground`; group heading `px-2 py-1.5 text-xs
font-medium text-muted-foreground` → ui/text-xs-medium + muted-foreground; shortcut
`text-xs tracking-widest text-muted-foreground`; separator `-mx-1 h-px bg-border` →
border/border.

## Divergences vs shadcn `command.tsx` (new-york-v4)

- **Input is a menu item**: the search row is a `menu item` instance with padding and
  opacity overrides. shadcn `CommandInput`: wrapper `flex h-9 items-center gap-2 border-b
  px-3`, SearchIcon `size-4 shrink-0 opacity-50`, input `h-10 py-3 text-sm
  placeholder:text-muted-foreground`. Build a dedicated `command input` part.
- **Double-faded placeholder**: slate-400 *and* 50% opacity; shadcn is
  muted-foreground at 100%.
- **Separator under the input** is a divider instance; shadcn uses the wrapper's
  `border-b`. Separators are slate-100 instead of `--border`.
- **Group padding** 6/8 vs `p-1` (4); items 672 wide inside 690 (8px inset each side) vs
  shadcn 4px group padding + item px-2.
- **Item text weight**: `subtle-medium` (500) vs shadcn `text-sm` (400). Item text
  slate-700 vs popover-foreground; icons slate-700 vs muted-foreground.
- **Group heading**: `suble - semibold` 14/20 semibold slate-700 vs `text-xs font-medium
  text-muted-foreground` (12/16, 500).
- **Selected row** uses the `hover` state (slate-100, radius 6): map to accent/accent +
  accent-foreground and radius-sm; shadcn calls it `data-[selected=true]`.
- **Missing parts**: `CommandEmpty` ("No results found.", `py-6 text-center text-sm`),
  disabled item (`data-[disabled=true]:opacity-50`; v4 demo disables "Calculator"),
  `CommandDialog` (Dialog with `p-0`, overlay, title/description sr-only, close button).
  `CommandList` max-h 300 scroll is not represented.
- **Root**: no fill (children paint white), stroke OUTSIDE, children carry corner radii
  instead of the root clipping. Radius 6 vs demo `rounded-lg`.
- **Icon colour overrides** are per-vector strokeStyleId overrides; several vectors in the
  same icon were missed and render #000000 (calendar, smile, calculator). Bind icon colour
  once in the menu item main.
- **Shortcuts**: `⌘P`, `⌘B︎`, `⌘S︎` contain a stray U+FE0E variation selector; shadcn
  `tracking-widest` not applied.
- **Copy**: "Search Emojii" → "Search Emoji". Frame name `command` → `Command`.
- **Variant naming in the menu item set**: `State=diabled` typo, `Default` vs `default`
  duplicates (Primitives audit).

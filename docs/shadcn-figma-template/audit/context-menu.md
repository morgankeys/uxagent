# Context Menu (Components page showcase)

Showcase frame: `Context Menu` 13:1135 (header: showcase-frame.md). Example: main
COMPONENT `context menu` **12:393** (parent: the showcase frame, page Components 4:6598),
256×360. Not a set, no variants, no component properties, empty description. Bindings:
`context-menu.bindings.json`.

## Primitives it instances

| Main | Id | Used by |
| --- | --- | --- |
| menu item / State=default, type=default | 4:6157 (set 4:6163, Primitives) | 12:232 Back, 12:247 Reload, 12:272 Show Bookmark Bar, 12:275 Show Full URLs, 12:374 Pedro Duarte, 12:375 Colm Tuite, 12:387 Pietro Schirano |
| menu item / State=diabled, type=default | 4:6553 | 12:241 Forward |
| menu item / State=hover, type=default | 4:6337 | 12:253 More Tools (with `right icon` = chevron-right 4:4973) |
| menu item / State=Default, type=section title | 12:349 | 12:359 "People " |
| section items / type=divider | 2:199 (set 2:257) | 12:357, 12:267, 12:370 |
| icon/check (Icons) | 4:4966 | left icon of 12:272 |

See command.md for the `menu item` property list.

## Anatomy

```
context menu  COMPONENT 12:393  horizontal (!), hug×hug 256×360, gap 0, NO fill, stroke slate/100 style 1px OUTSIDE, radius 6,
│   effect style `shadow`
└─ Frame 3  FRAME 12:270  vertical, hug, counter CENTER                  ← extra wrapper
   ├─ top section  FRAME 12:269  vertical, fill-width, pad 5, fill #ffffff raw
   │  ├─ 12:232 Back            default, inset (pad-left 32), right text "⌘["
   │  ├─ 12:241 Forward         diabled (label+shortcut at 50% opacity), inset, "⌘]"
   │  ├─ 12:247 Reload          default, inset, "⌘R"
   │  └─ 12:253 More Tools      hover (fill slate/100, radius 6), inset, right icon chevron-right   ← SubTrigger
   ├─ section 1  12:357  divider
   ├─ middle section  FRAME 12:271  pad 5, gap 10, fill #ffffff
   │  └─ Frame 4  FRAME 12:316  vertical, gap 0
   │     ├─ 12:272 Show Bookmark Bar  default, left icon = icon/check, pad-left 8, "⌘⇧B︎"            ← CheckboxItem (checked)
   │     └─ 12:275 Show Full URLs     default, inset, no right text                                  ← CheckboxItem (unchecked)
   ├─ section items 12:267  divider
   ├─ title section  FRAME 12:369  pad 5, gap 10, fill #ffffff
   │  └─ 12:359 "People "  section title (pad-left 32 = inset)                                       ← Label inset
   ├─ section items 12:370  divider
   └─ bottom section  FRAME 12:372  pad 5, gap 10, fill #ffffff
      └─ Frame 4  FRAME 12:373  vertical
         ├─ 12:374 Pedro Duarte    default, inset, `icon` = check but left icon off                    ← RadioItem (checked)
         ├─ 12:375 Colm Tuite      default, inset                                                     ← RadioItem
         └─ 12:387 Pietro Schirano default, inset                                                     ← (extra; v4 demo has 2 radio items)
```

## Raw values and tokens (main 12:393 + overrides)

| Node | Prop | Current | Bound | Token | Conf. |
| --- | --- | --- | --- | --- | --- |
| 12:393 | fill | none | — | add Theme/popover/popover | high |
| 12:393 | stroke | #f1f5f9 OUTSIDE | style slate/100 | Theme/border/border, INSIDE | high |
| 12:393 | radius | 6 | no | Radius/radius-md | high |
| 12:393 | effect | `shadow` | style | Effect shadow/md | high |
| 12:393 | padding | 0 | — | Spacing/spacing/1 (`p-1`) on all sides | high |
| 12:269, 12:271, 12:369, 12:372 | fill | #ffffff | no | Theme/popover/popover (or none) | high |
| same | padding ×4 | 5 | no | Spacing/spacing/1 → move to root, sections 0 | high |
| 12:271, 12:369, 12:372 | gap | 10 (one child) | no | LEAVE → remove | high |
| 9 items | pad-left | 32 (override) | — | Spacing/spacing/8 (`data-[inset]:pl-8`) | high |
| 12:272 | pad-left | 8 (override) | — | Spacing/spacing/8 after rebuild as checkbox item | high |
| 9 items | pad-right | 8 (override = main) | — | Spacing/spacing/2 | high |
| 8 items | radius | 0 (override pinned) | — | Radius/radius-sm (`rounded-sm`) | high |
| 12:241, 12:275, 12:375, 12:387 | opacity | 1 (override) | — | LEAVE → reset | high |
| I12:241;4:6557 | fill | #64748b (override) | style slate/500 | Theme/muted/muted-foreground | high |
| I12:275/375/387;4:5778 | fill | #334155 (override, same as main) | style slate/700 | Theme/popover/popover-foreground (reset) | high |
| I12:272;4:6249;4:1210 | stroke | #334155 (override) | style slate/700 | Theme/popover/popover-foreground (check indicator = currentColor) | medium |

## Divergences vs shadcn `context-menu.tsx` (new-york-v4)

- **Content box**: shadcn `rounded-md border bg-popover p-1 shadow-md min-w-[8rem]`.
  Figma: no root fill, slate-100 OUTSIDE stroke (`--border` is neutral-200), padding 5 on
  each section instead of 4 on the root, extra horizontal root + `Frame 3` wrapper.
- **Separators** `-mx-1 my-1 h-px bg-border`: Figma divider has no vertical margin (the
  5px section padding stands in) and is slate-100.
- **Checkbox items** (`ContextMenuCheckboxItem`: `pl-8 pr-2`, indicator `absolute left-2
  size-3.5` with CheckIcon size-4) are faked: "Show Bookmark Bar" puts the check as an
  inline left icon with 8px left padding; "Show Full URLs" is a plain inset item.
- **Radio items** (`ContextMenuRadioItem`, CircleIcon `size-2 fill-current` indicator) are
  missing: "Pedro Duarte" should show the dot; it is a plain inset item with the icon
  hidden. No radio-group semantics.
- **Label** "People" uses `suble - semibold` slate-700 (14/20, 600); shadcn label is
  `px-2 py-1.5 text-sm font-medium text-foreground` (`data-[inset]:pl-8`). Trailing space
  in "People ".
- **Sub-trigger** is the `hover` state with a chevron; shadcn sub-trigger shows
  `data-[state=open]:bg-accent`. No sub-content (`shadow-lg`) shown.
- **Destructive variant** (`data-[variant=destructive]`, text-destructive,
  focus bg-destructive/10) missing; v4 demo has none either, but the API has it.
- **Item text**: medium weight slate-700 vs `text-sm` (400) popover-foreground; shortcut
  `detail` (12/20 medium slate-500) vs `text-xs tracking-widest text-muted-foreground`
  (12/16, 400).
- **Item radius** pinned to 0 by override (shadcn `rounded-sm` on every item).
- **Redundant overrides**: opacity (1) and text fills (same slate-700) on several items.
- **Shortcut copy**: v4 demo uses `⌘[`, `⌘]`, `⌘R`, `⌘⇧B` ✓; ⌘⇧B has U+FE0E.
- **Disabled** "Forward": the main fades only the label and shortcut; shadcn fades the
  whole item (`data-[disabled]:opacity-50`).
- Width 256 vs demo `w-52` (208) — fine as an example; min-w 128.
- No trigger area shown (v4 demo: dashed `h-[150px] w-[300px] rounded-md border border-dashed
  text-sm` "Right click here").

## UXA-21 group 4 (2026-12-12): rebuilt from the menu parts

The showcase example is now a frame (3182:2971) following shadcn's `context-menu-demo`:
a 300×150 dashed `border/border` area ("Right click here", `radius-md`) with a 208-wide
`menu content` opened inside it: inset items Back ⌘[, Forward ⌘] (disabled), Reload ⌘R,
inset sub trigger More Tools (open), a divider, `menu checkbox item`s Show Bookmarks
(checked) and Show Full URLs, a divider, an inset `menu label` People, and `menu radio
item`s Pedro Duarte (checked) and Colm Tuite. The sub-menu (176 wide) holds Save Page…,
Create Shortcut…, Name Window…, Developer Tools and a destructive Delete.

The old `context menu` 12:393 was moved to section 02 as `context menu (old,
superseded)`, not deleted. The dashed area's dash pattern (4, 4) is a raw stroke setting,
like the component-set outlines.

# menubar and content (Components page)

- Component: `menubar and content` **13:443** (single COMPONENT), page Components, in
  showcase frame Menubar 13:1276. 233×234.
- Primitives it instances: `menubar` 8:325 (→ `menubar item` set 8:314: state=default
  8:312, state=selected 8:313) and `context menu` 12:393 (a COMPONENT on the Components
  page, Context Menu showcase 13:1135), which nests `menu item` set 4:6163 (4:6157 default,
  4:6553 disabled "diabled", 4:6337 hover) and `section items` set 2:257 (type=divider 2:199).
- Specs for those mains: `menubar.md`, `menubar-item.md`, `context-menu.bindings.json`,
  `menu-item.md`, `section-items.md`. This file covers the composite and its overrides.
  Bindings: `menubar-and-content.bindings.json`.

## shadcn source (`menubar.tsx`)

- Menubar: `flex h-9 items-center gap-1 rounded-md border bg-background p-1 shadow-xs`.
- MenubarTrigger: `rounded-sm px-2 py-1 text-sm font-medium`, open/focus `bg-accent text-accent-foreground`.
- MenubarContent: `min-w-[12rem] rounded-md border bg-popover p-1 text-popover-foreground shadow-md`,
  `sideOffset=8`, `alignOffset=-4`.
- MenubarItem: `gap-2 rounded-sm px-2 py-1.5 text-sm`, `data-[disabled]:opacity-50`,
  `data-[inset]:pl-8`, variant destructive. Checkbox/Radio items `pl-8 pr-2 rounded-xs`.
- MenubarLabel `px-2 py-1.5 text-sm font-medium`; Separator `-mx-1 my-1 h-px bg-border`;
  Shortcut `ml-auto text-xs tracking-widest text-muted-foreground`; SubTrigger chevron `ml-auto size-4`.

## Showcase layout

Frame 13:1276 → header → `menubar and content` (centred). Rendered: a menubar File / Edit /
View(selected) / Profile; below it, the View menu open with New Tab ⌘T, New Window ⌘N,
New Incognito Window (disabled), separator, Share ›, separator, Print… ⌘P.

## Anatomy

```
menubar and content  COMPONENT  vertical, hug, pad 0, gap 4, align start   13:443
├─ menubar  INSTANCE → menubar (8:325)  233×40  (no overrides)   13:442
│  └─ 4 × menubar item → 8:312 / 8:313 (File, Edit, View=selected, Profile)
└─ menu bar content  INSTANCE → context menu (12:393)  192×190, fill-width   13:350
   radius 6, stroke slate/100 1 OUTSIDE, effect style `shadow` (from main)
   └─ Frame 3 → top section (pad 5) [New Tab, New Window, New Incognito Window]
      → section items (divider) → middle section (pad 5) [Share ›]
      → section 1 (divider) → title section (pad 5) [Print…]
```

Instance overrides in 13:350: menu item characters (shortcut text ⌘T/⌘N/⌘P),
`layoutAlign`, `paddingLeft/Right` and `cornerRadius` overrides that equal the main
values (8 and 0, i.e. redundant), opacity on "New Incognito Window" (text at 50%), a
redundant fills override on the ⌘N text (still slate/500 style), and
`counterAxisSizingMode` on section frames. No raw value differs from the main except the
disabled opacity.

## Raw values and tokens (composite only)

| Node | Prop | Current | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- |
| 13:443 | itemSpacing | 4 | Spacing/spacing/2 | medium | sideOffset 8 |
| 13:350 | stroke | slate/100 outside (main) | LEAVE here → border/border on the main | high | context-menu audit |
| I13:350;12:247 | opacity | text 0.5 | LEAVE | medium | use a disabled variant (whole item 50%) |
| I13:350;12:241;4:5779 | fill | slate/500 (redundant override) | Theme/muted/muted-foreground | high | reset override |

Main-level mapping to keep consistent (from the Primitives audits): menubar fill →
base/background, stroke slate/300 → border/border, radius → radius-md, pad → spacing/1,
h → spacing/9; trigger selected fill slate/100 → accent/accent, text → accent-foreground;
content fill → popover/popover, item text slate/700 → popover-foreground, shortcut →
muted-foreground + ui/text-xs, shadow → shadow/md.

## Divergences

- Content gap 4 vs sideOffset 8; alignOffset -4 not shown (content is left-aligned with the bar).
- Content border is slate/100 **outside** (lighter than every other border); shadcn border
  = `--border`, drawn inside.
- Content reuses the **context menu** component rather than a menubar content; fine for
  Figma but the sections use padding 5 (p-1 = 4) and items have radius 0 (rounded-sm on focus).
- Menubar has gap 0 (gap-1), padding 5 horizontally (p-1), height 40 (h-9 = 36), no
  shadow-xs; triggers 32 high with px-3 py-1.5 (px-2 py-1) and radius 4 (rounded-sm = 6).
- Item text slate/700 and trigger text #000: in shadcn both inherit foreground/popover-foreground.
- Disabled item shows only the label at 50%; shadcn dims the whole item.
- No checkbox / radio items, labels, inset, destructive variant or sub-menu content shown.
- Shortcut uses `detail` (12/20 medium); shadcn text-xs normal with tracking-widest.

## UXA-21 group 4 (2026-12-12): rebuilt from the menu parts

The Menubar showcase example is now a frame (3182:3131): a `menubar` instance with File
(open), Edit, View and Profiles, and a `menu content` below File, 8px down: New Tab ⌘T,
New Window ⌘N, New Incognito Window (disabled), a divider, a Share sub trigger, a divider
and Print… ⌘P. The old `menubar and content` 13:443 (and the `context menu` it used) moved
to section 02 as superseded, not deleted.

Divergence: shadcn's menubar content is `min-w-[12rem]` (192); the example uses the
`menu content` default width, 224.

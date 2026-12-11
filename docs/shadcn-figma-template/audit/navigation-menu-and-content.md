# navigation menu and content (Components page)

- Component: `navigation menu and content` **13:788** (single COMPONENT), page Components,
  in showcase frame Navigation Menu 13:1286. 499×362.
- Primitives it instances: `navigation menu` 13:764 (→ `navigation menu item` set 13:551:
  13:545 type=dropdown,state=default; 13:546 type=Default,state=selected; 13:547
  type=link,state=selected; 13:549 type=link,state=Default; chevrons → icon/chevron-down
  4:4969, icon/chevron-up 4:4974) and `navigation menu content` set 13:714 (variant
  type=with picture 13:662 used here; type=two columns 13:712), which nests `poster` 13:575
  and `navigation menu content item` set 13:566 (state=Default 13:563, selected 13:564).
- Main specs: `navigation-menu.md`, `navigation-menu-item.md`, `navigation-menu-content.md`,
  `navigation-menu-content-item.md`, `poster.md`. Bindings for this composite:
  `navigation-menu-and-content.bindings.json`.

## shadcn source (`navigation-menu.tsx`)

- Root `relative flex max-w-max flex-1 items-center justify-center`, `viewport` prop (default true).
- List `flex flex-1 items-center justify-center gap-1`.
- Trigger (`navigationMenuTriggerStyle`): `h-9 rounded-md bg-background px-4 py-2 text-sm font-medium`,
  hover/focus `bg-accent text-accent-foreground`, open `bg-accent/50`, focus-visible ring 3px
  ring/50, disabled 50%. Chevron `relative top-[1px] ml-1 size-3`, rotates 180° when open.
- Content `p-2 pr-2.5`, viewport `mt-1.5 rounded-md border bg-popover text-popover-foreground shadow`
  (v4 `shadow` = shadow/sm).
- Link `flex flex-col gap-1 rounded-sm p-2 text-sm`, hover/focus accent, active `bg-accent/50`.
- Indicator (optional arrow) `h-2 w-2 rotate-45 rounded-tl-sm bg-border shadow-md`.
- Demo ListItem: title `text-sm leading-none font-medium`, body `line-clamp-2 text-sm leading-snug
  text-muted-foreground`. v4 demo poster: `rounded-md bg-linear-to-b from-muted/50 to-muted p-6`,
  title `mt-4 mb-2 text-lg font-medium`, body `text-sm leading-tight text-muted-foreground`.

## Showcase layout

Header, then the composite: trigger row "Getting started" (open, slate/100) / "Components" ⌄ /
"Documentation" ⌄; 8 px below, the content panel (499×318) with a gradient poster
(shadcn/ui) and three links (Introduction, Installation, Typography).

## Anatomy

```
navigation menu and content  COMPONENT  vertical, hug, gap 8   13:788
├─ navigation menu  INSTANCE → 13:764  horizontal, gap 0, 435×36   13:787
│  ├─ item → 13:546 (Default/selected)  "Getting started"  pad 8/16, radius 6, fill slate/100
│  ├─ item → 13:545 (dropdown/default)  "Components"  fill #fff, radius 0
│  └─ item → 13:545  "Documentation"
│     each: Group 3 (GROUP) → Frame 3 (horizontal, gap 4) → text (subtle-medium, slate/900) + chevron 12×12
└─ navigation menu content  INSTANCE → 13:662 (type=with picture)  pad 24, gap 10, radius 6,
   fill #fff raw, stroke slate/200 inside, effect `shadow`   13:740
   └─ Frame 6 (horizontal, gap 12)
      ├─ poster INSTANCE → 13:575  188×270 (Rectangle 4 radius 5, linear gradient
      │   #db4e66 → #a24688 (40%) → #4e3aba; Group 5 → Frame 6 gap 20 → Ellipse 22 #fff,
      │   Frame 6 gap 8 → "shadcn/ui" raw Medium 18/24 #fff, body raw Regular 14/18 slate/200)
      └─ Frame 6 (vertical, gap 12) → 3 × content item → 13:563 (pad 12, gap 10, radius 6,
          fill #fff; Frame 7 gap 4 → title `small` #000, body `subtle` slate/500)
```

Instance overrides in the composite: characters on items/links, and a `textStyleId`
override on the three link descriptions that re-applies the same `subtle` style (redundant).

## Raw values and tokens (composite only)

| Node | Prop | Current | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- |
| 13:788 | itemSpacing | 8 | Spacing/spacing/1_5 | medium | viewport mt-1.5 |
| I13:740;13:576/580/584;13:553 | textStyle | subtle (redundant override) | ui/text-sm | high | reset |

Main-level targets (see the Primitives specs): trigger pad → spacing/2 & spacing/4, radius →
radius-md on every variant, default fill → base/background, open fill → accent/accent (50%),
text → foreground / accent-foreground, ui/text-sm-medium; viewport fill → popover, stroke →
border, radius-md, shadow → **shadow/sm** (`shadow`), pad → spacing/2 (v4 p-2); link pad →
spacing/2, radius → radius-sm, title → ui/label, body → ui/text-sm + muted-foreground.

## Divergences

- Variant set 13:551 is muddled: `type` = Default/dropdown/link and `state` = Default/default/selected
  (case duplicates); the "Default" type is really a dropdown trigger. Proposed: `type`
  (dropdown, link) × `state` (default, hover, open, focus, disabled).
- Default triggers have radius 0 and a white fill; shadcn bg-background + rounded-md everywhere.
- Open trigger uses full slate/100; shadcn `bg-accent/50`.
- List gap 0 (gap-1).
- Content padding 24 and inner gaps 12 follow the old docs demo; v4 is p-2 pr-2.5 / gap-2.
- Poster uses a raw pink→purple gradient with white text; v4 demo uses a muted gradient with
  foreground / muted-foreground text and `p-6`. Poster radius 5 (rounded-md = 8).
- Link title uses `small` (14/14) and #000; body leading 20 (leading-snug ≈ 17.5).
- No viewport indicator arrow, no focus ring, no disabled state; Group 3 wrappers are junk.
- Unused variant `type=two columns` (13:712) has sizing FILL/FILL on a top-level component.

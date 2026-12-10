# Binding log

## Primitives page

Page `1:22` in file `GeggzmrjuzaRR0IiOGPp7g`. Entries came from `audit/<name>.bindings.json`
(LEAVE and low-confidence entries dropped), applied with `tools/apply-bindings.js` in five
sequential calls. Leftovers were found with `tools/scan-raw.js` and bound by judgment.

**Totals:** 970 entries attempted, 968 applied, 2 failed (both fixed another way). 36
leftovers bound by judgment, plus 4 poster overrides in `navigation menu content`.

### Entries applied, per component

| Component | Applied | Failed |
| --- | --- | --- |
| button | 211 | 0 (2 `Tailwind/color/white` entries skipped on purpose; see below) |
| input | 290 | 0 |
| textarea | 60 | 0 |
| checkbox | 19 | 0 |
| radio-button | 19 | 0 |
| switch | 20 | 0 |
| avatar | 9 | 0 |
| inline-code | 5 | 0 |
| table-item | 24 | 0 |
| palette | 7 | 0 |
| scroll-list-item | 5 | 0 |
| collapsible | 12 | 0 |
| section-items | 54 | 0 |
| menu-item | 50 | 0 |
| menu-section-title | 16 | 0 |
| tab-item | 18 | 0 |
| accordion-item | 17 | 2 |
| menubar-item | 16 | 0 |
| menubar | 10 | 0 |
| tab-card | 13 | 0 |
| tabs | 3 | 0 |
| navigation-menu-item | 38 | 0 |
| navigation-menu-content-item | 22 | 0 |
| poster | 8 | 0 |
| navigation-menu-content | 21 | 0 |
| navigation-menu | 1 | 0 |

### Failures and how they were fixed

- accordion-item `1:53`, `1:54` stroke → `border/border`: "no solid paint at index 0". The
  bottom border is faked with an INNER_SHADOW (0, -1), not a stroke. Fixed by binding the
  shadow's colour to `Theme/border/border` (`setBoundVariableForEffect`). Not converted to a
  stroke: that is a structural change (see structural notes).

### Leftovers bound by judgment

- menu-section-title: wrapper padding 5 on `4:6346`, `4:6347` → `spacing/1` (4, matches the
  menu content `p-1`); `list` gap 30 on `4:5972`, `4:5977` → `spacing/2` (only hidden
  siblings).
- accordion-item: trigger row `1:28` white fill → `base/background`.
- tab-card: field overrides `I6:382;6:309`, `I6:406;6:309` used paint style `slate/300` →
  `border/input` (same as the main).
- input: focus wrappers `6:369`, `6:380` fill → `base/background`, radius 8 → `radius-md`,
  padding 2 → `spacing/0_5`; wrapper `13:844` radius 6 → `radius-sm`, padding 2 →
  `spacing/0_5`. Hidden texts `6:365`, `13:843` (`slate/900` style) → `base/foreground`,
  `6:376` (`slate/400`) → `muted-foreground`.
- collapsible: icon stroke overrides `I13:2262;13:2236;4:1234/1235`,
  `I13:2282;13:2236;4:1234/1235` (#000) → `base/foreground`. Hidden texts `13:2235`,
  `13:2241`, `13:2249`, `13:2259` used `_merge/body-medium` → `ui/text-sm-medium`.
- page heading texts: `13:1609` "Primitives" (slate/900, raw 30/36 semibold) →
  `base/foreground` + `prose/h2`; `13:1610` (slate/600, raw 20/28) → `muted-foreground` +
  `prose/lead`.
- poster `13:575` (and its instance in navigation menu content, `I13:661;…`): the
  pink/purple gradient `13:567` now has its three stops bound to `popover/popover`,
  `muted/muted`, `muted/muted` (shadcn v4 demo: `from-muted/50 to-muted`), because the
  audited text colours (`popover-foreground`, `muted-foreground`) were unreadable on the old
  gradient. Logo disc `13:568` white → `base/foreground`. Title `13:569` (raw Medium 18/24)
  → `prose/large` (semibold 18/28; there is no lg-medium style).
- Raw values set to the shadcn value (documented exceptions, still raw): checkbox box
  `1:108`, `1:111` radius 2 → 4 (`rounded-[4px]`); inline code `21:1344` radius 3 → 4
  (`rounded`), vertical padding 3 → 3.2 (`py-[0.2rem]`).
- Regression fixed: avatar initials `8:290` wrapped to two lines ("C / N") once the avatar
  became 32px and the text took `ui/text-sm`; set it to auto width, centred.

No paint styles and no `_merge/*` text styles remain on the page (hidden layers included).

### Remaining raw values (final scan-raw: 66)

- 48 on the component-set container frames (radius 5, padding 10–30, gap 10–40 on button,
  section items, menu item, menu section title, tab item, accordion, menubar item, nav menu
  item, nav menu content item, nav menu content, switch, textarea, input, avatar, checkbox,
  radio button, collapsible, table item). Figma's set outline frame: presentation only.
- button `1:87`, `13:906` destructive text #fff: shadcn hardcodes `text-white`; the
  Tailwind primitive must not be used and there is no `destructive-foreground` token.
  **Needs a decision.**
- button `1:90`, `1:92`, `13:913` white fill at 0% opacity: invisible.
- menu-section-title `list` `4:5972`, `4:5977` radius 5: invisible (same fill as the parent);
  shadcn's label has no radius.
- accordion-item `1:53`, `1:54` INNER_SHADOW without an effect style (colour bound to
  `border/border`): the faked border.
- tabs `6:212` padding 5: shadcn hardcodes `p-[3px]` (off scale). Figma is 5, not 3.
- checkbox `1:108`, `1:111` radius 4 and inline code `21:1344` radius 4, padding 3.2:
  shadcn arbitrary values.
- Not counted by scan-raw: icon vectors on the Icons page, stroke weights, image fills,
  palette swatch bound to `Tailwind/color/neutral/50` (it documents a primitive; kept).

### Dark mode check

Temporary frame with instances of button (default, outline, destructive, secondary, ghost,
with icon), input (default, focused), menu item (3), menu section title, tabs and tab card,
explicit Theme mode Dark; deleted afterwards. Everything reads well except the destructive
button: white text on `red-400` is low contrast (about 2.6:1). shadcn uses
`dark:bg-destructive/60` there, which the Figma variant does not model.

### Structural problems noted (not changed)

- accordion-item: the bottom border is an inner shadow, not a 1px bottom stroke.
- checkbox: the box is a 14px RECTANGLE (shadcn 16px frame with a check icon); the audit
  binding resized it to 16.
- input: a composite (label, field, button, description); the button is a detached frame,
  not a button instance; focus is shown with wrapper frames rather than `focus/ring`.
- poster: no auto layout (absolute group), two frames both named "Frame 6".
- palette: hex label is static text and goes stale; outer component has no auto layout.
- menu-section-title: a wrapper with padding around the `list` row that shadcn does not
  have; duplicate popover fills.
- tabs: list padding 5 vs shadcn 3px.

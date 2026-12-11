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

## Components page

Page `4:6598`. Entries came from the 29 `audit/<name>.bindings.json` maps for this page
(LEAVE and low-confidence entries dropped). Skipped on purpose: every `tooltip` entry
(`13:896`, `13:894` were restyled by hand), the dialog entries for the old inputs `4:328`,
`4:325` (replaced by `input` instances), and slider `13:2118` → `Tailwind/color/white`
(see below). Applied with `tools/apply-bindings.js` (verbatim body, compact `ENTRIES`) in
two sequential calls: the 27 showcase headers, then all component examples.

**Totals:** 786 entries attempted, 782 applied, 4 failed (all fixed another way). 43
leftovers bound or set by judgment. Two layout regressions fixed (progress, slider).

### Entries applied, per map

| Map | Applied | Failed |
| --- | --- | --- |
| showcase-frame (13 headers) | 182 | 0 |
| showcase-frame-2 (14 headers) | 196 | 0 |
| accordion | 1 | 0 |
| alert-dialog | 15 | 0 |
| dialog | 23 | 0 (8 entries for `4:328`/`4:325` not sent) |
| command | 47 | 1 |
| context-menu | 58 | 1 |
| dropdown-menu | 64 | 1 |
| hover-card | 29 | 0 |
| showcase-aspect-ratio | 1 | 0 |
| showcase-input | 1 | 0 |
| label | 8 | 0 |
| menubar-and-content | 2 | 0 |
| navigation-menu-and-content | 4 | 0 |
| popover | 16 | 0 |
| progress | 6 | 0 |
| radio-group | 2 | 0 |
| scroll-area | 17 | 0 |
| select | 81 | 1 |
| separator | 17 | 0 |
| slider | 10 | 0 (Tailwind white entry not sent) |
| tabs-and-content | 2 | 0 |
| showcase-avatar, -button, -checkbox, -collapsible, -switch, -textarea | 0 | 0 (no high/medium entries: the examples are instances of already-bound mains) |
| tooltip | skipped | (done by hand) |

The "View docs" labels (`I<button>;1:59`) got `ui/text-sm-medium`, which also clears the
detached underline/font overrides; the hyperlink, characters and the 96×40 size overrides
remain.

### Failures and how they were fixed

- command `57:1305`, context-menu `12:393`, dropdown-menu `4:6588`, select options
  `13:2034` fill → `popover/popover`: "no solid paint at index 0". The content roots had no
  fill (the inner sections carry it), so with their `p-1` padding the page background showed
  as a 4px ring inside the border in Dark mode. Added one solid fill bound to
  `popover/popover` (shadcn's `bg-popover` on the content).

### Leftovers bound by judgment

- Showcase title rows (27, e.g. `13:1022`, `13:1028` … `13:1553`): gap 45 → `spacing/12`
  (48). Row becomes 584 + 48 + 96 = 728, exactly the header/divider width; no
  SPACE_BETWEEN restructure needed.
- select: option-list sections `13:1919`, `13:1949`, `13:2001` (title) and `13:1819`,
  `13:1962`, `13:2008` (top) raw #ffffff → `popover/popover`; wrapper `Frame 7` `13:2111`
  gap 6 → `spacing/1_5`.
- command: `Search` `57:1304` (8/8/0/0) and `bottom` `57:1244` (0/0/8/8) corners →
  `radius-lg`, matching the container `57:1305` (`rounded-lg`).
- accordion showcase wrapper `6:237`: padding 24 → `spacing/6` (fill was already in the map).
- progress `13:1646`, `13:1647` and slider `13:2117`: radius 40 → `radius-full`.
- progress track `13:1646`: paint opacity 20% (`bg-primary/20`; it was bound to `primary`
  at 100%, so track and indicator were the same black bar).
- slider thumb `13:2118`: paint style `white` removed, set to raw #ffffff. shadcn's thumb is
  `bg-white` in both themes; a Theme token would turn it dark in Dark mode, and the brief
  forbids the Tailwind primitive. **Needs a decision** (same question as the destructive
  button's `text-white`).
- label checkbox `21:1140`: radius 2 → raw 4 (`rounded-[4px]`, documented exception).

### Regressions fixed after screenshots

- progress `13:1649`: binding the root height to `spacing/2` (16 → 8) scaled its SCALE-
  constrained rectangles to 4px. Re-bound `13:1646`/`13:1647` to `spacing/2` at 8px, y 0.
- slider `13:2119`: same effect (track 12px, thumb at y −6). Track `13:2116`/`13:2117` →
  `spacing/1_5` (6px) at y 5, thumb y 0, so the 16px thumb is centred on the track.
- No clipping, collapsed layouts, white-on-white or invisible icons found on the 27
  showcase frames; menu icons render muted-foreground/popover-foreground (checked in Dark
  too).

### Remaining raw values (final scan-raw: 12)

- slider thumb `13:2118` fill #ffffff: shadcn `bg-white` (decision above).
- tabs `13:490` padding 5 ×4: inherited from the Primitives tabs list (shadcn `p-[3px]`;
  Figma still 5, see Primitives notes).
- tooltip `13:896` gap 10 and arrow `3118:812` radius 2: the hand-built tooltip, not touched
  (arrow `rounded-[2px]` is shadcn's value; the gap only spaces text and the absolutely
  placed arrow).
- checkbox radius 4: `21:1140` (label example) and `I13:1600;1:108` (inherited from the
  main): shadcn `rounded-[4px]`.
- accordion items `6:219`, `6:223`, `6:227`: INNER_SHADOW without an effect style (colour
  bound to `border/border`): the faked bottom border from the Primitives accordion item.
- Not counted: the showcase frames' outer size, icon vectors, the aspect-ratio image fill,
  stroke weights. 229 text nodes, all on `ui/*` or `prose/*`; no paint styles and no
  `_merge/*` styles left on the page, hidden layers included.

### Dark mode check

Temporary frame with instances of dialog, dropdown menu, select trigger, select options,
tabs and content, and tooltip, explicit Theme mode Dark; deleted afterwards. Everything
reads well: popover/card surfaces neutral-900 on neutral-950, muted text and icons legible,
primary buttons invert, tooltip inverts. The only problem was the dropdown's 4px ring from
the missing content-root fill (fixed above). Not modelled: shadcn's `dark:bg-input/30` on
inputs, select trigger and active tab; in Figma they stay `background`.

### Structural problems noted (not changed)

- Menu content roots (command, context menu, dropdown, select options) stack separately
  filled section frames inside a padded root instead of one popover surface.
- progress and slider are absolute groups of rectangles with SCALE constraints, not auto
  layout; a fixed indicator width (no `value` property).
- Showcase headers: `Group 6` wraps the button inside auto layout; the button keeps a fixed
  96×40 override; layers all named `Frame 8`; label layer named `Continue`.
- Copy left as is: trailing newlines in several descriptions (Aspect Ratio, Avatar, Button,
  command, Label, Navigation Menu, Popover, Scroll Area, Separator), Scroll Area shows
  Separator's tagline, Collapsible shows Checkbox's, Context Menu says "triggered by a
  button", Tooltip grammar, Slider missing a final period. Names `Inout`, `command`,
  `Text Area` vs "Textarea".

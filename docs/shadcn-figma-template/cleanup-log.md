# Cleanup log

Final hygiene pass on `GeggzmrjuzaRR0IiOGPp7g` (2026-12-10), after the binding pass in
[`binding-log.md`](binding-log.md). All `use_figma` writes ran one at a time.

## 1. Icons

- **877 icon components** (Icons page `4:463`): all **3,249 vector strokes** bound to
  `Theme/base/foreground` at the main component, so instances inherit it. No vector had a
  solid fill. Stroke weight 2 stays raw (lucide's stroke).
- The white fill on every icon component frame was removed (877 frames). It was already
  hidden (`visible: false`), so nothing changed visually; the frames are now empty and
  transparent.
- Icon instances: 62 on Primitives, 29 on Components. None overrides a raw colour. Every
  override is already a context token from the binding pass: `muted-foreground` (menu,
  select and command icons, chevrons), `popover-foreground` (check marks, command search),
  `primary-foreground` (button with icon). Nothing to reset.
- Verification: 0 raw strokes, 0 frame fills on the page.

## 2. Hygiene

### Renames (old → new)

Showcase frames and components (Components page):

| Node | Old | New |
| --- | --- | --- |
| 13:1256 | Inout | Input |
| 55:1102 | command | Command |
| 13:1513 | Text Area | Textarea |
| 1:78 | alter dialog | alert dialog |
| 21:1151 (Colors page) | Tooltip | Colors |

Variant values (Primitives). Renaming a variant keeps its node, so no instance swapped.
The value is the only change.

| Set | Variant | Old | New |
| --- | --- | --- | --- |
| button 1:85 | 1:72, 1:86, 1:73, 1:88, 1:90, 1:92, 1:94, 13:2231, 13:2247, 1:99 | state=Default | state=default |
| menu item 4:6163 | 4:6553 | State=diabled | State=disabled |
| menu item 4:6163 | 12:349 | State=Default, type=section title | State=default, type=section title |
| navigation menu item 13:551 | 13:546 | type=Default, state=selected | type=dropdown, state=open (it is the open trigger: chevron-up) |
| navigation menu item 13:551 | 13:549 | type=link, state=Default | type=link, state=default |
| navigation menu content item 13:566 | 13:563 | state=Default | state=default |
| textarea 8:268 | 8:266, 8:267 | state=Default | state=default |
| table item 21:1363 | 21:1361, 21:1362 | state=Default | state=default |
| radio button 13:1660 | 13:1658 | state=defaukt | state=default |

No two variants had identical content under a `Default`/`default` pair, so no merge was
needed. Property names (`State` vs `state`, `Size`, `type`) and non-shadcn values
(`primary button`, `subtle`, `just icon circle`, `completed`) were **not** changed: that is
gaps H6/H9, a renaming of the API that needs its own pass.

### Input set

`6:296` and `6:341` were identical (same 9 nodes, fills, strokes, styles, bindings). No
instance of `6:341` on any page (checked Primitives, Components, Cover, Typography,
Colors), so `6:341` was deleted. The set `2:285` now has 12 variants and
`variantGroupProperties` reads without error (`Size`: default, small; `State`: disabled,
completed, default, focused; `type`: label to the left, default).

### Copy

Components page:

| Node | Old | New |
| --- | --- | --- |
| 13:1443 (Scroll Area) | Visually or semantically separates content. | Augments native scroll functionality for custom, cross-browser styling. |
| 13:1638 (Collapsible) | A control that allows the user to toggle between checked and not checked. | An interactive component which expands/collapses a panel. |
| 13:1140 (Context Menu) | …triggered by a button. | …triggered by right click. |
| 13:1159 (Dialog) | (Alert Dialog's text) | A window overlaid on either the primary window or another dialog window, rendering the content underneath inert. |
| 13:1477 (Slider) | …given range | …given range. |
| 13:1556 (Tooltip) | …when receives keyboard focus… | …when the element receives keyboard focus… |
| 13:1463, 13:1301, 13:1271, 13:1291, 55:1107, 13:1616, 13:1056, 13:1075 | trailing `\n` | removed (headers lose 28px) |
| I6:227;1:29, I6:219;1:23 | Is it anymated / Is it accessible | Is it animated? / Is it accessible? |
| I4:6375;4:5778 | Biling | Billing |
| I4:6527;4:5778 | Suppor | Support |
| I4:6526;4:5778 | Github | GitHub |
| I13:337;4:5778 | Profile Item | Profile |
| 21:1141, I13:1600;1:105 | Accept terms and condition | Accept terms and conditions |
| I13:491;6:414;1:59 | Save changed | Save changes |
| I13:875;13:822 | Heigh | Height |
| I13:1963;4:5778 | Auberigine | Aubergine |
| I13:2294;13:2146 | @peduarte stared 3 repositories | …starred… |
| I12:359;12:343 | "People " | "People" |

Primitives mains: `I6:414;1:59` Save changed → Save changes; `1:105`, `1:112` …condition →
…conditions (layer names too); `13:2146`, `13:2281` stared → starred.

### Hidden junk deleted (hidden, not referenced by a component property, and not shown by any instance)

- button: hidden "Login with Email" labels `13:2235`, `13:2241`, `13:2249`, `13:2259`.
- menu item: hidden "⇤" glyphs `4:5775`, `4:6554`, `4:6338`.
- menu section title: hidden "⇤" / "↩︎" glyphs `4:5973`, `4:5975`, `4:5978`, `4:5980`.
- navigation menu item: hidden chevron-up instances in the link variants `13:538`, `13:544`.
- input: hidden texts in the focused variants `6:365`, `6:376`, `13:843`.
- select options (Components): hidden "More Tools" items `13:1823`, `13:1968`, `13:2013`,
  hidden divider `13:1832`, hidden "bottom section" with names `13:1833`.

Also removed (no visual change): the 0%-opacity white fills on button ghost/link variants
`1:90`, `1:92`, `13:913`, and radius 5 on the invisible menu-section-title `list` frames
`4:5972`, `4:5977`.

## 3. Old styles

Usage check per page (fill, stroke and per-segment text fill style, plus `_merge/*` text
styles, hidden layers included): Components 0, Primitives 0, Icons 0 before any change.
Cover used 6 (frame `white`; brand dot, "shadcn/ui", headline `slate/900`; footer
`slate/400`; tooltip instance `slate/900`), Typography 21 (header `slate/900`/`slate/600`,
13 divider lines `slate/200`, list items `slate/900`, lead `slate/900`, subtle
`slate/500`), Colors 10 (the slate swatches). Those pages were rebound or rebuilt (tasks
4–6), re-checked (0 each), then deleted:

- **222 paint styles** (white, black, 22 palettes × 10 shades). 0 left.
- **Text styles `_merge/body`, `_merge/body-medium`**. 20 text styles left (`ui/*`, `prose/*`).

## 4. Colors page (21:1150)

Frame `21:1151` renamed Colors and rebuilt (auto layout throughout, padding/gaps on
`Spacing`, text on `ui/*`/`prose/*`, colours on `Theme`):

- Header: title `prose/h2`, description `prose/lead`.
- **Theme** (`3126:347`): two panels side by side, explicit `Theme` mode Light and Dark.
  Each lists the 31 variables: 40px swatch bound to the variable (border `border`,
  `radius-md`), the CSS name (`--primary`) and the primitive it aliases in that mode
  (`neutral-900`, `white 10%`).
- **Tailwind palette** (`3126:673`): 26 palettes × 11 shades (50–950), swatches bound to the
  hidden `Tailwind` primitives, shade header and row labels; plus white and black.
- **Radius** (`3126:1034`): 10 shapes bound to each `Radius` variable, name and px.
- **Spacing** (`3126:1080`): 29 rows, bar width bound to the spacing variable (`spacing/0`
  has no bar).
- **Shadows** (`3126:1202`): cards with `shadow/2xs` … `shadow/xl`, plus `focus/ring` and
  `focus/ring-destructive`.

The old slate row of `palette` instances and the header with "View docs" were removed.

## 5. Typography page (0:1)

Frame `21:1223` rebuilt (fixed 1024 wide):

- Header: `prose/h2` + `prose/lead`.
- **Text styles** (`3127:306`): one row per style, all 20: name, size / line height ·
  weight (· tracking) · family, the shadcn classes (e.g. `text-sm leading-none
  font-medium`), and a sample set in the style.
- **Prose example** (`3127:452`): shadcn's typography demo in `prose/*` styles, each with a
  small label: h1 now 36/40 and on one line, blockquote as a frame with a 2px left border
  (`border`) and `pl-6`, list with bullets and `ml-6`, the existing `table` component
  (`21:1392`, moved in) and `inline code` instance (`21:1345`, moved in), lead in
  `muted-foreground`, small → `ui/label`, muted → `ui/text-sm`.

The old specimen frame `21:1281` (h2-styled labels, slate lines, raw colours) and old
header were deleted.

## 6. Cover (2:287)

- Frame `13:2144` → `base/background`; brand dot, "shadcn/ui", headline → `base/foreground`.
- "shadcn/ui" → `prose/large`; headline (raw 48/60) → `prose/h1` and "RadixUI" → "Radix UI".
- New subtitle under the headline (`prose/lead`, `muted-foreground`): "Follows shadcn/ui
  new-york-v4 and Tailwind CSS v4. Every colour, radius, spacing and type value is a Figma
  variable, with Light and Dark modes."
- Footer credit → `ui/text-base`, `muted-foreground` (one style; the @skirano link kept).
- Tooltip "Beta" instance: fill and text overrides replaced with the main's bindings
  (`foreground` / `background`).
- Gaps bound: 24→`spacing/6`, 12→`spacing/3` (×2), 8→`spacing/2`, 56→`spacing/14`,
  44→`spacing/11`, 53→`spacing/12`, 37→`spacing/9`, 32→`spacing/8`, 16→`spacing/4`.
- Cover height 700 → 797 (content at y 48, 48 margin below) so the footer is not clipped.
  No uxagent branding added.

## 7. Verification

### Remaining raw values (scan-raw, visible nodes)

| Page | Count | What |
| --- | --- | --- |
| Cover | 6 | tabs instance padding 5 ×4 (inherited, shadcn `p-[3px]`); tooltip instance gap 10 and arrow radius 2 (inherited from the hand-built tooltip) |
| Components | 12 | slider thumb `13:2118` #ffffff (shadcn `bg-white`, decision pending); tabs `13:490` padding 5 ×4; tooltip `13:896` gap 10, arrow `3118:812` radius 2; checkbox radius 4 `21:1140`, `I13:1600;1:108` (`rounded-[4px]`); accordion items `6:219`, `6:223`, `6:227` INNER_SHADOW (faked bottom border) |
| Typography | 3 | inline code instance `21:1345`: radius 4, padding 3.2 ×2 (shadcn `rounded`, `py-[0.2rem]`) |
| Colors | 0 | |
| Primitives | 61 | 48 on component-set container frames (presentation); destructive button text #fff `1:87`, `13:906` (shadcn `text-white`, decision pending); accordion item INNER_SHADOW `1:53`, `1:54`; tabs `6:212` padding 5 ×4; checkbox radius 4 `1:108`, `1:111`; inline code `21:1344` radius 4, padding 3.2 ×2 |
| Icons | 0 | |

Primitives went from 66 to 61 (the five invisible values removed above).

### Screenshots

Every page checked at max 1600px. Fixed during the pass: Colors shadow card label clipped
(row now wraps, cards 208 wide); Typography samples clipped (sections fill the 960 content
width); Cover footer clipped (frame taller). No other regressions: Primitives and Components
render as before the deletions; the select options list no longer has hidden gaps.

## Left undone / needs a decision

- `text-white` on the destructive button and `bg-white` on the slider thumb (both raw
  #ffffff): no Theme token matches; still open from `binding-log.md`.
- Variant property names and non-shadcn variant values (gaps H6, H9), and rebuilding the
  `input` set with shadcn states (H7): API changes, not hygiene.
- `palette` component `21:1168` (Primitives): its hex label still reads `#f8fafc` (slate-50)
  while the swatch is bound to `neutral/50`. It is no longer used on the Colors page;
  delete it or turn the label into a text property.
- Dropdown menu "Support" still shows a submenu chevron (structural, from the main item).
- The Icons set is an old Lucide release (`audit/icons.md`); refreshing it is separate work.

## Variant API cleanup (UXA-18)

Gaps H6, H7, H9 on `GeggzmrjuzaRR0IiOGPp7g` (2026-12-11). All `use_figma` writes ran one at
a time. Renaming a variant keeps its node, so instances keep their main component.

### Deletions

- `palette` `21:1168` (Primitives): no instance on any of the six pages (checked one page
  per call), deleted.
- button: `with icon` `1:94`, `13:936` and `just icon circle` `13:2247`, `13:2257` (no
  instances).
- input: all 12 old variants (`2:283`, `6:296`, `6:360`, `6:278`, `6:244`, `6:305`,
  `6:371`, `6:287`, `13:810`, `13:820`, `13:838`, `13:832`) and the `label`, `helper
  text`, `button` booleans, after every instance was swapped.
- menu section title: the `padding left` BOOLEAN (it toggled visibility, not padding).

### Old → new, per set

| Set | Old | New |
| --- | --- | --- |
| button 1:85 | `type` (11 values) × `state` (default, hover) | `variant` default, destructive, outline, secondary, ghost, link × `size` default, icon × `state` default, hover, loading; BOOLEAN `icon start`; INSTANCE_SWAP `icon` |
| | primary button (hover) / default | variant=default |
| | subtle | variant=secondary (label "Subtle" → "Secondary") |
| | just icon | variant=outline, size=icon (now 36×36, `spacing/9`, padding `spacing/2_5`, icon 16×16) |
| | loading | variant=default, state=loading |
| | with icon | `icon start` = true on any text variant (hidden icon instance, stroke bound to the label colour) |
| | just icon circle | composition example `3132:888` on Primitives: outline size=icon instance with `radius-full` (`rounded-full` is a className, not a size) |
| input 2:285 | `Size` × `State` × `type` | `state` default, placeholder, filled, focus, invalid, disabled (rebuilt, below) |
| menu item 4:6163 | `State`; `type` default, section title | `state` default, hover, disabled; `type` default, label |
| menu section title 4:6348 | `type` default, with padding left | `inset` false, true |
| tab item 6:205 | `state` selected, unselected | `state` active, inactive |
| accordion item 1:55 (was "accordion Item") | `State` closed, open | `state` closed, open |
| menubar item 8:314 | `state` default, selected | `state` closed, open |
| navigation menu item 13:551 | `type` dropdown, link; `state` default, open, selected | `type` trigger, link; `state` closed, open (trigger), default, hover (link) |
| navigation menu content item 13:566 | `state` default, selected | `state` default, hover |
| switch 9:338 | `state` off, on | `state` unchecked, checked |
| radio button 13:1660 | `state` default, selected | `state` unchecked, checked |
| checkbox 1:117 | `state` default, with text | `state` unchecked; `description` false, true |
| avatar 8:297 | `type` avatar initials, avatar image | `type` fallback, image |
| table item 21:1363 | `type` table head, table item | `type` head, cell (`state` default, selected unchanged) |
| collapsible 13:2293, textarea 8:268, section items 2:257, navigation menu content 13:714 | already lowercase | unchanged |

The Components page has no component sets.

### Instances checked

Before any rename, every instance of these sets was recorded with its main component id,
one page per call: Cover 26, Components 130, Typography 8,
Primitives 39, Colors 0, Icons 0. After the renames and the input swaps each page was
checked again: every instance has the same main component id except the input instances
swapped on purpose (Components 10, of which 2 are nested in the tab card and 1 in the
collapsible instance; Primitives 6; Cover 4 nested in the popover copy, which follow the
popover main). The collapsible's two icon buttons kept their `chevrons-down-up` override
after the `icon` swap property was added.

### Input rebuild (H7)

Six new variants (`3133:871` default, `3133:873` placeholder, `3133:875` filled,
`3133:877` focus, `3133:879` invalid, `3133:881` disabled), 320×36: height `spacing/9`,
px `spacing/3`, py `spacing/1`, `radius-md`, fill `base/background`, 1px INSIDE stroke
`border/input` and `shadow/xs`; focus `border/ring` + `focus/ring`; invalid
`destructive` + `focus/ring-destructive`; disabled 50% opacity. One `value` text
(`ui/text-sm`; placeholder `muted-foreground`, value `base/foreground`). default is the
empty field.

Swaps (text values kept): dialog `3118:794`, `3118:803`, collapsible `13:2159`,
`13:2183`, `13:2207`, `13:2215` → filled. Tab card `6:382`, `6:406` → filled inside new
`field` groups (`3133:887`, `3133:890`: Label text `ui/label` + input, gap `spacing/3`).
Popover `13:849`, `13:868`, `13:875`, `13:881` ("label to the left") → `field` rows
(`3133:904`…`3133:913`: Label text 84 wide + input, gap `spacing/4`). Input showcase:
`field` group `3133:916` = Label "Email", input placeholder (`13:1589`), description
"Enter your email address." (`ui/text-sm`, `muted-foreground`); the Subscribe button is
gone.

### Verification

scan-raw: Primitives 59 (was 61; 48 set container frames + the known exceptions: accordion
inner shadow, tabs padding 5, checkbox radius 4, inline code), Components 11 (was 12;
known exceptions only). Nothing new is raw. Screenshots checked: button and input sets,
collapsible and menu section title sets, Dialog, Collapsible, Input, Popover and Tabs
showcases, Cover. No regressions.

### Left undone / needs a decision

- `type` is kept as a part selector where shadcn has no prop: menu item (default/label),
  navigation menu item (trigger/link), avatar (fallback/image), table item (head/cell),
  section items, navigation menu content, textarea (default/with button). Options: split
  them into separate components (e.g. a menu Label), or accept `type` as a Figma-only
  part selector.
- `menu item` type=label duplicates `menu section title`; one should go.
- checkbox has no checked variant and `description` is a Field composition; button has no
  focus/disabled/invalid states, no other sizes, no label TEXT property, and keeps px-4
  when the icon is shown (shadcn uses px-3). Input has no TEXT property for the value and
  no file variant. All P1 work in `gaps.md`.
- The collapsible rows are inputs in Figma but bordered divs in shadcn's demo.

## Menu label and `type` decisions (UXA-18, 2026-12-11)

Decisions: `type` stays as a Figma-only selector where shadcn has no matching prop (menu
item, navigation item, avatar, table, section items, nav content, textarea). The
duplicate label is resolved by keeping one label component.

- New component set **`menu label`** (3136:782) with `inset` = false/true (pl-2 / pl-8,
  shadcn's `data-inset`) and a TEXT property `label`. Built from the old
  `menu item` `type=label` variant, so its bindings are unchanged (popover fill,
  popover-foreground text, `ui/text-sm-medium`, spacing paddings). Maps to
  DropdownMenuLabel, ContextMenuLabel, MenubarLabel and the CommandGroup heading.
- Swapped all 5 label instances to it, keeping text, indent, text style and width:
  command "Suggestions" (57:1153) and "Settings" (57:1245), context menu "People" (12:359,
  inset), dropdown "My Account" (4:6364), Primitives section items "People" (12:427, inset).
- Deleted the `menu item` `type=label` variant (12:349) and the old `menu section title`
  set (4:6348), which had no instances. `menu item` no longer has a `type` property:
  `state` = default, hover, disabled.
- Screenshots of Command, Context Menu and Dropdown Menu checked: no layout change.
- Still open (in `gaps.md`): CommandGroup headings should be `text-xs` muted-foreground.

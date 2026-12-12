# shadcn Figma template: build log

Components built into `GeggzmrjuzaRR0IiOGPp7g` after the binding and cleanup passes. One
section per build batch. Specs are in `audit/<name>.md`.

## UXA-21 group 1: Card, Badge, Alert, Skeleton, Spinner, Empty, Breadcrumb, Field (2026-12-12)

Where things go:

- Primitives: two new sections inside `Primitive library` (3146:132, grown to 2656×3308):
  `05 · Display & feedback` (3148:398) and `06 · Forms & navigation` (3148:400).
- Components: a new showcase row at y 3660 (same 882px column grid as the rows above), in
  alphabetical order within the batch. Each showcase is a clone of the Button showcase
  header (title `prose/h2`, description `prose/lead`, "View docs" linked to
  `ui.shadcn.com/docs/components/<name>`, divider), then the example.
- Optional parts use Figma's native `SLOT` properties where shadcn takes children (Card
  action/content/footer), and BOOLEAN / TEXT / INSTANCE_SWAP elsewhere.
- Every node is bound: Theme colours, Spacing, Radius, `ui/*` text styles, `shadow/*` and
  `focus/*` effect styles. Scan (scan-raw logic over the new sections and showcases): 0 raw
  values. Component-set outlines (#9747ff dashed, radius 5) are Figma's set chrome, as on
  every other set.

### Batch 1: Card, Badge, Alert (Figma version "UXA-21: Card, Badge, Alert")

| Component | Primitives | Showcase |
| --- | --- | --- |
| card | COMPONENT 3149:392 | Card 3150:1051 (login-01) |
| badge | COMPONENT_SET 3150:486 (variant × state, 18) | Badge 3150:943 |
| alert | COMPONENT_SET 3150:503 (variant default, destructive) | Alert 3150:896 |

Decisions for Morgan:

- **Card title style.** shadcn's CardTitle is 16px semibold `leading-none`; no text style
  matches, so it uses `ui/text-base-medium` (16/24, 500). Add `ui/text-base-semibold`?
  **Resolved, approved by Morgan:** `ui/text-base-semibold` added and applied (group 3).
- **Transparent borders** (badge `border-transparent`) are a `border/border` stroke at 0%
  paint opacity, so focus and invalid only recolour the stroke.
- **Badge destructive text** follows the theme (`destructive-foreground`), like the
  button. Dark contrast is low because Figma can't model `dark:bg-destructive/60`.
- **Badge hover** is not modelled: it only exists when the badge is a link.
- **Alert width** is fixed at 384 (spacing/96); the shadcn demo uses `max-w-xl` (576),
  which has no spacing variable.
- **Alert icon** is one swap property for both variants (default `icon/alert-circle`).
- Translucent tokens: alert destructive description = `destructive` at 90% paint opacity
  (`text-destructive/90`).

### Batch 2: Skeleton, Spinner, Empty (Figma version "UXA-21: Skeleton, Spinner, Empty")

| Component | Primitives | Showcase |
| --- | --- | --- |
| skeleton | COMPONENT 3151:402 | Skeleton 3152:847 |
| spinner | COMPONENT 3151:403 (icon/loader-2) | Spinner 3152:872 |
| empty media | COMPONENT_SET 3151:412 (variant default, icon) | in Empty |
| empty | COMPONENT 3151:413 (content slot) | Empty 3152:802 |

Decisions for Morgan:

- **Empty title style**: `text-lg font-medium` has no style; `prose/large` (semibold) is
  used. Together with the Card title, this argues for two small styles
  (`ui/text-base-semibold`, `ui/text-lg-medium`). **Resolved, approved by Morgan:** both
  added; the Empty title uses `ui/text-lg-medium` (group 3).
- **Spinner colour** is `currentColor` in code; Figma can't inherit it, so the main is
  `base/foreground` and instances recolour the icon strokes to the surrounding foreground.
- **Button `state=loading`** is left as is; Spinner in a button is shown as `icon start` +
  icon swapped to `spinner` + 50% layer opacity. Whoever rebuilds the button variants
  should drop `loading` for this.
- Skeleton demo sizes (`w-[250px]`, `w-[200px]`, `h-[125px]`) snap to Spacing variables
  (256, 192, 128).
- The Empty outline look (dashed border) is an instance override, since `border-dashed`
  needs an extra `border` class in code.

### Batch 3: Breadcrumb, Field (Figma version "UXA-21: Breadcrumb, Field")

| Component | Primitives | Showcase |
| --- | --- | --- |
| breadcrumb item | COMPONENT_SET 3153:422 (type link/page/ellipsis, link hover) | in Breadcrumb |
| breadcrumb separator | COMPONENT 3153:423 | in Breadcrumb |
| breadcrumb | COMPONENT 3153:426 (`ellipsis` toggle) | Breadcrumb 3153:1027 |
| field | COMPONENT_SET 3153:485 (orientation × state, 6) | Field 3153:1088 |
| field legend | COMPONENT_SET 3153:490 (variant legend, label) | in Field |
| field separator | COMPONENT 3153:491 | in Field |

Skeleton and Spinner showcases moved to y 4822 (row below the tallest frame, Field 976).
The two new Primitives sections were trimmed to 960 tall, `Primitive library` to 2868.

Final scan over everything built in UXA-21 group 1: only the checkbox `rounded-[4px]`
inherited inside the horizontal fields (known exception).

Decisions for Morgan:

- **`type` on breadcrumb item** is a Figma-only part selector (link, page, ellipsis), in
  line with the UXA-18 decision; shadcn has separate parts, not a prop.
- **Field `responsive`** orientation is not a variant (it depends on container width).
- **No Label primitive**: field labels are `ui/label` text. A `label` component (with
  the disabled state from gaps.md §2) would let Field nest it, as shadcn does.
- **Checkbox has no checked/invalid variants**, so the invalid horizontal field overrides
  the checkbox box; fix when the checkbox gets its states (another agent's scope).
- **Breadcrumb slash separator**: the kit's `icon/slash` is the old circle-slash, so the
  custom-separator demo isn't shown (Icons refresh is separate work).
- The Card's login form keeps label + input groups (the password row needs a link the
  field has no slot for); a `field` with a label-row slot could replace them.

Not done here: Table, Sheet, Sonner, Sidebar and the variant gaps of existing components
(other agents).

## UXA-21 group 2: Table, Sheet, Sonner, Sidebar (2026-12-12)

New Primitives sections inside `Primitive library`: `07 · Data & overlays` (3155:1045) and
`08 · Sidebar` (3155:1047). New showcases continue the row at y 4822 (Sheet, Sonner,
Table), Sidebar below it.

**Bug found and fixed:** a paint created with a bound variable and an opacity below 1 lost
its opacity on first assignment (it came back as 100%), and instances created from it
kept a 100% override. Affected and fixed: alert destructive description (90%), table
hover and footer cells (50%) and their showcase instances, the sheet overlay (50%). (The
badge's 0% borders were fixed the same way in group 1.) Every script now sets such
opacities in a second pass and checks them.

### Batch 4: Table, Sheet, Sonner (Figma version "UXA-21: Table, Sheet, Sonner")

| Component | Primitives | Showcase |
| --- | --- | --- |
| table cell | COMPONENT_SET 3155:1074 (type head/body/footer, body hover/selected) | Table 3155:1075 |
| sheet | COMPONENT_SET 3156:545 (side right/left/top/bottom; body + footer slots) | Sheet 3156:1267 |
| sonner | COMPONENT_SET 3157:549 (type default/success/info/warning/error/loading) | Sonner 3157:1299 |

Decisions for Morgan:

- **Table is built from cells**, each carrying the row look (border, hover, selected),
  since Figma rows are plain frames. The old `table item` set (21:1363) is superseded but
  not deleted.
- **Sheet overlay** is `Tailwind/color/black` at 50% (token contract's fixed overlay).
- **Sheet title** uses `ui/text-base-medium` (same missing semibold style as Card).
  **Resolved, approved by Morgan:** now `ui/text-base-semibold` (group 3).
- **Sonner** follows the library's metrics where shadcn delegates to it: width 356 stays
  raw (library constant); 13px text uses `ui/text-sm`; the description uses
  `muted-foreground`; the toast shadow uses `shadow/lg`.
- **Sonner icons** are fixed per `type`, with no swap property.

### Batch 5: Sidebar (Figma version "UXA-21: Sidebar")

| Component | Primitives | Showcase |
| --- | --- | --- |
| sidebar menu button | COMPONENT_SET 3160:578 (size default/lg × state) | Sidebar 3162:1605 |
| sidebar menu sub button | COMPONENT_SET 3160:585 (state default/hover/active) | Sidebar 3162:1605 |
| sidebar group label | COMPONENT 3160:586 | Sidebar 3162:1605 |
| sidebar menu sub | COMPONENT 3160:588 (`items` slot) | Sidebar 3162:1605 |
| sidebar group | COMPONENT 3161:532 (`menu` slot) | Sidebar 3162:1605 |
| sidebar | COMPONENT 3161:593 (`header`, `content`, `footer` slots) | Sidebar 3162:1605 |

Sections `07` and `08` were grown to 2142 to fit their contents, and `Primitive library`
(3146:132) to 5066 tall; nothing else on the page overlaps it.

Decisions for Morgan:

- **Scope**: main parts only. Collapsing to icons, the right side, floating and inset
  variants, rail, menu actions and badges, skeleton, input, separator and `size=sm` are
  not built. Tell me which of these the kit needs.
- **Menu button properties**: the default and `lg` sizes have separate properties
  (`label` vs `title`/`description`, `chevron` vs `show trailing`), because a property's
  default value is shared by all variants. The `lg` media is a slot, so the team switcher
  shows a logo square and the user menu an avatar.
- **The kit's avatar is round**; sidebar-07 uses `rounded-lg`. An avatar `shape` variant
  would close this.
- **The kit has no Separator component**, so the inset header's vertical separator is a
  1px frame filled with `border/border`. Same for the sidebar trigger (no ghost icon
  button size `icon-sm` in the button set).
- **Showcase width**: the Sidebar showcase spans two columns (1664 wide).

## UXA-21 group 3: missing variants, sizes and states (2026-12-12)

**Paint bug, root cause found:** a paint bound to a variable keeps the colour it was
created with as its stored value, and Figma's screenshots and some renders use that
stored value. The helper created paints with black and bound them, so freshly built nodes
could render black or lose their opacity until Figma refreshed them. The helper now
stores the variable's resolved Light value. A check (stored colour vs resolved value) was
run over Primitives and Components: 10 stale paints, all in this batch plus the sidebar
group label, were fixed. Nothing older was affected.

### Text styles (approved by Morgan)

New text styles, bound like their siblings (`font/sans`, `text/*`, `leading/*`,
`font-weight/*`):

| Style | Value | Applied to |
| --- | --- | --- |
| `ui/text-base-semibold` | Inter Semi Bold 16/24 | Card title (3149:395), Sheet title in all four sides |
| `ui/text-lg-medium` | Inter Medium 18/28 | Empty title (3151:419) |

Instances follow their mains (no title had a style override). Dialog (4:329) and Alert
Dialog (1:78) titles use `prose/large` (18/28, semibold), which matches shadcn's
`text-lg font-semibold`; they were left as they are. The kit has no Drawer. The two
decisions above are marked resolved, approved by Morgan.

### Batch 6: Checkbox, Label, Separator, Avatar, Button, Radio, Switch

Figma version "UXA-21: Checkbox, Label, Separator, Avatar, Button, Radio, Switch states".

| Component | What changed |
| --- | --- |
| checkbox 1:117 | `state` unchecked/checked/indeterminate × `status` default/focus/invalid/disabled (+ description); box is now a frame with an indicator icon |
| label 3164:655 | new set, `state` default/disabled, `label` text property |
| separator 3164:658 | new set, `orientation` horizontal/vertical |
| avatar 8:297 | new `shape` circle/rounded-lg |
| button 1:85 | sizes xs, sm, lg, icon-xs, icon-sm, icon, icon-lg; states focus, invalid, disabled; ghost icon-sm hover |
| radio button 13:1660 | `status` default/focus/invalid/disabled |
| switch 9:338 | rebuilt track/thumb; `size` default/sm; `status` default/focus/disabled |

Swaps: Table selected cell → checked, selection header → indeterminate; Field horizontal
invalid/disabled → checkbox invalid/disabled; Field showcase → checked; sidebar footer
avatar → rounded-lg; Cover version tag (21:1146) → Label primitive. Showcases updated:
Checkbox, Label (21:1142 rebuilt as checkbox + label), Separator (lines → separator
instances), Avatar, Button, Switch. Section `01 · Actions & inputs` was re-laid out and
grown to 2014; everything below moved down 998.

Decisions for Morgan:

- **Checkbox, radio and switch use `status`** for focus/invalid/disabled, because `state`
  already holds Radix's checked/unchecked. Buttons keep `state` (no checked value).
- **Checkbox indeterminate** was added on request, though shadcn's source doesn't style it.
- **Switch in Dark**: the unchecked thumb should be `foreground` in Dark but `background`
  in Light. No Theme token does that, so it stays `background`. A `switch-thumb` token
  would close it.
- **Switch height** 18.4 (`h-[1.15rem]`) has no Spacing variable.
- **Old showcase components edited, not deleted**: `label` 21:1142 and `separator` 13:2142
  on the Components page now use the new primitives inside.

### Batch 7: Textarea, Select, Menu parts

Figma version "UXA-21: Textarea states, Select parts, Menu parts".

| Component | What changed |
| --- | --- |
| textarea 8:268 | `state` filled, focus, invalid added (default keeps the placeholder look) |
| select trigger 3170:721 | new set: `size` default/sm × `state` placeholder/filled/focus/invalid/disabled; TEXT `placeholder` and `value` |
| select item 3170:746 | new set: default, highlighted, selected, disabled |
| select label 3170:747, select separator 3170:749, select scroll button 3170:757, select content 3170:758 | new |
| menu item 4:6163 | `variant` default/destructive, `inset` false/true |
| menu checkbox item 3171:975, menu radio item 3171:1000 | new: `checked` × default/hover/disabled, optional shortcut |
| menu sub trigger 3171:1029 | new: `inset` × closed/hover/open |
| menu content 3171:1082 | new: `type` content (`shadow/md`) / sub-content (`shadow/lg`), slot `items` |

The Select showcase (13:1448) is now a filled trigger over a select content. Section
`02 · Menus & navigation` grew to 2732 to hold the new parts; the rows below moved down to
keep 56px gaps (03/04 at y 2960, 05/06 at 3584, 07/08 at 4600).

**Paint opacity, second bug (open):** `setBoundVariableForPaint` returns a paint with
opacity 1, and spreading it (`{...paint, opacity}`) did not always keep the new opacity;
the helper now copies the bound paint before setting it. Separately, in the runtime the
Figma MCP tools use, an instance of a component whose variable-bound paint is translucent
reads and renders that paint at 100%, unless the instance has its own override; the main
keeps its value. Setting the main's opacity on the instance works until the file is
saved, then the override is dropped as redundant and the instance is back at 100%. Older
instances that already had an explicit override (table cells, badges) are fine. Affected
now: the inactive `tabs trigger` text inside `tabs list` and its showcases (60%), the
destructive Alert description (90%), the sidebar group label (70%) and the destructive
menu item hover (10%) where instanced. The mains are correct. This needs checking in the
Figma app: if instances there show the right opacity, it is a tool bug only; if not,
these paints should move to layer opacity. Morgan's call.

Decisions for Morgan:

- **Textarea `default`** still shows the placeholder, so existing instances don't change;
  `filled` shows a value.
- **Select open state** is a composition (trigger + content), not a variant.
- **Select item check** is `muted-foreground`, as in the source, not `foreground`.
- **Old `select` and `select options`** (no instances) were moved into section 02, not
  deleted.
- **Menu separators** use the `section items` divider; there is no separate menu
  separator component.
- **Sub-content** uses `shadow/lg`, as in the source.

### Batch 8: Tabs and Dialog

Figma version "UXA-21: Tabs and Dialog".

| Component | What changed |
| --- | --- |
| tabs trigger 6:205 (was `tab item`) | 20 variants: `variant` default/line × `orientation` horizontal/vertical × `state` active/inactive/hover/focus/disabled; `label`, `show icon`, `icon` |
| tabs list 3176:991 (was `tabs` 6:212) | set: `variant` default/line × `orientation` horizontal/vertical |
| dialog header 3179:836 | new: `title`, `description text`, `description` |
| dialog footer 3179:839 | new: slot `actions`, `showCloseButton` (false) |
| dialog content 3179:850 | new: header, slot `body`, footer, `showCloseButton` (true) |

The Tabs showcase (13:1492) gained an examples row (line horizontal, default vertical with
icons, line vertical). The Dialog showcase (13:1154) is now a viewport with trigger,
overlay and a `dialog content`; the old `dialog` 4:329 (no instances) moved to section 07
as `dialog (old, superseded)`. Section `03 · Tabs & disclosure` grew to 1098 and 04 with
it; rows below moved down 530 (05/06 at y 4114, 07/08 at 5130).

Decisions for Morgan:

- **Tabs names**: `tab item` → `tabs trigger` and `tabs` → `tabs list`, after shadcn's
  parts. Ids and instances are unchanged.
- **Trigger `variant`** repeats the list's variant on the trigger, because Figma can't
  style a child from its parent's property.
- **Trigger focus** drops `shadow/sm` for `focus/ring`: a layer takes one effect style.
- **Tabs in Dark**: active `bg-input/30 border-input` and inactive `muted-foreground` are
  not modelled (one token per paint).
- **Tabs list padding** 3px (`p-[3px]`) and **dialog width** 512 (`sm:max-w-lg`) have no
  Spacing variable; left raw like the switch height.
- **Dialog title** stays `prose/large` (18/28 semibold), as decided above.

## UXA-21 group 4 (2026-12-12)

### UXA-20 tier alignment (documentation only)

No variable or collection in Figma was renamed, moved or split. `token-contract.md` has a
Tier table (Tailwind and Spacing primitive, Theme and Radius semantic, Typography mixed),
and `tier-alignment.md` covers the `tier` setting from PR #16, the proposed config, the
Typography and overlay questions, and the Figma changes Morgan would approve.

Read from the file: all 61 Theme aliases resolve to `Tailwind`. The three Theme values
that are not aliases are the raw Dark borders (`border/border` and
`sidebar/sidebar-border` white 10%, `border/input` white 15%). Radius, Spacing and
Typography are all raw values. The README's counts were corrected (32 Theme colours, 22
text styles).

Recommendations, for Morgan: keep Typography as one collection, exported as semantic with
`exclude` on `text/*`, `leading/*` and `font-weight/*`; keep the overlay as the listed
`Tailwind/color/black` 50% exception. With both, the Figma file needs no change.

### Batch 9: menu showcases, Input Group, radio group with Field

Figma version "UXA-21: Menu showcases, Input Group, Radio group with Field".

| Component | What changed |
| --- | --- |
| Dropdown Menu showcase 13:1236 | example rebuilt from the menu parts (3182:2787), with an open sub-menu |
| Context Menu showcase 13:1135 | example rebuilt (3182:2971): inset items, sub-menu with destructive Delete, checkbox and radio items |
| Menubar showcase 13:1276 | example rebuilt (3182:3131): File open over a `menu content` |
| menu item 4:6163 | inset hover and disabled variants; property bindings fixed on the destructive and inset variants; `right label` bound |
| menu sub trigger 3171:1029 | inset hover and open variants |
| input group addon 3184:982 | new: `align` inline-start/inline-end × `type` icon/text/button |
| input group 3184:1019 | new: `state` default/focus/invalid/disabled; `inline-start`, `inline-end`, `value` |
| Input Group showcase 3184:2140 | new, four examples |
| radio button 13:1660 | new BOOLEAN `label` |
| Radio Group showcase 13:1316 | adds a field set of horizontal `field`s with radio controls (3184:2208) |

The old `dropdown menu` 4:6588, `context menu` 12:393 and `menubar and content` 13:443
moved to section 02 as "(old, superseded)", not deleted (the Cover still uses the old
dropdown). The textarea set (8:268) was moved inside section 01; it stuck out past the
section's right edge. Section rows: 01/02 grew to 3228; 03/04 at y 3456, 05/06 at 4610,
07/08 at 5626.

Raw-value scan of every new or changed node: clean (the context-menu area's 4/4 dash
pattern is a stroke setting, not a variable). Stale-colour check: clean. Light and Dark
checked. The Dialog mobile layout was skipped as asked. The paint-opacity-in-instances
problem is left as it is for Morgan to check in the Figma app.

Decisions for Morgan:

- **Input Group** builds inline addons only (icon, text, xs button). Block addons and the
  textarea form are not built; the textarea "with button" variant stays as it is.
- **Addon text default** is shared by both aligns ("12 results"), the same limit as the
  select trigger had: a TEXT property has one default per set.
- **Old menu showcase components** are kept as superseded in section 02, like the old
  dialog and select.

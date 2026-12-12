# shadcn quickstart: build log

One section per build group. Raw values and deviations from the code are listed with the reason.

## Foundations, icons and Button

- Variables: `Tailwind` (367) and `Theme` (43, Light and Dark). Text styles: 22. Effect styles: 9.
- Icons page (`5:3`): 48 lucide icons in frame `5:4`.
- Button page (`6:2`): `Button` set `6:327`, 66 variants.
- Raw: the focus rings are Light-mode colours, because Figma cannot apply `ring-ring/50` to a variable. Destructive button text binds `Tailwind/color/white`, as shadcn writes `text-white`.


## Group 1

Badge, Label, Separator, Kbd, Spinner, Skeleton, Avatar, Aspect Ratio, Card, Alert, Empty, Item.
Figma version: "Group 1: Badge to Item" (`2432189793595174815`).

Conventions decided in this group (the next groups can reuse them):

- **Slots for children.** Every part whose JSX takes arbitrary children has a Figma slot named
  `children` (`component.createSlot()`): KbdGroup, AvatarGroup, CardAction, CardContent,
  CardFooter, Card, AlertDescription, EmptyContent, Empty, ItemMedia (variant=default),
  ItemContent, ItemActions, ItemHeader, ItemFooter, ItemGroup, Item. Where the parent's `gap`
  sits between the children, the gap is on the slot. Examples fill the slot with instances
  (Card holds CardHeader/CardContent/CardFooter instances, and so on).
- **Fixed-structure parts use exposed nested instances** (`isExposedInstance`) and BOOLEANs:
  CardHeader (CardTitle, CardDescription, CardAction), Alert (AlertTitle, AlertDescription),
  EmptyHeader (EmptyMedia, EmptyTitle, EmptyDescription), Avatar (AvatarFallback, AvatarBadge).
- **One-text parts** (CardTitle, AlertTitle, EmptyTitle, ItemTitle, ...) have a TEXT property
  `text`; labels on Badge, Kbd and Label use `label`, like Button.
- **CSS borders count in the box.** Frames with a `border` use `strokesIncludedInLayout = true`
  so padding + border match the CSS box. `border-transparent` (Badge, Item) is a 1px stroke
  bound to `border` at 0 opacity.
- **Text with no matching style** (tracking-tight, leading-snug/relaxed/normal, text-lg medium)
  binds `font/sans|mono`, `text/*`, `font-weight/*` and, where it exists, `line-height/*` one
  by one; the leading multiplier or tracking is raw (listed below).
- **Text on a dark/destructive parent** inherits nothing in Figma: nested text gets an
  override fill (Alert destructive, Empty "Learn More").
- **Ring utilities** (`ring-2 ring-background`) are a 2px OUTSIDE stroke bound to `background`.
- Icons added to the Icons page with `tools/icon-import.md`: `icon/badge-check` (`8:5`),
  `icon/popcorn` (`8:13`), `icon/folder-code` (`8:20`).

### Badge (page `9:2`)

- `Badge` set `10:146`, 24 variants: `variant` (default, secondary, destructive, outline,
  ghost, link) × `state` (default, hover, focus, invalid). Properties: `label`, `icon left`,
  `icon right`, `icon left swap`, `icon right swap`. hover is the asChild link hover
  (`[a&]:hover`): primary/90, secondary/90, destructive/90, accent + accent-foreground for
  outline and ghost, underline for link.
- Raw: underline offset 4px on link hover (`underline-offset-4`). Focus/invalid rings use the
  `ring/focus` / `ring/invalid` effect styles (Light colours, as for Button).
- Example overrides from badge-demo: Verified badge fill `Tailwind color/blue/500` and white
  text/icon (`bg-blue-500 text-white`; `dark:bg-blue-600` not modelled). Count badges: height
  bound to `spacing/5`, raw `minWidth` 20 (`min-w-5`), `px-1`, py 0 (the CSS `py-0.5` overflows
  the fixed `h-5` and centres the same way), text detached from its style to Geist Mono with
  variables bound (`font-mono`); `tabular-nums` not modelled.
- Not modelled: `dark:` classes.

### Label (page `12:2`)

- `Label` set `12:7`, 2 variants: `state` (default, disabled = opacity 0.5 for
  peer-disabled / group-data-[disabled=true]). Property `label`.
- Example: label-demo could not be fetched (ui.shadcn.com returned a Vercel security
  checkpoint, 403, on every try), so the docs demo was rebuilt from its known layout: Checkbox +
  Label "Accept terms and conditions", `gap-2`. **Checkbox is a plain placeholder frame**
  (16px, raw 4px radius for `rounded-[4px]`, border `input`, `shadow/xs`), since Checkbox is
  built later. Swap it for the Checkbox component when it exists.

### Separator (page `13:2`)

- `Separator` set `13:5`, 2 variants: `orientation=horizontal` (`13:3`, height `spacing/px`,
  default width 200) and `orientation=vertical` (`13:4`, width `spacing/px`, default height 20).
  `w-full` / `h-full` are Fill container on instances.
- Example: separator-demo (my-4 is a `gap-4` on the column, `space-x-4` a `gap-4` row of height
  `spacing/5`).

### Kbd (page `14:2`)

- `Kbd` component `14:3`. Properties `label`, `icon`, `icon swap` (svg size-3). Raw `minWidth`
  20 (`min-w-5`). Not modelled: the inside-TooltipContent look
  (`[[data-slot=tooltip-content]_&]:bg-background/20 text-background`).
- `KbdGroup` component `14:7`, `children` slot (gap-1) with two Kbd instances.
- Example: kbd-demo. The "+" between Ctrl and B is Geist Mono `text-base`, because KbdGroup
  renders a `<kbd>` and preflight gives `kbd` the mono font.

### Spinner (page `14:104`)

- `Spinner` component `14:105`: 16px (`spacing/4`) frame holding `icon/loader-circle`
  (lucide Loader2Icon). Not modelled: `animate-spin`.
- Example: spinner-demo, an `Item` (variant=muted) with the Spinner in ItemMedia's slot,
  ItemTitle "Processing payment..." with line-clamp-1, and a second ItemContent (Hug) holding
  "$100.00". Raw: the Item radius is 14px (`[--radius:1rem]` makes `rounded-md` 1rem − 2px);
  width 320 bound to `spacing/80` (`max-w-xs`). `tabular-nums` not modelled.

### Skeleton (page `14:108`)

- `Skeleton` component `14:109`: `rounded-md bg-accent`, default 200 × `spacing/4`. Not
  modelled: `animate-pulse`.
- Example: skeleton-demo. Raw widths 250 and 200 (`w-[250px]`, `w-[200px]`); the circle is
  `spacing/12` with `radius/full`.

### Avatar (page `15:2`)

- `AvatarImage` component `15:3`: placeholder fill bound to `muted` (images can't be fetched).
- `AvatarFallback` set `15:10`, 3 variants: `size` (default, sm, lg), following the parent
  Avatar (sm uses `text-xs`). Property `text`.
- `AvatarBadge` set `15:18`, 3 variants: `size` sm 8px (no icon), default 10px, lg 12px; icon
  8px (`size-2`). Properties `icon`, `icon swap`. `ring-2 ring-background` = 2px outside stroke.
- `Avatar` set `15:36`, 3 variants: `size` default (32), sm (24), lg (40). Properties `image`
  (default on), `badge`. Clips content with `radius/full` like `overflow-hidden rounded-full`,
  so the badge is clipped at the corner as in the code.
- `AvatarGroupCount` set `15:43`, 3 variants: `size`. Property `text`. Not modelled: svg
  children.
- `AvatarGroup` component `15:44`: `children` slot with three ringed Avatars and an
  AvatarGroupCount. Raw: slot gap −8 (`-space-x-2`; spacing variables are positive only).
- Example: avatar-demo (gap-12). `rounded-lg` on the second avatar is an instance radius
  override bound to `radius/lg`. The group of three is an AvatarGroup instance (the demo writes
  the same classes on a div); `grayscale` is not modelled. With the image placeholder on, every
  avatar reads as a muted circle.

### Aspect Ratio (page `15:149`)

- `AspectRatio` set `15:153`, 3 variants: `ratio` = 16:9, 4:3, 1:1 (320 wide, aspect ratio
  locked). The component has no styles of its own, so the set looks empty on the canvas.
  `ratio` is a preset, not the numeric prop.
- Example: aspect-ratio-demo at a raw 450px width (the demo has no width), with the demo's
  `rounded-lg bg-muted` as instance overrides; the image is the muted fill.
  `dark:brightness-[0.2] dark:grayscale` not modelled.

### Card (page `16:2`)

- Components: `CardTitle` `16:3`, `CardDescription` `16:5`, `CardAction` `16:7` (slot),
  `CardHeader` `16:10` (properties `description`, `action`), `CardContent` `16:19` (slot),
  `CardFooter` `16:22` (slot), `Card` `16:25` (slot holding the three parts, gap-6).
- Raw: Card width is 384 (`spacing/96`, the demo's `max-w-sm`; the code has none); parts
  default to 382 (384 minus the 1px border each side) and are Fill container inside Card.
  CardHeader's grid (`grid-cols-[1fr_auto]`, action spanning both rows) is a row: a
  title/description column (gap-2) and the CardAction. Not modelled: `[.border-b]:pb-6`,
  `[.border-t]:pt-6`, `@container`.
- Example: card-demo login card. Header: Button variant=link "Sign Up" in CardAction.
  Content: Label instances, and **plain placeholder frames for the inputs** ("Input
  (placeholder)": h-9, radius/md, border `input`, px-3 py-1, `shadow/xs`, text-sm
  muted-foreground placeholder), since Input is built later; swap them for Input then. Footer:
  `flex-col gap-2` is a vertical gap-2 frame in the footer slot, because a slot's direction
  can't be overridden on an instance (Figma ignores it silently).

### Alert (page `18:2`)

- `AlertTitle` component `18:3` (TEXT `text`), `AlertDescription` component `18:5` (slot,
  gap-1), `Alert` set `18:30`, 2 variants: `variant` (default, destructive). Properties
  `icon`, `icon swap`, `description`.
- Raw: AlertTitle `tracking-tight` −2.5% letter spacing; maxLines 1 with ellipsis
  (`line-clamp-1`), raw minHeight 16 (`min-h-4`). Alert width 576 (the demo's `max-w-xl`; the
  code is `w-full`). The icon's `translate-y-0.5` is a `spacing/0_5` top padding on its frame.
- The swap property has one default for both variants, so both default to `circle-alert`;
  examples swap per alert. Destructive colours are overrides on the nested title (destructive)
  and description text (destructive at 90%).
- Example: alert-demo. The third alert's `<p>` has raw 162.5% line height
  (`leading-relaxed`) and the `<ul>` is a Figma bulleted list.

### Empty (page `20:2`)

- `EmptyMedia` set `20:11`, 2 variants: `variant` (default, icon), property `icon` (24px,
  lucide default; size-6 on icon). `EmptyTitle` `20:12`, `EmptyDescription` `20:14`,
  `EmptyHeader` `20:16` (properties `media`, `description`), `EmptyContent` `20:25` (slot,
  gap-4), `Empty` `20:35` (slot, gap-6).
- Raw / decided: EmptyMedia `mb-2` is an 8px bottom padding inside the component. EmptyHeader
  and EmptyContent `max-w-sm` are a 384 width (`spacing/96`). Empty padding is `md:p-12`
  (48px, the desktop value; base is p-6). `border-dashed` alone gives no border, so Empty has
  no stroke. EmptyTitle tracking −2.5%; EmptyDescription raw 162.5% line height
  (`text-sm/relaxed`). Not modelled: text-balance, link styles inside the description.
- Example: empty-demo. The demo's icon is Tabler `IconFolderCode`; lucide `folder-code` is
  used instead (the library has lucide icons only). "Learn More" is Button link sm with
  `text-muted-foreground` as text and icon overrides.

### Item (page `21:2`)

- `ItemMedia` set `21:11`, 3 variants: `variant` (default = children slot, icon = 32px
  bordered muted box with a 16px swap icon, image = 40px clipped box with a muted placeholder).
  Properties `icon`, `children`.
- `ItemTitle` `21:12`, `ItemDescription` `21:14`, `ItemContent` `21:16` (slot, gap-1),
  `ItemActions` `21:22` (slot, gap-2), `ItemHeader` `21:32`, `ItemFooter` `21:35` (slots,
  space-between gap-2), `ItemSeparator` `21:38` (a Separator instance).
- `Item` set `21:208`, 12 variants: `variant` (default, outline, muted) × `size` (default, sm)
  at state=default, plus `state` hover and focus at size=default. Children slot wraps
  (`flex-wrap`) and holds the gap. hover is the asChild link hover (`bg-accent/50`).
- `ItemGroup` `21:209`: slot with Item, ItemSeparator, Item.
- Raw: ItemTitle 137.5% line height (`leading-snug`), ItemDescription 150% (`leading-normal`)
  with maxLines 2 (`line-clamp-2`). Item width 448 (the demo's `max-w-md`); ItemContent,
  ItemHeader and ItemFooter default to 300 and are Fill container in an Item. Not modelled:
  media `self-start translate-y-0.5` when the Item has a description, ItemHeader/ItemFooter
  `basis-full` (set Fill and a min width so they wrap onto their own row).
- Example: item-demo. The verified icon is a 20px badge-check (`size-5`) in ItemMedia's slot,
  the chevron a 16px icon in ItemActions' slot.

### Notes for the next groups

- A nested instance inside an instance can't be resized ("This property cannot be overridden
  in an instance: size"). Anything a demo sizes per use (`className="size-5"` on an icon) needs
  a slot, where you append an instance you sized first.
- After an INSTANCE_SWAP via `setProperties`, the swapped node can lose its layer name; find it
  by position or type, not by name.
- An INSTANCE_SWAP property has one default for the whole set. Swapping the icon inside one
  variant's main component changes it for every variant.
- Binding `fontFamily` on a text node that has a text style does nothing. Detach the style first
  (`setTextStyleIdAsync('')`) and bind all four font variables.
- `muted`, `accent` and `secondary` are the same light grey as the Figma canvas, so components
  in those colours look empty on the canvas. The Examples frames show them properly.
- A failed `use_figma` script rolled back completely here, pages included, so a rerun didn't
  leave duplicates.

## Group 2

Input, Textarea, Checkbox, Radio Group, Switch, Slider, Progress, Toggle, Toggle Group, Button
Group, Input Group, Input OTP, Native Select, Select, Field, Form.
Figma version: "Group 2: form controls" (`2432189797961073496`).

Demos: input, textarea, checkbox, slider, progress, button-group, input-group, input-otp,
native-select and select were fetched from the registry. radio-group, switch, toggle,
toggle-group, field and form returned 403 (Vercel security checkpoint), so those demos were
rebuilt from the docs.

Conventions decided in this group:

- **`state`** (Figma-only) holds the interaction states: `default`, `focus` (border `ring` +
  `ring/focus`), `invalid` (border `destructive` + `ring/invalid`), `disabled` (opacity 0.5),
  and `filled` / `hover` / `active` where they matter. Checkbox, RadioGroupItem, Switch, Toggle
  and Select use the `data-state` values (`checked`/`unchecked`, `on`/`off`).
- **Rings need a fill and clipping.** A `ring/*` effect (DROP_SHADOW, spread 3) renders nothing
  on a node without a fill or with `clipsContent = false`. Ring variants get
  `clipsContent = true` and, when they have no fill, `background` at 2% (`ring()` in
  `tools/helpers-ext.js`). A paint opacity of 0.01 is silently stored as 1; 0.02 sticks.
- **Values and placeholders** are a TEXT property `value`; `default` shows it in
  `muted-foreground` as a placeholder, `filled` in `foreground`.
- **Composite controls wrap exposed instances**: ToggleGroupItem wraps a Toggle,
  InputGroupButton wraps a Button, FormLabel wraps a Label, so their props stay reachable.
- **Joined groups** (ButtonGroup, ToggleGroup spacing 0) square the inner corners and drop the
  doubled inner border (`join()`); ToggleGroupItem has a `position` variant (first, middle,
  last, spaced) for this.
- Icons added to the Icons page: `icon/bookmark` (`24:100`), `icon/heart` (`24:105`).
- Group 1 placeholders swapped: Label page checkbox placeholders `12:9` / `12:15` are now
  Checkbox instances `26:72` / `26:73`; the four login-card inputs on the Card page are Input
  instances `26:168`, `26:171`, `26:174`, `26:177` (Fill width).

### Input (page `25:2`)

- `Input` set `25:18`, 5 variants: `state` (default, filled, focus, invalid, disabled).
  Property `value`. Width 320 bound to `spacing/80`. Examples `25:21`, Dark `25:22`.
- Not modelled: `dark:bg-input/30`, file input styles, `md:text-sm` (text-sm throughout).

### Textarea (page `25:25`)

- `Textarea` set `25:36`, 5 variants (as Input). `minHeight` bound to `spacing/16`
  (`min-h-16`). Examples `25:39`, Dark `25:40`.

### Checkbox (page `26:2`)

- `Checkbox` set `26:19`, 8 variants: `data-state` (unchecked, checked) × `state` (default,
  focus, invalid, disabled). Raw 4px radius (`rounded-[4px]`). Checked keeps the `primary`
  border on invalid (as the CSS does).
- Example: checkbox-demo, 4 rows; the card row uses Tailwind `blue/50`, `blue/600` (and in
  Dark `blue/950`, `blue/900`, `blue/700`) as overrides for the `dark:` classes. Examples
  `26:44`, Dark `26:45`.

### Radio Group (page `27:2`)

- `RadioGroupItem` set `27:19`, 8 variants (as Checkbox). The indicator is `icon/circle` at
  8px with a `primary` fill.
- `RadioGroup` component `27:20`: `children` slot, gap-3, with the Default / Comfortable /
  Compact rows (rebuilt demo). Examples `27:52`, Dark `27:53`.

### Switch (page `28:2`)

- `Switch` set `28:19`, 8 variants: `size` (default, sm) × `data-state`, plus `state` focus and
  disabled at size default. Raw height 18.4 (`h-[1.15rem]`). Examples `28:30`, Dark `28:31`
  (Dark overrides for `dark:data-[state=unchecked]:bg-input/80` and the dark thumb colours).

### Slider (page `29:2`)

- `Slider` set `29:39`, 9 variants: `orientation`, `value` presets 0/25/50/75/100, `state`
  hover / focus / disabled, vertical. Built with constraints, not auto layout. Raw: the thumb
  ring is spread 4 (`ring-4`) with `shadow-sm`. `value` is a preset, not the numeric prop.
  Examples `29:44`, Dark `29:45`.

### Progress (page `29:50`)

- `Progress` set `29:77`, 13 variants: `value` 0, 10 … 100, plus 13 and 66 (the demo animates
  13 → 66). Track `primary/20` is a rectangle `track (primary/20)` with layer opacity 0.2 (see
  the notes). Examples `29:80`, Dark `29:81`.

### Toggle (page `30:2`)

- `Toggle` set `30:83`, 20 variants: `variant` (default, outline) × `size` (default, sm, lg) ×
  `data-state` (off, on) = 12, plus `state` hover / focus / invalid / disabled per variant.
  Properties `label`, `show label`, `show icon`, `icon`. `minWidth` bound per size.
- Example: rebuilt toggle-demo (Bookmark, outline sm; off, and on with the svg in
  `blue/500`). Examples `30:95`, Dark `30:96`.

### Toggle Group (page `31:2`)

- `ToggleGroupItem` set `31:129`, 24 variants: `variant` × `size` × `position` (first, middle,
  last, spaced), wrapping an exposed Toggle. `ToggleGroup` component `31:130` (`children` slot).
- Examples: rebuilt toggle-group-demo (spacing 2, Star / Heart / Bookmark) plus a joined
  B / I / U group. Examples `31:213`, Dark `31:214`.

### Button Group (page `32:2`)

- `ButtonGroupText` `32:3`, `ButtonGroupSeparator` `32:7`, `ButtonGroup` set `32:36`
  (`orientation` horizontal, vertical; `children` slot). In examples the separator and text
  are Fill height (32 / 36) inside the group.
- Examples: button-group-demo, separator, text + input, vertical. Examples `32:199`, Dark
  `32:200`.

### Input Group (page `33:2`)

- `InputGroupText` `33:3`; `InputGroupAddon` set `33:18` (`align` inline-start, inline-end,
  block-start, block-end); `InputGroupButton` set `33:95` (16 variants, wraps an exposed
  Button); `InputGroupInput` `33:96`; `InputGroupTextarea` `33:99`; `InputGroup` set `33:146`
  (`layout` inline, block, plus `state` focus, invalid = 4).
- Raw: addon padding 4.8 (`py-1.5` at `text-sm` em), InputGroupButton radius 5
  (`rounded-[calc(var(--radius)-5px)]`); `size-3.5` svg on xs not modelled. Ghost/outline
  buttons inherit `muted-foreground` from the addon: their text and icon carry that override.
- Examples: input-group-demo (4 rows). The demo's Tabler icons became lucide `info`, `plus`,
  `check`. Examples `34:204`, Dark `34:205`.

### Input OTP (page `35:2`)

- `InputOTPSlot` set `35:39`, 12 variants: `position` (first, middle, last) × `state`
  (default, active, invalid, active-invalid). Properties `char`, `show char`, `caret`.
- `InputOTPGroup` `35:40`, `InputOTPSeparator` `35:51`, `InputOTP` `35:54`. Group and
  container slots don't clip, so the active slot's ring shows. Examples `35:154`, Dark `35:155`.

### Native Select (page `36:2`)

- `NativeSelect` set `36:23`, 5 variants: `size=default` × `state` (default, filled, focus,
  invalid, disabled). Examples `36:28`, Dark `36:29`.

### Select (page `38:2`)

- `SelectTrigger` set `38:31` (7: size default/sm × states), `SelectItem` set `38:68` (6:
  default, focus = highlighted `accent`, disabled, selected with check), `SelectLabel`
  `38:69`, `SelectSeparator` `38:71`, `SelectScrollUpButton` `38:73`,
  `SelectScrollDownButton` `38:76`, `SelectContent` `38:79` (BOOLEANs for the scroll buttons,
  `children` slot with p-1).
- Raw: SelectContent `minWidth` 128 (`min-w-[8rem]`); the separator's `-mx-1` overhang is not
  modelled.
- Examples: closed trigger, the open select-demo (trigger `state=default`, since focus moves
  into the list), and an open scrollable list with groups. Examples `38:235`, Dark `38:236`.

### Field (page `39:2`)

- `FieldTitle` `39:3`, `FieldDescription` `39:5`, `FieldLegend` `39:11`, `FieldError` set
  `39:16` (single, multiple), `FieldSeparator` set `39:23` (content false/true), `FieldContent`
  `39:27`, `Field` set `39:63` (`orientation` vertical, horizontal, responsive), `FieldLabel`
  `39:127`, `FieldLabel (choice card)` set `40:1175` (`39:64` unchecked, `39:94` checked),
  `FieldGroup` `39:128`, `FieldSet` `39:148`.
- The choice card is a separate set: it contains a Field, which contains a FieldLabel, and
  `combineAsVariants` silently drops variants that would make a cycle. Its checked `primary/5`
  background is a `bg (primary/5)` rectangle with layer opacity 0.05.
- Raw: legend-to-description gap −6, responsive Field input width 200. Not modelled:
  FieldSeparator `-my-2`, container queries.
- Example: rebuilt field-demo at 448 wide, plus a "parts and states" column. Examples
  `40:2670`, Dark `40:2671`.

### Form (page `41:2`)

- `FormLabel` set `41:9` (`data-error` false, true = `destructive` text; wraps an exposed
  Label), `FormControl` `41:10` (Radix Slot: no styles, a `children` slot holding the control),
  `FormDescription` `41:14`, `FormMessage` `41:16`, `FormItem` `41:18` (`children` slot,
  gap-2). FormField and Form are react-hook-form wiring with no visuals. Default width 384.
- Example: rebuilt form-demo (Username, Input "shadcn", description, Submit; space-y-6) and
  the same form with an error (FormLabel data-error, Input invalid, FormMessage). Examples
  `41:79`, Dark `41:80`.

### Notes for the next groups

- **Paint opacity on a variable-bound fill is lost in instances.** A fill bound to a colour
  variable at, say, 5% shows correctly on the main component, but every instance renders it at
  100%. For `bg-primary/5`, `bg-primary/20` and the like, use a child rectangle with the
  full-opacity variable fill and a layer opacity (Progress track, choice card). The 2% ring
  fills turn into opaque `background` in instances too, which is harmless on a `background`
  surface but shows on `card` in Dark.
- **Group 1's focus rings probably don't render.** Button and Badge focus/invalid variants
  have no `clipsContent` (and some no fill), so their `ring/*` spread is invisible. Not fixed
  here, as those pages belong to Group 1.
- **Slots** default to a fixed 100px size and a white fill: set both sizing modes to AUTO and
  `fills = []` (`mkSlot()`). An instance can override a slot's `itemSpacing`, but not its
  `layoutMode` (it breaks to NONE). `createSlot` exists on components only.
- **Swapped icons lose nested overrides.** After an INSTANCE_SWAP, recolour the new icon's
  Vector (e.g. `muted-foreground` in InputGroupButton).
- Instances are named after the component set, not the variant: find them by
  `mainComponent.name` or `mainComponent.parent.id`.
- `children.indexOf(node)` can return −1 for a node found with `findAll` inside an instance
  slot; compare ids instead.

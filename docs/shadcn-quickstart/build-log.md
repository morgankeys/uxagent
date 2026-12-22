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
- Not modelled: `dark:bg-input/30` (fixed: see "Namespace and Dark helpers"), file input styles, `md:text-sm` (text-sm throughout).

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

## Group 3

Dropdown Menu, Context Menu, Menubar, Command, Combobox, Navigation Menu.
Figma version: "Group 3: menus" (`2432194376855147277`).

Demos: dropdown-menu-demo, dropdown-menu-checkboxes, context-menu-demo, menubar-demo,
command-demo, combobox-demo and navigation-menu-demo were fetched from the registry.
dropdown-menu-radio-group and command-dialog-demo returned 403 (Vercel security checkpoint), so
those two were rebuilt from the docs.

Conventions decided in this group:

- **Menu rows** (items, checkbox and radio items, sub triggers) have a fixed width that fits their
  content (214 in a `w-56` DropdownMenuContent, 182 in a 192 MenubarContent, 300 for CommandItem)
  and are Fill container inside a content slot. Their text fills the row, so `ml-auto` shortcuts and
  chevrons sit at the right.
- **`state`** for menu rows: `default`, `focus` (Radix highlighted: `focus:bg-accent
  text-accent-foreground`; `selected` on CommandItem, which is cmdk's `data-selected`), `disabled`
  (opacity 0.5), `open` on sub triggers (`data-[state=open]`). Checkbox and radio items add
  `data-state` checked/unchecked. `inset` is a variant (`data-[inset]:pl-8`).
- **Shortcuts** are exposed nested instances behind a BOOLEAN `shortcut`; set their text on the
  nested instance. Leading icons are BOOLEAN `icon` + INSTANCE_SWAP `icon swap` (default off).
- **Radix ItemIndicator** (`absolute left-2 size-3.5`) is an absolutely positioned 14px frame at
  x 8, centred vertically, holding the 16px CheckIcon or the 8px filled CircleIcon (hidden when
  unchecked).
- **Popups are placed by x/y** in a plain frame (`stage()`), like Radix: DropdownMenuContent 4px
  under its trigger (sideOffset 4, align start), MenubarContent at the trigger's x − 4 and 8px
  below (alignOffset −4, sideOffset 8), sub menus at the sub trigger's right edge and 5px above it
  so their first item lines up, NavigationMenuContent 6px under its item (`mt-1.5`), PopoverContent
  4px under its trigger. The context menu opens at a pointer position inside its trigger.
- **Translucent backgrounds** (`bg-destructive/10`, `bg-accent/50`, `bg-black/50`) are a `bg`
  rectangle with layer opacity (`tint()`), never a paint opacity (see the notes).
- Icons added to the Icons page: `icon/calculator` (`44:13`), `icon/smile` (`44:21`),
  `icon/circle-help` (`44:28`).
- **Shared parts.** Context Menu and Menubar reuse the Dropdown Menu components wherever shadcn's
  classes are identical: `DropdownMenuItem` is ContextMenuItem and MenubarItem;
  `DropdownMenuCheckboxItem` / `DropdownMenuRadioItem` are ContextMenuCheckboxItem /
  ContextMenuRadioItem; `DropdownMenuLabel` is MenubarLabel; `DropdownMenuSeparator` and
  `DropdownMenuShortcut` are the Context Menu and Menubar separators and shortcuts;
  `DropdownMenuContent` is ContextMenuContent; `DropdownMenuSubContent` is ContextMenuSubContent
  and MenubarSubContent. Where the classes differ they have their own sets (below).

### Dropdown Menu (page `45:2`)

- `DropdownMenuShortcut` `45:3` (TEXT `text`). Raw: `tracking-widest` is 10% letter spacing.
- `DropdownMenuLabel` set `45:9`, 2 variants: `inset` (false, true). TEXT `text`.
- `DropdownMenuSeparator` `45:10`: 4px padding top and bottom (`my-1`) around a 1px `border` line.
- `DropdownMenuItem` set `45:86`, 12 variants: `variant` (default, destructive) × `inset` ×
  `state` (default, focus, disabled). Properties `text`, `icon`, `icon swap`, `shortcut`.
  Destructive focus is a `bg (destructive/10)` rectangle at 10% opacity; text and icon
  `destructive`.
- `DropdownMenuCheckboxItem` set `45:117` and `DropdownMenuRadioItem` set `45:148`, 6 variants
  each: `data-state` (unchecked, checked) × `state` (default, focus, disabled). TEXT `text`.
- `DropdownMenuSubTrigger` set `45:185`, 6 variants: `inset` × `state` (default, focus, open).
  Properties `text`, `icon`, `icon swap`; chevron in `muted-foreground`.
- `DropdownMenuGroup` `45:186` (no styles, `children` slot). DropdownMenuRadioGroup is not a
  component (no styles); the radio items sit directly in the content.
- `DropdownMenuContent` `45:224`: `children` slot, width 224 bound to `spacing/56` (the demos'
  `w-56`), raw `minWidth` 128 (`min-w-[8rem]`), shadow-md. `DropdownMenuSubContent` `45:238`:
  shadow-lg, raw width and minWidth 128.
- Item text binds `popover-foreground` (inherited from the content), labels too.
- Not modelled: `-mx-1` on the separator, `dark:data-[variant=destructive]:focus:bg-destructive/20`,
  Radix max height and animations. The trigger is a Button instance (`asChild`), not a component.
- Examples `46:508`, Dark `46:509`: dropdown-menu-demo (Invite users sub menu open),
  dropdown-menu-checkboxes, **dropdown-menu-radio-group (rebuilt)** (Panel Position: Top, Bottom
  checked, Right), and a "parts and states" menu (icons, inset, focus, disabled, destructive).

### Context Menu (page `47:2`)

- `ContextMenuLabel` set `47:7`, 2 variants: `inset`. Own set because it adds `text-foreground`.
- `ContextMenuSubTrigger` set `47:44`, 6 variants: `inset` × `state` (default, focus, open). Own
  set because it has no `gap-2`.
- Everything else is the Dropdown Menu components (see Shared parts).
- Example: context-menu-demo. The trigger is a plain frame (ContextMenuTrigger has no styles; the
  demo's classes): 300 × 150 raw, `rounded-md`, 1px `border` stroke with a raw [3, 3] dash pattern
  (`border-dashed`). Content `w-52` and sub content `w-44` are width bindings on the instances.
  The menu opens at a raw pointer position (160, 100) inside the trigger. Examples `47:221`, Dark
  `47:222`.

### Menubar (page `48:2`)

- `MenubarTrigger` set `48:9`, 3 variants: `state` (default, focus, open). TEXT `text`.
- `Menubar` `48:10`: height `spacing/9`, `p-1`, border, `shadow-xs`; `children` slot (gap-1) with
  four triggers.
- `MenubarContent` `48:20`: raw width and minWidth 192 (`min-w-[12rem]`), shadow-md, `children`
  slot. In code it grows to its widest item; the View menu example is a raw 240.
- `MenubarCheckboxItem` set `48:66` and `MenubarRadioItem` set `48:97`, 6 variants each (as the
  Dropdown ones). Own sets because they are `rounded-xs`.
- `MenubarSubTrigger` set `48:122`, 6 variants: `inset` × `state`. Own set: no gap, and the chevron
  takes the text colour (no `[&_svg]` muted rule).
- Examples `48:508`, Dark `48:509`: menubar-demo four times, with File, Edit (Find sub menu open),
  View and Profiles open.

### Command (page `49:2`)

- `CommandShortcut` `49:3` (same classes as DropdownMenuShortcut; own component for the export).
- `CommandItem` set `49:29`, 3 variants: `state` (default, selected, disabled). Properties `text`,
  `icon` (default on), `icon swap`, `shortcut`, `check` (a trailing CheckIcon for the combobox
  demo's `ml-auto` check).
- `CommandGroup` `49:30`: `p-1`, heading frame (`px-2 py-1.5 text-xs font-medium
  text-muted-foreground`), TEXT `heading`, BOOLEAN `show heading`, `children` slot. Width 308.
- `CommandSeparator` `49:55` (1px `border`, `-mx-1` not modelled), `CommandEmpty` `49:56` (`py-6`,
  centred, TEXT `text`).
- `CommandInput` set `49:66`, 2 variants: `state` (default = placeholder, filled). TEXT `value`.
  Height `spacing/9`, bottom border only; the search icon is at 50% layer opacity.
- `CommandList` `49:67`: `children` slot, raw `maxHeight` 300 (`max-h-[300px]`), clips.
- `Command` `49:85`: `children` slot (CommandInput + CommandList), raw width 450 (the demo's
  `md:min-w-[450px]`).
- Examples `50:655`, Dark `50:656`: command-demo (`rounded-lg border shadow-md` as instance
  overrides; the first item is `selected`, as cmdk highlights it), a "no results" Command with
  CommandEmpty, and **command-dialog-demo (rebuilt)**: "Press" + a Kbd instance `⌘J` (the demo
  writes its own `<kbd>`), then the open dialog: **DialogOverlay and DialogContent are placeholder
  frames** (`bg-black/50` rectangle; `rounded-lg border bg-background shadow-lg`, width 512 for
  `sm:max-w-lg`, a 70% `x` close icon at top-4 right-4), for group 4 to swap for the Dialog
  components. CommandDialog's classes are instance overrides: input height `spacing/12`, groups
  `px-2` (later groups `pt-0`), items `py-3`. The list clips at 300 as in code. Not modelled: the
  dialog's `size-5` svgs (nested icons in instances can't be resized), the sr-only DialogHeader.

### Combobox (page `51:2`)

- shadcn's Combobox docs example is a composition (Popover + Command + Button); it is built from
  instances, with no combobox component. (The local registry copy also has a Base UI `combobox`
  ui file with `Combobox*` exports; that is not modelled here.)
- **`PopoverContent (placeholder)` `51:3`**: a local component from PopoverContent's classes
  (`w-72` bound to `spacing/72`, `p-4`, `rounded-md border bg-popover shadow-md`, `children`
  slot). Group 4 builds Popover and swaps these instances for the real PopoverContent.
- Trigger: a Button instance (outline) at a raw 200 width (`w-[200px]`), `justify-between`
  (space between), `icon right` on with `chevrons-up-down` at 50% opacity.
- Popup: PopoverContent placeholder at 200 wide with padding 0 (`w-[200px] p-0`), holding a
  Command with CommandInput "Search framework..." and a CommandList > CommandGroup (no heading)
  of five CommandItems (icon off, `check` on the selected value). The `opacity-0` check on
  unselected items is hidden rather than transparent.
- Examples `51:513`, Dark `51:514`: closed, open, open with Next.js selected.

### Navigation Menu (page `52:2`)

- `NavigationMenuTrigger` set `52:29`, 5 variants: `data-state=closed` × `state` (default, hover,
  focus, disabled) and `data-state=open`. TEXT `label`. Open is a `bg (accent/50)` rectangle with
  the chevron turned 180°. Raw: chevron frame top padding 2 (`relative top-[1px]` moves the
  centred 12px icon down 1px).
- `NavigationMenuLink` set `52:53`, 6 variants: `trigger style` (false, true =
  `className={navigationMenuTriggerStyle()}`) × `state` (false: default, hover, active, focus;
  true: default, hover). `children` slot (gap-1); default content is the demo's ListItem.
  Active is `bg (accent/50)`. Width 240 for trigger style false. Raw: description leading-snug
  137.5%, `line-clamp-2` as maxLines 2.
- `NavigationMenuContent` set `52:82`, 2 variants: `viewport` (true = padding only; false = its
  own surface: border, `bg-popover`, `rounded-md`, `shadow` = `shadow/sm`). Padding `p-2 pr-2.5`.
- `NavigationMenuViewport` `52:83` (surface + slot), `NavigationMenuIndicator` `52:99` (raw 100
  wide, `h-1.5`, an 8px `border` square rotated 45° with `rounded-tl-sm` and shadow-md at 60%
  down, clipped), `NavigationMenuItem` `52:101` (no styles, slot), `NavigationMenuList` `52:108`
  (slot, gap-1), `NavigationMenu` `52:124` (slot).
- Example: navigation-menu-demo at desktop (`viewport={isMobile}` = false), five times with Home,
  Components, List, Simple and With Icon open. Home: `lg:w-[500px]` grid with raw column widths
  210.86 / 281.14 (`grid-cols-[.75fr_1fr]` minus gap-2) and the hero link (`rounded-md p-6
  justify-end`, a linear gradient from `muted` at 50% to `muted` with both stops bound to
  `color/muted`, title `text-lg font-medium` with `mt-4 mb-2` as padding 16 / 8, description
  leading-tight 125%). Components: 600 wide (`lg:w-[600px]`), two columns of raw 296. List,
  Simple and With Icon: 300 / 200 / 200 wide; their three links share one `<li>`, so `gap-4` does
  not separate them. Examples `53:1138`, Dark `53:1139`.
- Not modelled: hover/focus text colour on slot text (slot children keep their own colours),
  responsive classes (`md:`, `lg:` take the desktop value), animations, the indicator in the demo.

### Notes for the next groups

- **A vertical auto-layout frame hugs its width until you set `counterAxisSizingMode = 'FIXED'`.**
  `size(k, w, null)` binds the width but the frame still hugs, so DropdownMenuContent shrank to its
  128 `minWidth`. Use `lockW()` (or `fixW()`) for fixed widths.
- **Paint opacity on a variable fill rendered opaque even on a plain frame** (the command dialog's
  `bg-black/50` overlay, not an instance). Use a `tint()` rectangle with layer opacity for every
  translucent colour.
- **Popups are free-placed.** A stage frame without auto layout holds the trigger and the popup at
  Radix's offsets; compute sub menu positions with `relPos()` after the content is filled (and
  again after any width change: the Dropdown sub menu had to be re-placed after the fix above).
- **Nested slots fill fine through instances**: a Command instance's slot holds a CommandList
  instance whose slot holds CommandGroup instances whose slots hold items.
- Instance padding and height overrides bound to spacing variables work (CommandDialog's `py-3`,
  `h-12`), but nested icons still can't be resized (`size-5`).
- Gradient fills accept bound colour variables on their stops (`gradientStops[i].boundVariables.
  color`) without an error. On the canvas the `from-muted/50` end is hard to tell from `muted`, so
  check a stop's alpha in the UI before relying on it.
- **Group 4**: swap the Combobox page's `PopoverContent (placeholder)` instances, and the Command
  page's `DialogOverlay (placeholder)` / `DialogContent (placeholder)` frames in
  command-dialog-demo, for the real Popover and Dialog components.

## Group 4

Dialog, Alert Dialog, Sheet, Drawer, Popover, Hover Card, Tooltip, Sonner.
Figma version: "Group 4: overlays" (`2432198821054789592`).

Demos: dialog-demo, alert-dialog-demo, sheet-demo, sheet-side, drawer-demo, popover-demo,
tooltip-demo and sonner-types were fetched from the registry. hover-card-demo and sonner-demo
returned 403 (Vercel security checkpoint), so those two were rebuilt from the docs. Sonner's toast
styles come from the `sonner` package itself (2.0.8, `dist/index.mjs`), not from shadcn's classes.

Conventions decided in this group:

- **Overlays sit on a viewport stand-in.** Dialogs, sheets and drawers are shown in a `viewport()`
  frame (800 × 600, or smaller for secondary examples): a clipped frame with a `background` fill and
  a `border` edge, no auto layout. The page behind is the demo's trigger, centred. A DialogOverlay
  instance is stretched over the whole frame (`fixed inset-0`), then the content is placed by x/y:
  dialogs centred, sheets and drawers against their edge.
- **`bg-black/50`** is DialogOverlay's `bg (black/50)` rectangle: Tailwind `color/black` at layer
  opacity 0.5, stretched (the `tint()` rule).
- **Shared overlay parts.** One overlay and one description serve all four families, because the
  classes are identical: `DialogOverlay` is AlertDialogOverlay, SheetOverlay and DrawerOverlay;
  `DialogDescription` is AlertDialogDescription, SheetDescription and DrawerDescription;
  `SheetTitle` is DrawerTitle; `SheetFooter` is DrawerFooter. Where classes differ the part has its
  own component (below).
- **Close buttons** (DialogContent, SheetContent) are a 16px `close` frame holding `icon/x`,
  absolute at top-4 right-4 with MAX/MIN constraints, `radius/xs`, layer opacity 0.7, behind a
  BOOLEAN `close button` (`showCloseButton`, default on).
- **`mt-auto`** on a footer in a fixed-height column (SheetContent and DrawerContent right/left) is a
  `mt-auto (spacer)` frame with `layoutGrow = 1` before the footer.
- **Single-side borders** (`border-l`, `border-t`) are a 1px `border` stroke with the other side
  weights at 0 (`sides()`).
- **Popups** use the group 3 stage rule: Popover and Hover Card centred on the trigger, 4px below
  (`popBelow()`); Tooltip 5px from its trigger on its side (`placeSide()`), because Radix adds the
  5px arrow height to `sideOffset={0}`.
- **Breakpoints take the desktop value** (`sm:` and `md:`), as before: DialogHeader is left aligned,
  DialogFooter is a right-aligned row, DrawerHeader has a `breakpoint` variant for both.
- No icons were added: `x`, `minus`, `plus`, `circle-check`, `info`, `triangle-alert`, `octagon-x`,
  `loader-circle` and `circle-alert` were already there.
- **Group 3 placeholders swapped.** Combobox page: the four `PopoverContent (placeholder)` instances
  are now PopoverContent instances `62:487`, `62:575`, `62:665`, `62:753` (raw width 200 and padding
  0 for `w-[200px] p-0`, holding a clone of the original Command); the placeholder component `51:3` is
  deleted and the Examples frames moved up to y = 0. Command page: the two `DialogOverlay
  (placeholder)` frames are replaced by `CommandDialog (open)` frames `57:555` and `57:634`, each a
  640 × 520 frame with a DialogOverlay instance (`57:556`, `57:635`) and a DialogContent instance
  (`57:558`, `57:637`) with padding 0 and clipping (`overflow-hidden p-0`) holding the original
  Command instance; the close X now comes from DialogContent.

### Dialog (page `57:2`)

- `DialogOverlay` `57:3`: 480 × 320 default, no auto layout, the `bg (black/50)` rectangle stretched.
  Resize instances to the viewport.
- `DialogTitle` `57:5` (`text-lg/semibold leading-none`), `DialogDescription` `57:7`
  (`text-sm/normal`, `muted-foreground`), both TEXT `text`, width 462.
- `DialogHeader` `57:9`: gap-2, exposed DialogTitle and DialogDescription, BOOLEAN `description`.
- `DialogFooter` `57:14`: right-aligned row, gap-2, `children` slot (gap-2) with Cancel (outline) and
  Save changes; BOOLEAN `close button` (default off) shows an outline "Close" Button after the slot
  (`showCloseButton`).
- `DialogContent` `57:38`: width 512 (`sm:max-w-lg`), `p-6`, `rounded-lg`, `border`, `background`,
  `shadow/lg`, `children` slot (gap-4) holding a header and footer; BOOLEAN `close button`.
- Raw: the parts' 462 default width (512 minus p-6 and the 1px border each side; they are Fill
  inside the content). Not modelled: fade/zoom animations, the close button's hover/focus ring,
  `data-[state=open]:bg-accent`, the stacked footer below `sm`.
- Examples `57:183`, Dark `57:184`: dialog-demo closed, dialog-demo open (content at
  `sm:max-w-[425px]`, two Label + Input fields in a gap-4 grid with gap-3 each), and a props example
  (close button off, footer close button on).

### Alert Dialog (page `58:2`)

- `AlertDialogTitle` `58:3`: `text-lg/semibold` (normal leading). Own component: DialogTitle has
  `leading-none`.
- `AlertDialogMedia` `58:5`: a 64px (`size-16`) `rounded-md bg-muted` box with a 32px INSTANCE_SWAP
  `icon` (`circle-alert`); `mb-2` is an 8px bottom padding on the component.
- `AlertDialogHeader` set `58:38`, 4 variants: `size` (default, sm) × `media` (false, true). gap-1.5.
  size=default is left aligned; with media it is a row (media, then title and description, gap-x-6).
  size=sm is centred (text and media). BOOLEAN `description`.
- `AlertDialogFooter` set `58:71`, 2 variants: `size` default (right-aligned row) and sm (two
  equal-width buttons, `grid-cols-2`). `children` slot (gap-2).
- `AlertDialogContent` set `58:106`, 2 variants: `size` default (512) and sm (320, `max-w-xs`). Own
  set: no close button, and the size prop. `children` slot (gap-4).
- Reused: DialogOverlay (AlertDialogOverlay), DialogDescription (AlertDialogDescription), Button
  (AlertDialogAction = variant default, AlertDialogCancel = outline; they have no classes of their
  own).
- Raw: part widths 462 / 270. Not modelled: animations, the stacked footer below `sm`.
- Examples `58:256`, Dark `58:257`: alert-demo closed and open; size=sm with media and size=default
  with media (a destructive "Delete" action) to show the props. The destructive button's
  `dark:bg-destructive/60` is now modelled (fixed in "Dark gaps and notes").

### Sheet (page `59:2`)

- `SheetTitle` `59:3`: `font-semibold text-foreground` at the inherited `text-base` (textV, base,
  semibold, bound line height). Width 351.
- `SheetHeader` `59:5`: `p-4 gap-1.5`, exposed SheetTitle and SheetDescription (DialogDescription),
  BOOLEAN `description`. Width 383.
- `SheetFooter` `59:10`: `p-4`, `children` slot (gap-2) with full-width Save changes and Close.
- `SheetContent` set `59:110`, 4 variants: `side` top `59:28`, right `59:48`, bottom `59:69`, left
  `59:89`. `bg-background shadow-lg gap-4`, one-side border, `children` slot (gap-4), BOOLEAN
  `close button`. Right/left: width 384 (`w-3/4 sm:max-w-sm`), raw height 600 (`h-full` of the
  stand-in viewport), spacer before the footer. Top/bottom: raw width 800 (`inset-x-0`), hug height.
- Not modelled: slide animations, `data-[state=open]:bg-secondary` on the close button.
- Examples `59:496`, Dark `59:497`: the "Open" trigger and sheet-side's 2 × 2 trigger grid;
  sheet-demo open on the right (the body is `flex-1`, so it grows); sheet-side open on all four sides
  (`grid-cols-4` rows: Label right aligned in a raw quarter-width cell, Input filling three columns;
  no `px` on that body, as in the demo).

### Drawer (page `61:2`)

- `DrawerHeader` set `61:13`, 2 variants: `breakpoint` md (desktop: gap-1.5, left) and base (mobile
  top/bottom: gap-0.5, centred). `p-4`. Exposed DrawerTitle (SheetTitle) and DrawerDescription
  (DialogDescription), BOOLEAN `description`.
- `DrawerContent` set `61:125`, 4 variants: `direction` top `61:14`, right `61:50`, bottom `61:75`,
  left `61:100`. `bg-background`, no shadow, `children` slot (no gap). Bottom: `rounded-t-lg
  border-t` and the handle bar (raw width 100, height `spacing/2`, `radius/full`, `muted`; `mt-4` is a
  top padding on the content). Top: `rounded-b-lg border-b`. Right/left: 384 × raw 600, border-l/r,
  spacer before the footer. Top/bottom: raw width 800.
- Reused: DialogOverlay (DrawerOverlay), SheetFooter (DrawerFooter), SheetTitle (DrawerTitle),
  DialogDescription (DrawerDescription).
- Not modelled: vaul drag, `mt-24 max-h-[80vh]`, animations.
- Example: drawer-demo, a bottom drawer whose inner `mx-auto w-full max-w-sm` column is 384 wide:
  header, Minus/Plus outline icon Buttons at `spacing/8` with `radius/full`, "350" (`text-7xl`
  bold, leading-none, raw −5% tracking for `tracking-tighter`), "CALORIES/DAY" (raw 11.2px for
  `text-[0.70rem]`, raw 150% leading, muted), and the bar chart (raw: 120 high, Recharts' 5px margins,
  13 bars at 80% of each band, heights `goal / 400 × 110`, `foreground` at layer opacity 0.9; the demo
  writes `hsl(var(--foreground))`, which is not a valid colour with v4's oklch variables, so the
  rendered colour may differ). Plus the four directions with the default content. Examples
  `61:342`, Dark `61:343`.

### Popover (page `62:2`)

- `PopoverTitle` `62:3` (`text-sm/medium`, `popover-foreground`), `PopoverDescription` `62:5`
  (`text-sm/normal`, muted), both TEXT `text`, width 254.
- `PopoverHeader` `62:7`: gap-1, exposed title and description, BOOLEAN `description`.
- `PopoverContent` `62:12`: width 288 bound to `spacing/72`, `p-4 rounded-md border bg-popover
  shadow-md`, `children` slot holding a PopoverHeader.
- Examples `62:109`, Dark `62:110`: popover-demo closed and open (content `w-80` = 320; "Dimensions"
  `text-base` medium leading-none; four `grid-cols-3` rows with the Label in a raw third-width cell
  and the Input at `spacing/8` height), and a PopoverHeader example.

### Hover Card (page `63:2`)

- `HoverCardContent` `63:3`: as PopoverContent but `w-64` (`spacing/64`, 256), so its own component.
  `children` slot (default content: a PopoverTitle instance as sample text).
- Example: **hover-card-demo (rebuilt)**: a link Button "@nextjs", the card at `w-80` with Avatar
  (default size; the image is the muted placeholder, as in Group 1), and a `space-y-1` column:
  "@nextjs" `text-sm/semibold`, the description `text-sm/normal`, "Joined December 2021"
  `text-xs/normal` muted. Examples `63:45`, Dark `63:46`.

### Tooltip (page `64:2`)

- `TooltipContent` set `64:15`, 4 variants: `side` top, right, bottom, left. `bg-foreground px-3
  py-1.5 rounded-md`, `text-xs/normal` in `background`, TEXT `text`. The arrow is a 10px rectangle
  rotated 45°, raw 2px radius, `foreground`, centred 2px inside the edge that faces the trigger
  (`translate-y-[calc(-50%_-_2px)]`), with constraints that keep it on that edge. The component does
  not clip, so the tip shows about 4px outside.
- Not modelled: `text-balance`, animations, align start/end.
- Examples `64:72`, Dark `64:73`: tooltip-demo (closed, and open above "Hover"), and the four sides
  around Top/Right/Bottom/Left buttons.

### Sonner (page `65:2`)

- `Toast` set `65:54`, 6 variants: `type` default, success, info, warning, error, loading (shadcn's
  lucide icons: circle-check, info, triangle-alert, octagon-x, loader-circle, in
  `popover-foreground`). Properties `title`, `description`, `description text`, `action`, `action
  label`. Named `Toast` because shadcn exports only `Toaster`, which renders sonner's toasts.
- Bound (shadcn's overrides): fill `popover`, 1px `border`, text `popover-foreground`, `radius/base`
  (`--border-radius: var(--radius)`), padding `spacing/4`, gap `spacing/1_5`, action height
  `spacing/6` and padding `spacing/2`, action fill `popover-foreground` with `popover` text
  (`text-xs/medium`).
- **Approximated** (sonner's CSS, no tokens): width 356; font size 13px with the title at weight 500 /
  150% and the description at 400 / 140%; the description's `#3f3f3f` is Tailwind `neutral/700`
  (Light) and its dark `#e8e8e8` is `neutral/200` as an override in the Dark examples; content gap
  2px; the icon's −3px / 4px margins are a raw 13px left padding and a 4px gap after the icon;
  action radius 4px; shadow `0 4px 12px rgba(0,0,0,.1)` as a raw effect. Sonner sets `system-ui`;
  Geist (`font/sans`) is bound instead.
- Not modelled: swipe, stacking animation, close button, `richColors`, `invert`, promise transitions.
- Examples `65:176`, Dark `65:177`: **sonner-demo (rebuilt)** (a toast with description and "Undo"
  action at the bottom right, 24px from the viewport edges), sonner-types (six buttons and the six
  toasts expanded, 14px apart), and a collapsed Toaster of three toasts (the two behind are scaled
  0.95 / 0.9 around their centre, 14px and 28px up, their content hidden, as sonner does).

### Notes for the next groups

- **Moving a node out of an instance's slot fails.** `slot.appendChild(node)` with a node that lives
  in another instance's slot leaves a stale id ("node does not exist"). Clone it into the new slot,
  then remove the old instance. A node in a plain frame moves fine.
- **Overrides on a freshly cloned Dark frame may not stick.** Recolouring nested text in the
  `examples()` Dark clone in the same script left the Light colour; the same assignment in a
  follow-up call worked. Verify Dark overrides with a screenshot.
- **Wrapping auto-layout frames collapse** to the height given in `resize()` unless
  `counterAxisSizingMode = 'AUTO'` is set after the resize (the Sheet trigger grid and the 2 × 2
  example grid were clipped to 10px).
- Text alignment on a text node inside a nested instance needs that node's font loaded first, even
  though it has a text style: load Geist Regular/Medium/SemiBold/Bold at the top of the script.
- Resizing a top-level instance of a hugging vertical component (`d.resize(425, d.height)`) keeps the
  height hugging.
- A slot-only content component's default children are just an example; examples always replace them
  with `fillSlot()`.

## Group 5

Accordion, Collapsible, Tabs, Table, Breadcrumb, Pagination, Scroll Area, Resizable, Carousel,
Calendar, Chart.
Figma version: "Group 5: layout and data" (`2432203207310978394`).

Demos fetched from the registry: accordion-demo, collapsible-demo, tabs-demo, table-demo,
breadcrumb-demo, pagination-demo, scroll-area-demo, scroll-area-horizontal-demo, resizable-demo,
resizable-handle, resizable-vertical, carousel-demo, carousel-orientation, calendar-demo,
date-picker-with-range, chart-bar-demo, chart-bar-demo-tooltip, chart-bar-demo-legend,
chart-tooltip-demo, chart-area-interactive, chart-area-stacked. tabs-demo, pagination-demo,
scroll-area-demo, resizable-demo, carousel-demo, date-picker-with-range and chart-tooltip-demo
returned 403 (Vercel security checkpoint) at first and came through on a retry. calendar-range
returned 404 (no such registry item), so the range calendar was built from calendar-demo plus
date-picker-with-range. Rebuilt from the docs: the Tabs line, vertical and disabled examples and the
Breadcrumb custom separator example.

Conventions decided in this group:

- **Transparent borders** (`border border-transparent`, e.g. TabsTrigger) are a stroke whose paint
  has `visible: false`, not opacity 0 (see the notes). A hidden stroke takes no layout space, so
  where the 1px matters it is a raw padding.
- **Translucent paints** (`border-border/50`): bind the paint, put it on the node, then reassign it
  with the opacity (`{ ...n.strokes[0], opacity: 0.5 }`). `paint(name, 0.5)` alone loses the opacity.
  Fills still use `tint()` where a rectangle is simpler.
- **Charts are static drawings.** Recharts renders SVG from data, so there is no Chart component:
  the Chart page has the HTML parts (tooltip, legend) as components, and the charts are frames of
  rectangles, lines and vectors, bound to `color/chart-1…5`, `border` (grid, at 50%) and
  `muted-foreground` (ticks). Redraw them for new data.
- **States the code does not have as props are a `state` variant** (hover, selected, focus), as
  before: AccordionTrigger, TableRow, BreadcrumbLink, PaginationLink, CalendarDayButton.
- New icons on the Icons page: `icon/slash` `72:4` (SlashIcon, Breadcrumb's custom separator) and
  `icon/trending-up` `72:10` (the chart cards' footer). Already there: chevron-down/up/left/right,
  chevrons-up-down, more-horizontal, grip-vertical, arrow-left/right, calendar.

### Accordion (page `67:2`)

- `AccordionTrigger` set `67:28`, 5 variants: `data-state` closed × `state` default, hover, focus,
  disabled, plus open default. Raw width 448; `py-4 gap-4 rounded-md`, `text-sm/medium` filling the
  row, TEXT `text`. The chevron-down sits in a frame with a 2px (`translate-y-0.5`) top padding, in
  `muted-foreground`, rotated 180° when open. Hover underlines the text; focus is `ring()`; disabled
  is opacity 0.5.
- `AccordionContent` `67:29`: `pb-4`, a vertical `children` slot.
- `AccordionItem` set `67:62`, 4 variants: `data-state` × `last` (the last item has no
  `border-b`). Bottom border via `sides()`, exposed trigger and content.
- `Accordion` `67:63`: a `children` slot.
- Examples `67:196`, Dark `67:197`: accordion-demo with item 1 open (its default), and with item 3
  open. The content slot has gap-4 and two paragraphs (`flex flex-col gap-4 text-balance`).

### Collapsible (page `68:2`)

- `Collapsible` `68:3`, `CollapsibleTrigger` `68:7` (a slot holding a ghost icon-sm Button with
  chevrons-up-down), `CollapsibleContent` `68:14`. They have no classes in shadcn, so they are just
  slots: Collapsible and CollapsibleContent are a fixed raw 350 with the slot on Fill.
- Examples `68:68`, Dark `68:69`: collapsible-demo closed and open. Rows are `rounded-md border px-4
  py-2` in `font-mono text-sm`; the slot's gap override is `gap(..., 2)`.

### Tabs (page `69:2`)

- `TabsTrigger` set `69:66`, 14 variants: `variant` (default, line) × `orientation` × `data-state`
  × `state` (default, hover, focus, disabled). Raw height 29 (`h-[calc(100%-1px)]` of the 36px list
  minus its 3px padding). Inactive text and icon at layer opacity 0.6 (`text-foreground/60`,
  rendered on the child, not the frame). Active default: `background` fill + `shadow/sm`. Line: a 2px
  `foreground` `indicator (after)` rectangle 5px below (`-bottom-1.25`), or 4px to the right when
  vertical. The transparent border is a `visible: false` stroke. Properties `label`, `icon` (BOOLEAN)
  and `icon swap`.
- `TabsList` set `69:137`, 4 variants: `variant` × `orientation`. Default: raw 3px padding, h-9,
  `muted`, `rounded-lg`. Line: transparent, gap-1. `children` slot.
- `TabsContent` `69:138`: 384, a slot. `Tabs` set `69:173`: `orientation`, slot gap-2; horizontal is
  fixed 384.
- Examples `70:660`, Dark `70:661`: tabs-demo with Account and with Password active (a Card whose
  CardContent slot has gap-6 and Label + Input pairs in gap-3 columns, footer Button); **line
  variant (rebuilt)**; **vertical and vertical line (rebuilt)**, TabsContent resized to 200;
  **disabled trigger (rebuilt)**. The icons demo was skipped.

### Table (page `71:2`)

- `TableHead` set `71:7`: `align` left/right, `h-10 px-2`, `text-sm/medium`, TEXT `text`.
- `TableCell` set `71:16`: `align` × `weight` (normal, medium), `p-2`, TEXT `text`. Text only.
- `TableRow` set `71:58`, 4 variants: `state` default, hover, selected at `last=false`, plus default
  at `last=true` (no border-b). Raw width 600. Hover is a `muted` 50% `tint()`, selected a `muted`
  fill. `children` slot: the first cell fixed at 100 (`w-[100px]`), the others Fill.
- `TableHeader` `71:59`, `TableBody` `71:87`, `TableFooter` `71:141` (border-t, `muted` 50% tint,
  `font-medium`), `TableCaption` `71:164` (`pt-4`, centred, `text-sm/normal` muted, TEXT `text`),
  `Table` `71:166`.
- Examples `71:1190`, Dark `71:1191`: table-demo (7 invoices, footer total "$2,500.00", caption) and a
  row states table (INV002 hover, INV004 and INV005 selected).

### Breadcrumb (page `73:2`)

- `BreadcrumbLink` set `73:7`: `state` default (muted-foreground) and hover (foreground). TEXT `text`.
- `BreadcrumbPage` `73:8` (foreground, normal weight), `BreadcrumbSeparator` `73:10` (chevron-right
  at 14px, `[&>svg]:size-3.5`, INSTANCE_SWAP `icon`), `BreadcrumbEllipsis` `73:13` (size-9 with
  more-horizontal at 16), `BreadcrumbItem` `73:16` (slot gap-1.5), `BreadcrumbList` `73:20` (slot
  gap-2.5, `text-sm` muted, wrap), `Breadcrumb` `73:52`.
- Examples `73:496`, Dark `73:497`: breadcrumb-demo (the ellipsis resized to 16, `size-4`, inside a
  `DropdownMenuTrigger` frame); the same with the menu open (DropdownMenuContent locked to 128 wide,
  Documentation / Themes / GitHub, 4px below the trigger, align start); **custom separator
  (rebuilt)** with `icon/slash` and Home in the hover state. List instances are set back to Hug
  after `fillSlot()`.

### Pagination (page `75:2`)

- `PaginationLink` set `75:44`, 5 variants: `size` icon/default × `isActive`, plus icon inactive
  hover. It wraps an exposed Button: outline when active, ghost when not. `size=icon` is Button
  size=default with the width bound to `spacing/9` and padding 0, because the numbered links render
  as square text buttons.
- `PaginationPrevious` `75:45` and `PaginationNext` `75:53`: ghost Button with chevron-left/right and
  the label, `px-2.5` (`pad(b, { l: 2.5, r: 2.5 })`) and `gap-1`.
- `PaginationEllipsis` `75:61` (size-9, more-horizontal), `PaginationItem` `75:64`,
  `PaginationContent` `75:71` (slot gap-1), `Pagination` `75:163` (centred).
- Examples `75:795`, Dark `75:796`: pagination-demo with page 2 active (its default) and with page 1.

### Scroll Area (page `76:2`)

- `ScrollBar` set `76:7`: `orientation` vertical/horizontal. The track is `p-px` with a 1px
  transparent border (a raw 2px padding on the border side, since a hidden stroke takes no space),
  so the thumb is 7px thick (`w-2.5` minus 3px). The thumb is `bg-border rounded-full` and Fills the
  track; the track's end padding sets the thumb length (default 60).
- `ScrollArea` set `76:18`: `scrollbar` vertical (192 × 288, `spacing/48` × `spacing/72`) and
  horizontal (384 × 192). Clips; the slot has `p-4`; the ScrollBar is an exposed absolute instance.
- Raw: thumb lengths are worked out by hand (viewport / content × track).
- Examples `76:359`, Dark `76:360`: scroll-area-demo (border and `radius/md` as overrides, 50 tags
  with `my-2` Separators, thumb 44px) and scroll-area-horizontal-demo (three 300 × 400 muted image
  stand-ins, "Photo by " plus the artist in semibold, thumb 152px, height 458).

### Resizable (page `77:2`)

- `ResizableHandle` set `77:13`: `direction` × `withHandle`. A 1px (`spacing/px`) `border` line; the
  grip is a `spacing/3` × `spacing/4` `rounded-xs border bg-border` box with grip-vertical at 10px,
  rotated 90° when vertical.
- `ResizablePanel` `77:14`: 200 × 200, a slot. `ResizablePanelGroup` set `77:40`: `direction`,
  default 450 × 200.
- Examples `77:205`, Dark `77:206`: resizable-demo (223.5 / 223.5 with a nested vertical group at
  49.25 / 147.75, i.e. 25% / 75% of 197), resizable-handle (111.75 / 335.25 with the grip) and
  resizable-vertical; `rounded-lg border` as overrides. Panel text is `text-base` semibold (textV),
  `p-6`, centred.

### Carousel (page `79:2`)

- `CarouselPrevious` set `79:24` and `CarouselNext` set `79:45`: `orientation` × `disabled`. An
  exposed outline icon-sm Button with `radius/full` and arrow-left/right, rotated −90° when vertical;
  disabled is opacity 0.5.
- `CarouselItem` set `79:52`: `orientation`, `pl-4` / `pt-4`, a slot.
- `CarouselContent` set `79:75`: a clipping frame without auto layout (raw 320 wide) with the slot at
  x −16 (`-ml-4`) or y −16 (`-mt-4`).
- `Carousel` set `79:118`: a vertical frame with a slot and exposed absolute Previous/Next at −48
  (`-left-12`, `-right-12`, or `-top-12`/`-bottom-12`, rotated).
- Examples `79:697`, Dark `79:698`: carousel-demo (5 slides, Card 312 wide, a square CardContent at
  `p-6` with the number in `text-4xl` semibold, Previous disabled; the wrapper is padded 48 so the
  arrows show) and carousel-orientation (vertical, 200 high, items `pt-1`; the first item has `pt-4`
  standing in for the `-mt-1` the instance cannot take; `text-3xl`).

### Calendar (page `80:2`)

- `CalendarDayButton` set `80:42`, 13 variants on `state`: default, hover, focused, today, selected,
  today-selected, range-start, range-middle, range-middle-row-start, range-middle-row-end,
  range-end, outside, disabled. The cell (`td`) is 32 (`spacing/8`, `--cell-size`); a `button` frame
  Fills it with `radius/md`. Range cells carry the `accent` band with the outer corners rounded.
  Text: `text-sm` leading-none (textV), TEXT `day`.
- `CalendarWeekday` `80:43`: raw 12.8px (`text-[0.8rem]`), 150% leading, muted, width `spacing/8`.
- `CalendarCaption` set `80:59`: `captionLayout` label/dropdown. Dropdown: two `border-input
  shadow-xs rounded-md` roots with the caption label `h-8 pl-2 pr-1` and chevron-down at 14px. TEXT
  `label`, `month`, `year`.
- `CalendarNav` `80:60`: 224 wide, exposed ghost icon-sm `button_previous` and `button_next`.
- `CalendarMonth` set `80:382`: `captionLayout`. Caption plus `month_grid` (gap-2): the weekdays row
  and 6 week rows of day instances. BOOLEAN `week 6` (default off). Default: December 2026, today 12.
- `Calendar` `80:383`: `p-3 bg-background`, slot (row, gap-4), exposed CalendarNav stretched across
  the top at (12, 12). 248 × 291.
- Examples `83:1921`, Dark `83:1922`: calendar-demo (dropdown caption, `rounded-md border shadow-sm`,
  12 today and selected); a one-month range (January 2022, `rounded-lg border`); date-picker-with-
  range (an outline Button 300 wide, `justify-start`, `text-sm/normal` "Jan 20, 2022 - Feb 09, 2022"
  with the calendar icon, and under it a PopoverContent with padding 0 and its width unbound to hug
  (490 × 333) holding a transparent two-month Calendar, range Jan 20 – Feb 9, 4px below).
- Not modelled: week numbers, the `rtl` chevrons, the dropdown menus open.

### Chart (page `85:2`)

- `color/chart-1…5` were already in Theme (Light and Dark). The demos' config maps `desktop` to
  chart-1 and `mobile` to chart-2.
- `ChartTooltipIndicator` set `85:6`: `indicator` dot (10 × 10, `spacing/2_5`), line (`spacing/1`
  wide, stretches to the row) and dashed (3 wide: `w-0` plus a 1.5px dashed border, dash 3 / 2). Raw
  2px radius (`rounded-[2px]`). Fill (dot, line) or stroke (dashed) bound to `chart-1`; recolour per
  series.
- `ChartTooltipItem` set `85:40`, 5 variants: `indicator` dot/line/dashed with `nestLabel=false`,
  and line/dashed with `nestLabel=true` (the single-item layout: label above the name, aligned to
  the end; dashed gets `my-0.5`). gap-2, items centred for dot. Name `muted-foreground`, value
  `font-mono font-medium`, both `text-xs` leading-none (textV). Properties `name`, `value`, `label`,
  `show indicator` (`!hideIndicator`).
- `ChartTooltipContent` `85:41`: 128 (`min-w-[8rem]`), `px-2.5 py-1.5 gap-1.5 rounded-lg
  bg-background shadow/xl`, border `border` at paint opacity 0.5. Label `text-xs/medium`, TEXT
  `label`, BOOLEAN `show label` (`!hideLabel`); `children` slot (gap-1.5) of items.
- `ChartLegendItem` `85:56`: gap-1.5, an 8px (`spacing/2`) raw-2px-radius swatch in `chart-1`,
  `text-xs/normal`, TEXT `label`. `ChartLegendContent` set `85:75`: `verticalAlign` bottom (`pt-3`) /
  top (`pb-3`), centred, slot gap-4.
- Not modelled: `ChartContainer` and `ChartStyle` (they only set CSS variables and the Recharts
  container), the config `icon` option, `labelFormatter`/`formatter`.
- Examples `86:362`, Dark `86:363`, all **static drawings**:
  - chart-bar-demo with chart-bar-demo-legend's grid, X axis and legend, and chart-bar-demo-tooltip's
    tooltip hovering March (cursor `muted` band). 560 × 315 (`aspect-video`), Recharts' 5px margin,
    30px axis, 28px legend; ticks 0–320 by 80; 10% category gap, 4px bar gap, radius 4. The demo's
    config uses `#2563eb` / `#60a5fa`; the drawing binds `chart-1` / `chart-2` instead, like the
    other chart demos.
  - chart-area-stacked in a Card 480 wide: a 430 × 242 chart (12px side margins), ticks 0–600 by 150,
    `type="natural"` curves computed with d3's natural cubic spline as vectors, fills at layer opacity
    0.4 and 1px strokes; footer "Trending up by 5.2% this month" with trending-up.
  - chart-tooltip-demo's four tooltips (without the hand-drawn labels and arrows), plus two-item
    line and single-item dashed.

### Notes for the next groups

- **Paint opacity on a bound paint is lost.** `n.fills = [paint(name, 0.5)]` stores opacity 1 (and
  `0` became 1 too). Assign the bound paint, then reassign `{ ...n.fills[0], opacity }`. For a
  transparent border use `visible: false`. A hidden stroke takes no layout space.
- **A bound paint equal to the main component's renders black.** Overriding an instance's fill with
  the same variable the main uses (`chart-1` on a `chart-1` indicator) left the colour at 0,0,0.
  Only override when the variable differs, or call `resetOverrides()` on that nested instance.
- **Vectors are normalised.** After `vectorPaths = [...]` the path is moved so its bounds start at
  0,0. Read the first `M x y` back and set `v.x = wantX - x`, `v.y = wantY - y`.
- **Nodes inside an instance's slot cannot be moved or resized** ("cannot be overridden in an
  instance: relative-transform"). Build a frame completely before `fillSlot()`, or clone it out,
  fix it, remove the old one and append the clone. In the Carousel the slot offset became padding.
- **A child hidden by a BOOLEAN property is missing from the instance's `.children`.** Turn the
  property on, fill the content, then set the real value (Calendar `week 6`).
- **A slot in a fixed-width container needs Fill inside the component,** or resizing an instance
  does not stretch it (Collapsible).
- **`fillSlot()` sets Fill;** set the child back to Hug where it should hug (BreadcrumbList).
- **Resizing a layer inside an instance can be ignored silently** (the ScrollBar thumb). Drive sizes
  with padding or Fill instead.
- `pad(n, x, null)` throws ("No variable spacing/null"); use `pad(n, { l, r })` for one axis.
- `resize()` on a HORIZONTAL component fixes its counter axis; set `counterAxisSizingMode = 'AUTO'`
  after it or rows that should grow (nested tooltip items) stay at the resized height.
- In the Calendar today-selected state the `accent` corners of the today cell show behind the
  primary button, as in code.

## Group 6

Sidebar, Attachment, Bubble, Marker, Message, Message Scroller, Direction.
Figma version: "Group 6: sidebar and chat" (`2432206307210030293`).

Demos fetched from the registry: sidebar-demo, sidebar-07, sidebar-01. The chat demos
(attachment-demo, attachment-states, bubble-demo, marker-demo, message-demo,
message-scroller-demo) return 404 from `r/styles/new-york-v4/`: they are not registry items yet.
Their source was taken from the docs pages (the code embedded in the page payload; the docs
preview them in the "base-rhea" style with `theme-blue`). The components themselves were built from
the new-york-v4 sources, so the colours and the Button are new-york's. `MessageAnimated` (how the
message-scroller demo renders a message) is not published, so its messages were composed from
Message and Bubble: user turns as `align="end"` with a default Bubble, assistant turns with a ghost
Bubble and no avatar.

Conventions decided in this group:

- **Rings that take no space are outside strokes** (`outRing()`): `ring-2 ring-sidebar-ring` (focus),
  `shadow-[0_0_0_1px_var(--sidebar-border)]` (outline menu buttons), `ring-3 ring-card`
  (BubbleReactions).
- **No align-self in Figma.** `self-end` children are handled by the parent: MessageContent align=end
  aligns its slot right, and a lone end Bubble in an example sits in a right-aligned row.
- **Parent-driven styles become a variant on the child** when the child is its own component:
  BubbleContent has the same `variant` as its Bubble, AttachmentMedia and AttachmentDescription have
  a `state` (error, busy) mirroring the Attachment's `data-state`, MessageFooter has `align`.
- **Emoji are Geist text.** Figma renders them with a colour emoji fallback. Setting the range to
  "Noto Color Emoji" draws nothing in renders.
- **The border colour is `color/border`** wherever a component says `border-*` without a colour
  (Tailwind v4 base `border-border`), including the Sidebar's `border-r`; `sidebar-border` only where
  the code names it.
- New icons on the Icons page (lucide-static 1.91.0): square-terminal `89:6`, bot `89:16`, book-open
  `89:22`, settings-2 `89:30`, frame `89:38`, chart-pie `89:44`, map `89:51`, gallery-vertical-end
  `89:58`, git-branch `89:65`, file-code `89:73`, paperclip `89:78`, rotate-cw `89:84`, file-text
  `89:93`, clock `89:99`, refresh-cw `89:107`, file-warning `89:114`.

### Sidebar (page `90:2`)

- `SidebarMenuButton` set `90:160`, 21 variants: `variant` (default, outline) × `size` (default, sm,
  lg) × `isActive` at state default (12), hover, focus and disabled for both variants at size default
  (6), and `collapsed=true` (default inactive, default active, lg: 3). Width 239. TEXT `label` and
  `description`, INSTANCE_SWAP `icon` and `trailing`, BOOLEAN `trailing` and `media`. lg has a media
  instance (default `SidebarLogo (example)`) and a two-line column at `leading-tight` (raw 125%).
  Active: `sidebar-accent` fill and medium weight. Focus: 2px outside `sidebar-ring` stroke. Outline:
  `background` fill and a 1px outside `sidebar-border` stroke. Collapsed: 32 × 32 (`size-8 p-2`), lg
  collapsed keeps the 32 media box.
- `SidebarMenuSubButton` set `90:189`, 7 variants: `size` (md, sm) × `isActive` at state default,
  plus hover, focus and disabled at md. Width 190, `h-7 px-2`.
- `SidebarMenuAction` set `90:27` (default, hover, focus; ellipsis icon), `SidebarGroupAction` set
  `90:17` (default, hover, focus; plus icon), `SidebarMenuBadge` `90:28` (raw `min-w-5` 20, `h-5`
  `text-xs/medium` tabular).
- `SidebarMenuSkeleton` set `90:195`: `showIcon` false/true. The text bar is raw 156, or 139 with the
  icon (shadcn picks a random 50–90%; 70% here).
- `SidebarGroupLabel` `90:6`: `h-8 px-2 text-xs/medium`, text at layer opacity 0.7
  (`text-sidebar-foreground/70`), width 239.
- `SidebarSeparator` `90:196` (`mx-2` around a Separator in `sidebar-border`), `SidebarInput`
  `90:198` (an exposed Input, `h-8 bg-background shadow-none`), `SidebarTrigger` `90:201` (an
  exposed ghost icon Button at `size-7` with panel-left), `SidebarRail` set `90:211` (default,
  hover: raw 16 × 300 with the 2px line at x 8 in `sidebar-border`).
- `SidebarMenuSubItem` `91:39`, `SidebarMenuSub` `91:43` (raw left 15 / right 13 padding for
  `mx-3.5` plus `translate-x-px`, then `border-l border-sidebar-border px-2.5 py-0.5`, slot gap-1),
  `SidebarMenuItem` `91:63` (exposed button; BOOLEAN `sub`, `action`, `badge`, the action and badge
  absolute at `right-1 top-1.5`), `SidebarMenu` `91:90` (slot gap-1), `SidebarGroupContent` `91:129`,
  `SidebarGroup` `91:161` (`p-2`, width 255, BOOLEAN `action` at `top-3.5 right-3`),
  `SidebarHeader` `91:202`, `SidebarContent` `91:290` (clips), `SidebarFooter` `91:252`.
- `Sidebar` set `91:3052`, 13 variants: `side` × `variant` (sidebar, floating, inset) at
  `collapsible=offcanvas, state=expanded` (6), the same 6 at `collapsible=icon, state=collapsed`,
  and `collapsible=none`. Width 255 (16rem), raw height 600. Collapsed: 48 (`--sidebar-width-icon`
  3rem), or raw 66 for floating and inset (3rem + `spacing(4)` + 2px). Floating: `p-2` around a
  `rounded-lg border shadow-sm` box. `variant=sidebar` has the `border-r` (or `border-l`) in
  `color/border`. offcanvas collapsed (the sidebar off screen) is not drawn.
- `SidebarInset` set `91:3076`, 3 variants: default (`bg-background`), inset expanded, inset
  collapsed. Inset is raw 8 padding around a `main` box with `rounded-xl` and `shadow/sm` (`m-2
  ml-0`, or `ml-2` when collapsed). Raw 768 × 600.
- `SidebarProvider` set `91:3213`: `inset` false/true (`bg-sidebar` when true). Raw 1024 × 600, a
  row slot.
- `SidebarLogo (example)` `90:3`: sidebar-07's logo box (`size-8 rounded-lg bg-sidebar-primary` with
  gallery-vertical-end). It is an example part, not a shadcn export.
- Examples `95:3830`, Dark `95:3831`:
  - sidebar-demo: the Application group (Home, Inbox, Calendar, Search, Settings) and a trigger.
  - sidebar-07 expanded: TeamSwitcher (lg button with logo, chevrons-up-down), NavMain with
    Playground open (sub items), Projects with "More" at 0.7, NavUser (Avatar, image off "CN",
    `rounded-lg`), and an inset with the `h-16` header (trigger, vertical separator, Breadcrumb) and
    the `bg-muted/50` boxes.
  - sidebar-07 collapsed to icons, with TooltipContent side=right "Playground" 5px from the button.
  - "parts and states (collapsible=none)" (`96:2456`, Dark `96:2637`): active item with badge 24,
    hover with badge 3, menu action, disabled, focus, outline, sm, group action, separator, a
    skeleton group, and a footer.

### Attachment (page `99:2`)

- `Attachment` set `99:326`, 11 variants: `size` (default, sm, xs) × `orientation` (horizontal,
  vertical) at state done (6), idle, uploading, processing and error horizontal (4), and uploading
  vertical. BOOLEAN `actions`. `rounded-xl` (xs `rounded-lg`) `border bg-card`; with content the
  padding is `px-2.5 py-2` / `px-2 py-1.5` / `px-1.5 py-1` and the gap 2 / 2.5 / 1.5 (on the slot
  too). Horizontal: raw width 280 (`min-w-40 w-fit`; examples fill, as the demos use `w-full`).
  Vertical: `w-30`, raw 120 (no spacing/30 token); the media fills the width and the actions sit
  absolute at `top-3 right-3`. idle: dashed border (raw dash 3/3). error: `border-destructive/30`
  (paint opacity), destructive media and description.
- `AttachmentMedia` set `99:59`, 11 variants: `variant` (icon, image) × `size` (default `w-10`, sm
  `w-8`, xs `w-7 rounded-md` with a 14px svg) horizontal, vertical (98, svg 24), plus `state=error`
  (`bg-destructive/10` tint, destructive icon) and `state=busy` image (opacity 0.6, both
  orientations). INSTANCE_SWAP `icon`. Images are placeholders (muted-foreground at 25% with an image
  icon), as the demo's Unsplash photos cannot be loaded.
- `AttachmentContent` `99:13` (slot; `px-1` set on the instance when vertical), `AttachmentTitle`
  set `99:7` (`size` default text-sm, sm text-xs; truncate, medium, raw 125%), `AttachmentDescription`
  set `99:12` (`state` default, error at 80% opacity; `mt-0.5` as top padding), `AttachmentActions`
  `99:66` (slot), `AttachmentAction` `99:60` (an exposed ghost icon-xs Button with x),
  `AttachmentTrigger` `99:72` (an empty 160 × 58 box: it is an invisible `absolute inset-0` button),
  `AttachmentGroup` `99:73` (slot `gap-3`, `py-1`, clips).
- Examples `99:670`, Dark `99:671`: attachment-demo (three vertical images in a group, uploading
  with a Spinner, done), attachment-states (idle, uploading, processing, error with retry and remove,
  done with check), and the sizes and orientations.
- Not modelled: the title shimmer while busy, the hover background with a trigger, focus-within
  ring, scroll fade in the group.

### Bubble (page `101:2`)

- `BubbleContent` set `101:19`, 7 variants: `variant` (default, secondary, muted, tinted, outline,
  ghost, destructive). `rounded-xl border border-transparent px-3 py-2 text-sm`, `leading-relaxed`
  (raw 162.5%), TEXT `text`. The text hugs; `wrapAt()` makes it wrap at a width.
  - tinted is `oklch(from var(--primary) 0.93 calc(c*0.4) h)` (dark 0.3), which has no token: a
    `primary` tint at 10% over the surface. With the neutral primary this gives #e8e8e8 in light
    (exact) and about #202020 in dark (code: #2e2e2e).
  - destructive is `bg-destructive/10` in both modes (dark is /20 in code).
  - ghost has no fill, padding or radius.
- `Bubble` set `101:135`, 14 variants: `variant` × `align` (start, end). A vertical `gap-1` with a
  slot holding the BubbleContent of the same variant; align=end aligns the slot right. BOOLEAN
  `reactions` shows an exposed BubbleReactions pinned bottom right (`bottom-0 translate-y-3/4
  right-3`: y = height − a quarter of the pill).
- `BubbleReactions` set `101:32`, 4 variants: `side` × `align` (where it sits; the Bubble places it).
  `rounded-full bg-muted px-1.5 py-0.5`, slot gap-1, `ring-3 ring-card` as a 3px outside stroke.
- `BubbleGroup` `101:136`: slot `gap-2`.
- Examples `101:330`, Dark `101:331`: bubble-demo (with the 👍 and 👍🔥👀+2 reactions) and each
  variant start and end.

### Marker (page `102:2`)

- `Marker` set `102:25`, 3 variants: `variant` (default, separator, border). Raw width 384,
  `min-h-4 gap-2 text-sm text-muted-foreground`. separator: `h-px bg-border` lines on both sides,
  gap 12 (gap-2 plus `mr-1`/`ml-1`), no icon. border: `border-b pb-2`. BOOLEAN `icon`.
- `MarkerIcon` `102:3`: `size-4`, INSTANCE_SWAP `icon` (git-branch). Recolour a swapped icon or
  Spinner to `muted-foreground`.
- `MarkerContent` `102:6`: TEXT `text` in `muted-foreground`.
- Examples `102:73`, Dark `102:74`: marker-demo (git-branch, Spinner "Thinking...", separator
  "Conversation compacted", search "Explored 4 files") and the three variants. The shimmer on
  "Thinking..." is not modelled.

### Message (page `104:2`)

- `Message` set `104:102`, 4 variants: `align` (start, end) × `footer` (false, true). Raw width 384,
  `gap-2`, items aligned to the bottom (the avatar is `self-end`); end puts the avatar last
  (`flex-row-reverse`). footer=true wraps the avatar in a frame with a raw 32 bottom padding
  (`-translate-y-8`) and adds a MessageFooter to the content. BOOLEAN `avatar`; the avatar and
  content are exposed.
- `MessageContent` set `104:33`, 2 variants: `align`. Slot `gap-2.5`; end aligns the slot right
  (children `self-end`).
- `MessageAvatar` `104:10`: `min-w-8 rounded-full bg-muted`, clips, an exposed Avatar with image off
  and fallback "R" (the demo's `/avatars/*.png` are not available).
- `MessageHeader` `104:3` and `MessageFooter` set `104:9` (`align` start, end: justify-end):
  `px-3 text-xs/medium muted-foreground`, raw width 300 (fill in a MessageContent).
- `MessageGroup` `104:103`: slot `gap-2`.
- Examples `104:434`, Dark `104:435`: message-demo (ME and R avatars, "Delivered" footer, a
  BubbleGroup with a 👍 reaction, Marker "**Oliver** is typing..." with the name in medium), and a
  header, a MessageGroup, and a ghost Bubble without an avatar.

### Message Scroller (page `107:2`)

- `MessageScroller` `107:46`: raw 384 × 400, clips; an exposed `viewport` (Fill) and an exposed
  MessageScrollerButton at `bottom-4`, centred (BOOLEAN `button`).
- `MessageScrollerViewport` `107:36` (slot, clips), `MessageScrollerContent` `107:28` (slot `gap-8`,
  24 padding from the demo's `p-(--card-spacing)`), `MessageScrollerItem` `107:25` (slot).
- `MessageScrollerButton` set `107:24`, 4 variants: `direction` (end, start) × `active`. An exposed
  secondary icon-sm Button with `bg-background`; start uses an arrow-up swap (an icon inside an
  instance cannot be rotated); active=false is opacity 0. new-york's Button has no `border` class, so
  `border-border` draws nothing and the button is white on a white card (as in code).
- Examples `107:531`, Dark `107:532`: the message-scroller-demo card (h-140 = 560, `max-w-sm`,
  `gap-0`). Header "New Chat" / "How can I help you today?" with `gap-1`, `border-b` and `pb-6`, an
  outline icon Button with rotate-cw. The scroller holds the composed conversation: a user turn with
  an Attachment (message-list.tsx) and a Bubble, an assistant turn with a Marker "Explored 4 files"
  and a ghost Bubble, a separator Marker "Conversation compacted", a second user turn, and an
  assistant Marker with a Spinner "Thinking...". The Attachment and Markers were added to show the
  chat components together (the demo only streams text). Footer: a block InputGroup whose textarea
  is the demo's `h-14 px-3 py-2.5` div with the next message clamped to two lines, and a block-end
  addon (`pt-1`) with an outline plus and a default arrow-up InputGroupButton (`ml-auto` as
  space-between). Below: "Demo is read only. Press send to send messages." Not modelled: the
  dropdown menu on the plus button, the tooltip on reset, the Empty state, scroll fade.

### Direction (page `107:703`)

- No components. A note frame `107:704`: DirectionProvider wraps Radix's DirectionProvider
  (`Direction` from radix-ui) to set `ltr`/`rtl` for every primitive below it, takes `dir` or
  `direction`, renders only its children; `useDirection` reads it. RTL screens are drawn by mirroring
  the layout.

### Notes for later

- **`isExposedInstance` needs the instance inside a component first.** Set it after `appendChild`,
  or it throws "Instance must be contained within a component".
- **An instance's children cannot be rotated** ("cannot be overridden in an instance:
  relative-transform"): swap to a mirrored icon instead (arrow-up for a rotated arrow-down).
- **`hugSlot()` collapses fixed-width instances** (a vertical Attachment went to about 20px). Set
  them back with `layoutSizingHorizontal = 'FIXED'` and `resize()`.
- **`col()` frames that are resized become fixed height.** Set `primaryAxisSizingMode = 'AUTO'`
  after `resize()`, or example columns collapse to 10px.
- **Slots and example frames clip by default.** Absolute children that hang outside (bubble
  reactions, a popover) need `clipsContent = false` on the slot and on every frame around them.
- **Swapping an icon then recolouring with the main component's variable renders black**; recolour
  only when the colour differs.
- **Nodes inside an instance's slot go stale after `fillSlot()` moves them**; find them again with
  `findAllInst()`.
- `tint()` needs an auto-layout parent: use `col()`, not `createFrame()`.
- There is no `spacing/30` token (`w-30`); 120 is raw.
- `bg-muted` and `bg-accent` parts (MessageAvatar, muted bubbles, the skeleton) are nearly invisible
  on the grey canvas; check them in the Examples frames.

## Cover and Foundations

Figma version: "Cover and Foundations" (`2432214691496210473`).

### Cover (page `0:1`)

- `Cover` frame `109:2`, 1920×1080, horizontal auto-layout, `background` fill, padding and gap
  `spacing/24`. Left column `109:3`: Badge (secondary) "Figma design library", title
  (`109:13`), subtitle (`typography/lead`, `muted-foreground`), a Separator, the sources and
  versions (registry, theme neutral, Tailwind 4.3.5, lucide, Geist) and a one-line note.
- Showcase: `Showcase (Light)` `109:39` and `Showcase (Dark)` `109:223` (a clone with
  `DARK()`). Each holds a Card instance (`109:41` in Light) with a login form built from real
  instances: CardHeader (action off), Label + Input (`state=filled`), Switch (checked) + Label,
  and CardFooter with Button default "Login" and outline "Login with Google"; then a Button row
  (default, secondary, outline, ghost, outline icon) and a Badge row (default, secondary,
  destructive, outline).
- Raw: the title uses `textV` at `text/6xl`, `font-weight/extrabold`, `line-height/6xl`, with
  tracking −2.5% raw (`tracking-tight`); no text style is that large.
- Not done: the file thumbnail. `figma.setFileThumbnailNodeAsync` is "not a supported API" in
  `use_figma`; set it by hand (right-click the Cover frame, "Set as thumbnail").

### Foundations (page `5:2`)

Seven 1440-wide auto-layout section frames, stacked with 80px gaps, each with a
`typography/h2` title and a `typography/muted` description, padding `spacing/16`.

- `How the tokens work` `110:136`: three cards (Tailwind primitives → Theme semantic tier →
  Components) with `icon/arrow-right` between them.
- `Theme colours` `110:157`: all 31 Theme `color/*` variables in shadcn's groups (Base, Card and
  popover, Primary/secondary/muted/accent, Destructive, Border/input/ring, Chart, Sidebar). Each
  row: a Light swatch, a Dark swatch (a frame with the Theme mode set to Dark), the token, the
  theme.css name (`--primary`), the `@theme inline` name (`--color-primary`, from the WEB code
  syntax), and the Tailwind primitive it aliases in Light and Dark (read from the variables).
  Dark `border`, `input` and `sidebar-border` are shown as "white / 10% (raw)" and "15%".
- `Tailwind palette` `110:500`: 26 palettes × 11 shades as 96×32 swatches bound to the hidden
  Tailwind `color/<palette>/<shade>` variables, plus `white` and `black`; labelled as the
  mirrored primitives, not for direct use.
- `Typography` `111:169`: all 22 text styles with a sample (shadcn's Typography demo text for
  `typography/*`) and the spec read from the style (family, size, weight, line height,
  tracking) plus the variables it binds.
- `Spacing` `111:307`: the 35 spacing steps in two columns; each bar's width is bound to its
  variable (`spacing/0` stays unbound at 0.01px, since a zero width can't be set).
- `Radius` `111:489`: Theme `radius/xs, sm, md, lg, xl, 2xl, 3xl, 4xl, full, base` as 96px boxes
  with the CSS variable, px value and the `calc(var(--radius) ± n)` derivation; the
  description notes `--radius` = 0.625rem (10px).
- `Shadows and rings` `111:544`: the 9 effect styles on `card` tiles (`radius/lg`) with
  Tailwind's values; `ring/focus` and `ring/invalid` tiles also carry the `ring` /
  `destructive` border the components pair them with. Shown in both modes: a `Light` panel
  `124:138` (holding the original `Cards` `111:548`) and a `Dark` panel `124:140` (Theme mode
  Dark, tiles in `124:142`), so the rings show their Dark colours (focus grey, invalid red); the
  shadows keep Tailwind's raw black in both, as shadcn's do. Figma version "Foundations: rings in
  Dark" (`2433316505252327988`).

Raw values and notes:

- Fixed widths for table columns and labels (48, 96, 120, 160 to 340px) and the swatch sizes
  (38×38, 96×32, 96×96, 224×120) are layout-only and raw.
- The Dark swatch is wrapped twice (`Dark` > `surface`, both in Dark mode): a first fix for
  what looked like a Light surface. The plugin's own render was correct all along;
  `get_screenshot` draws the Dark `border` (white at 10%) much lighter than it is. Check Dark
  swatches with `node.screenshot()`.
- The Shadows grid has `clipsContent = false` and `spacing/12` bottom padding so the larger
  shadows aren't cut off.
- Not modelled in the text styles (noted on the page): blockquote's italic and `border-l-2 pl-6`,
  inline-code's `bg-muted` padding and radius, h2's `border-b pb-2`.

## QA pass

Figma version "QA pass". The helpers are under `// ---- QA extras ----` in `tools/helpers-ext.js`
(`ringFill`, `ringOn`, `clearStroke`, `backRect`, `tintOf`, `strokeTint`).

### What we learned

- **When a paint is bound to a variable, its opacity is dropped in every instance.** This applies to
  fills and strokes. The main component shows `bg-primary/90`, but every instance renders and reads
  opacity 1. Raw (unbound) paints keep their opacity. So a translucent token colour is modelled as a
  layer: a stretched, absolute back rectangle with the bound colour and a layer opacity (`tintOf`,
  `strokeTint`).
- **An instance override with a bound paint loses the variable's own alpha.** In Dark, `input` and
  `border` are white at 15% and 10%. Overridden, they render as opaque white or at the wrong opacity.
  `resetOverrides()` does not bring them back. That is why `dark:bg-input/30` and `dark:border-input`
  were not modelled here (fixed later with mode-switching variables on the main components; see
  "Namespace and Dark helpers"). Re-cloning the frame was the only fix that worked.
- **A ring (spread 3) renders only when the node has a visible fill and clips its content.** A
  bound `background` fill at 2% turns opaque in instances, and opacity 0 renders no ring. A raw white
  fill at 0.1% works (`ringFill`, `ringOn`).
- **A raw `{black, opacity 0}` stroke keeps its 1px in the box** (`border-transparent`,
  `clearStroke`). Before, several variants had a visible bound border at 1.
- **Binding the effect styles to `color/ring` and `color/destructive` sets alpha to 1** (full-opacity
  rings). `ring/focus` and `ring/invalid` stay raw: rgb 0.63 at 0.5, and red-600 at 0.2, spread 3.

### Fixes by page

- **Button:** hover tints were moved to layers: default primary/90, destructive/90, secondary/80.
  All six focus variants (`6:225`, `6:243` invalid, `6:261`, `6:279`, `6:297`, `6:315`) now clip and
  have a ring fill, and the ring shows.
- **Badge:** transparent borders on the ten variants that showed a 1px border. Hover tints at /90 on
  primary, secondary and destructive. The rings show on the three focus and three invalid variants.
- **Item:** transparent borders. The muted/50 fill and the accent/50 hover are now layers. The rings
  show on the three focus variants.
- **Alert:** in the destructive variant, AlertDescription has layer opacity 0.9
  (`text-destructive/90`).
- **Switch:** transparent borders on the six non-focus variants. In Examples (Dark), the unchecked
  switch was invisible (its input/80 override was lost). It is now raw white at 12%, which is
  input/80 in Dark.
- **Card:** Examples (Dark) was re-cloned from Light after a test override broke it. The new id is
  `114:13296`, at the same place.
- **Form control ring variants** (`25:12, 25:14, 25:30, 25:32, 26:4, 26:5, 27:4, 27:5, 27:10,
  27:13, 30:55, 30:59, 30:71, 30:75, 33:122, 33:134, 35:6` to `35:36`, `36:11, 36:15, 38:19,
  38:23`): the bound `background` fills at 2% turned opaque in instances. They were replaced with
  the raw ring fill. Accordion `67:13` and Calendar `80:10` had an opaque background that the source
  does not have; they got the ring fill too.
- **Tabs:** the inactive focus triggers (`69:15`, `69:46`) now have a ring fill and clip content.
- **Chart:** the ChartTooltipContent border is now a border/50 layer. The two tooltip rows were set
  to not clip content, because they were clipping the shadows and borders.
- **Attachment:** the error variant's border is now a destructive/30 layer.
- **Sidebar:** the inset paddings of 8 are bound to `spacing/2`.
- **Message:** the avatar bottom padding of 32 is bound to `spacing/8`.
- **Message Scroller:** the header icon button was squeezed to 18×36 in the CardAction slot. It is
  now fixed at 36×36 in Light and Dark. No other squeezed icon buttons were found in the file.
- **Bubble:** removed the stray empty 1×1 frame "spacer" (`101:193`). This was the only removal.

Visual pass: every page's Examples and Examples (Dark) frames were screenshotted, plus Cover,
Foundations and Icons. Ring variant instances were checked together on one composite.

### Still raw, and why

- Values already accepted as raw earlier in the log: Navigation Menu pad 2, Tooltip and Chart
  radius 2 (`rounded-[2px]`), Sonner's CSS values (gap 2, radius 4, pads 13 and 4), Tabs pad 3,
  Scroll Area thumb padding, Sidebar pads 13 and 15.
- No token exists for: Avatar group gap −8, Field gap −6 (negative), Checkbox radius 4.
- Added in this pass, on purpose: transparent strokes (`#000` at 0), ring fills (white at 0.1%),
  Switch Dark unchecked (white at 12%), the effect style colours. Bubble's `#000` at 0 strokes are
  transparent too.

### Not fixed

- Fixed in "Namespace and Dark helpers": `dark:bg-input/30` and `dark:border-input` on the outline
  Button, Input and the active Tabs trigger. An override cannot express them, because the variable's
  alpha is lost, so they are now `figma-only/` variables bound on the main components.
- Input OTP active slot: the left side of the ring is partly covered by the neighbouring slot. This
  is minor.
- Form: the error example's value "s" shows in the muted colour. This is minor.
- The Button page had only the component set, with no Examples frames. Filled later; see "Button examples" below.

## Button examples

Figma version: "Button examples" (`2433300257926364351`). Fills the gap noted under "QA pass".

- Button page (`6:2`): `Examples` `119:159` and `Examples (Dark)` `119:293` at y = 404, below the
  `Button` set `6:327` (unchanged). Vertical frame, `background` fill, padding `spacing/10`, gap
  `spacing/8`; every example is a Button instance.
- Demos rebuilt from the registry JSON (all fetched, none blocked): button-demo (outline "Button" +
  outline icon `arrow-up`, gap-2); button-default, button-secondary, button-destructive,
  button-outline, button-ghost, button-link (one frame each, in a row at gap-4); button-with-icon
  (outline sm, `icon left` = `git-branch`, "New Branch"); button-loading (outline sm, `icon left swap`
  = the `Spinner` component `14:105`, "Submit"); button-icon (outline icon,
  `circle-fading-arrow-up`); button-rounded (outline icon `arrow-up`, radius bound to `radius/full`
  on the instance); button-size (sm/icon-sm, default/icon, lg/icon-lg with `arrow-up-right`, groups
  gap-2 `items-start`, gap-8 between groups). button-as-child is not shown (same look as default).
- Icon added: `icon/circle-fading-arrow-up` (`117:168`) with `tools/icon-import.md`.
- Raw / deviations: button-loading's `disabled` is layer opacity 0.5 on the size=sm instance (the
  set has state=disabled only at size=default). button-with-icon uses Tabler's `IconGitBranch` in the
  source; lucide `git-branch` is used. Not modelled: `animate-spin` on the Spinner. (`dark:bg-destructive/60` is
  fixed in "Dark gaps and notes"; the outline's `dark:bg-input/30 dark:border-input` in "Namespace and Dark helpers".)

## Type wrapper and ring variables

Figma versions: "Before type wrapper and rings" (`2433306451250480624`), then "Type wrapper and
ring variables" (`2433308366820501334`). Decided by Morgan: designers edit the kit's own type
variables, not Tailwind's, and the focus rings follow the mode.

Variables (`Theme` is now 80):

- 35 Theme type variables: `text/xs` … `text/9xl` (13), `line-height/xs` … `line-height/9xl`
  (13), `font-weight/thin` … `font-weight/black` (9). Each aliases the Tailwind variable of the
  same name in Light and Dark, has the same WEB code syntax (`var(--text-sm)`,
  `var(--text-sm--line-height)`, `var(--font-weight-medium)`), and is scoped to font size, line
  height or font weight. The 35 Tailwind type variables are now hidden (scopes `[]`).
- `ring/focus` (`VariableID:120:175`): Light neutral-400 at 50%, Dark neutral-500 at 50%. WEB
  `color-mix(in oklab, var(--ring) 50%, transparent)`.
- `ring/invalid` (`VariableID:120:176`): Light red-600 at 20%, Dark red-400 at 40%
  (`dark:ring-destructive/40`, noted in the description). WEB
  `color-mix(in oklab, var(--destructive) 20%, transparent)`.
- Both ring variables are raw (the alpha can't alias), use the Tailwind variables' exact sRGB, and
  are scoped to effect colour only.

Rebinding:

- Text styles: all 22, 61 bindings (size, line height, weight; the `leading-none` styles have a
  raw line height). `font/*` was already Theme.
- Text nodes bound directly (from `textV`), by page, nodes / bindings:
  - Authored nodes on the page: Cover 1/3, Alert 1/3, Empty 2/5, Item 2/4, Field 4/10,
    Dropdown Menu 1/3, Command 1/3, Navigation Menu 4/8, Sheet 1/3, Sonner 12/12,
    Collapsible 2/6, Resizable 1/3, Calendar 14/27, Chart 12/24, Sidebar 8/16, Attachment 4/8,
    Bubble 11/26, Marker 1/3, Message 3/9, Message Scroller 3/9, Direction 5/15. Total 93/201.
  - Text in a slot of an instance inside a main component (not found by `page.findAll`; found
    through the instance sublayer `I…;<id>` and rebound at `<id>`): Kbd 2/6, Alert 2/4,
    Navigation Menu 22/46, Drawer 4/6, Popover 2/4, Collapsible 8/24, Scroll Area 6/12,
    Resizable 14/42, Carousel 20/60, Chart 4/8, Bubble 8/24, Message Scroller 2/6. Total 94/242.
  - Instance overrides with their own binding, rebound on the instance: Badge 6 (the count
    badges' text), Field 3 (two "Same as shipping address" labels and one other), Message 2.
    Each kept its width and height; the Badge examples were checked in Light and Dark.
  - All other pages had no direct type bindings.
- Final scan of all 64 pages: 0 text nodes bound to a Tailwind `text/*`, `line-height/*` or
  `font-weight/*`; 0 text styles bound to them.
- Effect styles: `ring/focus` and `ring/invalid` now bind their shadow colour to the Theme ring
  variables (`setBoundVariableForEffect`). This replaces "the focus rings are Light-mode colours"
  under Foundations and the raw ring colours under "QA pass": binding an effect colour takes the
  variable's alpha, so a variable with the alpha built in works.
- Ring test: Button focus and destructive focus instances in a temporary Light and Dark frame,
  sampled from `node.screenshot()`: Light focus (207,207,207) and invalid (250,204,206); Dark focus
  (63,63,63) and invalid (108,46,47), which are neutral-500 at 50% and red-400 at 40% over
  `background`. Input, Checkbox and Badge focus/invalid matched in Dark. The temporary frames were
  deleted.
- Foundations text updated: the Typography description (`111:172`), the Theme tier card
  (`110:150`), the Components card (`110:156`) and the Shadows and rings description (`111:547`).
  The Shadows and rings tiles were still shown in Light only; see "Cover and Foundations" for the Dark panel added later.

Not done:

- Tracking. Binding `letterSpacing` to a number variable switches the unit to pixels (tested:
  `{PERCENT, -2.5}` became `{PIXELS, -2.5}`), so Tailwind's em `--tracking-*` can't be expressed.
  Tracking stays raw percent (`tracking-tight` −2.5%, `tracking-tighter` −5%, `tracking-widest`
  10%), as listed in earlier sections.

## Page regrouping

The 61 component pages were combined onto 8 group pages, with each component in a Figma
Section named after it. The file now has 11 pages. Every top-level node of a component page
was moved into its Section with `appendChild`, keeping its position relative to the others,
and the emptied page was deleted. The page ids in the sections above are the old pages',
which no longer exist; this table supersedes them. Figma versions: "Before page regrouping"
and "Pages grouped".

Node ids did not change: every component set, component and frame (`Examples`,
`Examples (Dark)` and the rest) keeps the id listed in the sections above. Checked per
component: the top-level node ids before and after the move, and the ids of every
`COMPONENT` and `COMPONENT_SET`. Instances still resolve: every instance in each Section (the first 400 in Sidebar, Calendar
and Attachment, which have more) has its `mainComponent`, and so do 536 sampled instances in
the Examples frames.
The Kbd test (moved first) kept its 2 instances on the Command page pointing at `Kbd` `14:3`.

Sections are stacked at x = 0 with 200px gaps, in the order below, each sized to its
content with 100px padding (140px at the top, for the title).

| Page | Page id | Section (component: Section id) | Sets + components |
| --- | --- | --- | --- |
| Cover | `0:1` | | |
| Foundations | `5:2` | | |
| Icons | `5:3` | | |
| Buttons & Actions | `125:186` | Button `125:314`, Button Group `125:423`, Toggle `125:456`, Toggle Group `125:605`, Kbd `125:187` | 4 + 117 |
| Forms | `125:606` | Input `125:609`, Input Group `125:792`, Input OTP `125:926`, Textarea `125:929`, Checkbox `125:948`, Radio Group `125:988`, Switch `125:997`, Slider `125:1004`, Select `125:1169`, Native Select `125:1181`, Combobox `125:1360`, Calendar `125:2872`, Label `125:2875`, Field `125:3240`, Form `125:3306` | 24 + 154 |
| Menus and navigation | `125:3307` | Dropdown Menu `125:3708`, Context Menu `125:3857`, Menubar `125:4228`, Command `125:4528`, Navigation Menu `125:5218`, Breadcrumb `125:5442`, Pagination `125:5730`, Tabs `125:6053`, Sidebar `125:8007` | 30 + 208 |
| Overlays | `125:8008` | Dialog `125:8138`, Alert Dialog `125:8324`, Sheet `125:8723`, Drawer `125:9024`, Popover `125:9121`, Hover Card `125:9157`, Tooltip `125:9214`, Sonner `125:9374` | 8 + 44 |
| Data display | `125:9375` | Card `125:9466`, Item `125:9673`, Table `125:10145`, Avatar `125:10209`, Badge `125:10261`, Chart `125:10548`, Carousel `125:10813`, Aspect Ratio `125:10814`, Empty `125:10890` | 20 + 119 |
| Feedback | `125:10891` | Alert `125:10952`, Progress `125:10957`, Skeleton `125:10958`, Spinner `125:10987` | 2 + 19 |
| Layout | `125:10988` | Accordion `125:11124`, Collapsible `125:11171`, Separator `125:11172`, Scroll Area `125:11515`, Resizable `125:11614`, Direction `125:11615` | 7 + 27 |
| Chat | `125:11616` | Attachment `125:12295`, Bubble `125:12504`, Marker `125:12577`, Message `125:12902`, Message Scroller `125:13154` | 12 + 81 |

The sets + components counts match the totals on the old pages. One Section per group page
was screenshotted (Kbd, Checkbox, Breadcrumb, Tooltip, Badge, Alert, Accordion, Marker):
nothing overlaps, and no Section overlaps another or clips its content.

Notes:

- Counting instances with `findAllWithCriteria` gives more after the move than before for
  most components, with none broken. A page's search doesn't reach into the content of
  slots in instances; a Section's does.
- `getInstancesAsync()` also returns instances inside slot frames of instances, whose
  `parent` chain ends at the slot frame (`parent` is null). These are not orphans.
- `tools/helpers.js` now has `sectionNamed(group, name)`, which opens the group page and
  finds or adds the component's Section; `tools/button.js` uses it.

## Namespace and Dark helpers

Figma versions: "Before namespace and Dark helpers" (`2433321629149916810`), then "Namespace and
Dark helpers" (`2433322195537485324`). Decided by Morgan: the design system's own variables are
namespaced, and the `dark:` looks are modelled with Figma-only variables.

Variables (`Theme` is now 86):

- **Namespace.** The WEB code syntax of the 78 Theme token variables changed from `var(--<name>)`
  to `var(--shadcnui-<name>)` (0 left with the old form; the Tailwind collection is unchanged).
  For example `var(--color-primary)` → `var(--shadcnui-color-primary)`, `var(--radius)` →
  `var(--shadcnui-radius)`, `var(--font-sans)` → `var(--shadcnui-font-sans)`,
  `var(--text-sm--line-height)` → `var(--shadcnui-text-sm--line-height)`. `radius/full` was
  `calc(infinity * 1px)` and is now `var(--shadcnui-radius-full)`; `radius/xs` is
  `var(--shadcnui-radius-xs)`. `theme.css` will map these onto shadcn's and Tailwind's names.
- **Rings renamed.** `ring/focus` → `figma-only/ring-focus` (`VariableID:120:175`), `ring/invalid`
  → `figma-only/ring-invalid` (`VariableID:120:176`). Values, scopes, descriptions and the
  `color-mix(…)` code syntax are unchanged. The `ring/focus` and `ring/invalid` effect styles
  still bind them (checked after the rename).
- **Six Dark helpers**, hidden from publishing, as are the rings: `figma-only/field-bg`
  (`126:136`), `field-bg-hover` (`126:137`), `outline-bg` (`126:138`), `outline-bg-hover`
  (`126:139`), `outline-border` (`126:140`), `tab-border` (`126:141`). Values, scopes and the
  classes they stand for are in `token-contract.md`, "Figma-only helpers". The bg ones are
  scoped to fills, the borders to stroke colour. WEB code syntax is the `dark:` class.

Button test (Button set `6:327`, the 11 outline variants): fill bound to `figma-only/outline-bg`
(hover `6:255`: `outline-bg-hover`), stroke to `figma-only/outline-border` (focus `6:261` keeps its
`ring` border). No back-rectangle tint was on these variants, so none was removed. Instances of
the default, hover and icon variants in a temporary Light and a Dark frame, sampled from
`node.screenshot()` at scale 1:

| | Light | Dark | Expected Dark |
| --- | --- | --- | --- |
| background | 255 | 10 | neutral-950 |
| outline fill | 255 | 21 | 10 + 245 × 4.5% = 21 |
| outline hover fill | 245 | 27 | 10 + 245 × 7.5% = 28 |
| border | 229 | 56 | 21 + 234 × 15% = 56 |

So the variable's own alpha survives in instances when nothing overrides the paint. Light is
unchanged. None of the 247 outline Button instances overrides fill or stroke. The Button Dark
examples (`119:293`) read fill 21 and border 56.

Applied to the main components:

- **Input** `25:18`, **Textarea** `25:36`, **SelectTrigger** `38:31`, **NativeSelect** `36:23`,
  **InputGroup** `33:146` and **InputOTPSlot** `35:39` (38 variants): fill `figma-only/field-bg`
  (`bg-transparent dark:bg-input/30`). The borders are `border-input` already, which is right in
  Dark. The focus, invalid and active variants keep their raw 0.1% ring fill under the new fill,
  so the rings still render.
- **InputGroupInput** `33:96` and **InputGroupTextarea** `33:99`: the nested Input (`33:97`) and
  Textarea (`33:100`) instances have their fill cleared (`dark:bg-transparent` in the source).
  Without it the input part of an InputGroup was doubled in Dark (30 against 21).
- **TabsTrigger** active, variant=default (`69:3` horizontal, `69:23` vertical): fill
  `figma-only/outline-bg`, stroke `figma-only/tab-border` (it was a hidden `border` stroke).
  `strokesIncludedInLayout` is now off on these two, so they keep the size of the inactive
  triggers (71 × 29), whose stroke stays hidden. The line variant is unchanged (transparent
  border, no fill).
- **Shadow styles**: `shadow/2xs` … `shadow/2xl` now have `showShadowBehindNode` off. With it on,
  the active trigger's `shadow-sm` showed through its translucent Dark fill (42 instead of 48 over
  `muted`); CSS never draws a box-shadow under its own box. After the change: 47. Opaque fills
  look the same as before.
- Spot-checks in Dark (screenshots): Input, Input Group, Input OTP, Textarea, Select and Native
  Select Examples (Dark), Tabs Examples (Dark) `70:661`, Button Examples (Dark) `119:293`. Light:
  Input Group Examples `34:204` and the temporary Light frames. Temporary frames deleted.
- Overrides: no instance overrode the fill or stroke of these components, except SidebarInput's
  Input (`90:199`), which is `bg-background` on purpose. In shadcn it keeps `dark:bg-input/30`
  too, so in Dark it shows `background` instead of input/30. Fixed in "Dark gaps and notes".
- Descriptions updated on the eight sets, and on Foundations the Theme tier card (`110:150`) and
  the Shadows and rings description (`111:547`).

Not done:

- Fixed in "Dark gaps and notes": SelectTrigger and NativeSelect now have a hover variant bound to
  `figma-only/field-bg-hover`; `dark:bg-destructive/60` (destructive Button),
  `dark:text-muted-foreground` on Tabs triggers and SidebarInput's Dark fill are now modelled.
- The Foundations colour swatches still label `--color-<name>`, the names components read, not
  the namespaced `--shadcnui-` ones.

## Dark gaps and notes

Figma versions: "Before Dark gaps and notes" (`2433331842046147477`), then "Dark gaps and notes"
(`2433325653530721830`). Approved by Morgan: the last four Dark gaps from "Namespace and Dark
helpers", and notes on the Sonner and Chart Sections.

New `figma-only/` Theme variables (`Theme` is now 90), hidden from publishing, described and with
the `dark:`-class WEB code syntax like the others (values in `token-contract.md`):

| Variable | Id | Light | Dark | Scopes |
| --- | --- | --- | --- | --- |
| `figma-only/destructive-bg` | `VariableID:127:5294` | alias `color/destructive` | red-400 at 60% | fills |
| `figma-only/destructive-bg-hover` | `VariableID:127:5295` | red-600 at 90% | red-400 at 60% | fills |
| `figma-only/tab-text` | `VariableID:127:5296` | neutral-950 at 60% | alias `color/muted-foreground` | text, stroke |
| `figma-only/sidebar-input-bg` | `VariableID:127:5297` | alias `color/background` | white at 4.5% | fills |

Pixel checks: `get_screenshot` at scale 1 of instances (temporary Light and Dark frames on
`background`, deleted afterwards, and the `Examples (Dark)` frames), read with Pillow.

- **Destructive Button** (set `6:327`). Fill `destructive-bg` on the 8 state=default variants
  (`6:39` … `6:72`), disabled `6:249` and focus `6:243`. Hover `6:237`: its back rectangle
  `bg (destructive/90)` (`114:160`, layer opacity 0.9) was removed and the fill is now
  `destructive-bg-hover`. Why hover is 60% in Dark: in shadcn's class list `hover:bg-destructive/90`
  and `dark:bg-destructive/60` both have specificity (0,2,0) (`.x:hover` and `.x:is(.dark *)`), and
  Tailwind 4.3.5 registers the `dark` variant after `hover` (`@custom-variant dark` keeps the
  original order), so the `dark:` rule comes later in the CSS and wins while hovering. Light hover
  stays destructive/90 over the page, as the back rectangle drew it. Focus `6:243` had a 1px
  `destructive` stroke; the destructive variant has no `border` class, so it is now a transparent
  raw stroke (kept for the same 78px width as the other focus variants), otherwise the Dark edge
  showed opaque red-400 around the 60% fill. Its ring stays `ring/invalid`, which is
  `ring-destructive/20 dark:ring-destructive/40`, as shadcn's destructive focus.

  | | Light | expected | Dark | expected |
  | --- | --- | --- | --- | --- |
  | default | (231,0,11) | red-600 | (157,64,66) | red-400 × 0.6 over 10 = (157,64,66) |
  | hover | (233,25,35) | red-600 × 0.9 over white = (233,25,35) | (157,64,66) | as default |
  | focus fill / edge | (231,0,11) | | (157,64,66) | no visible edge |
  | focus ring | (250,204,206) | red-600 20% over white | (108,46,47) | red-400 40% over 10 |
  | disabled | (243,127,133) | 50% layer | (84,37,38) | 50% layer |

  Button Examples: Light `button-destructive` `119:192` (231,0,11), Dark `119:302` (157,64,66).
  No instance overrides the fill or stroke of these variants (4 instances, all of `6:39`, including
  the Alert Dialog actions).
- **Tabs trigger text** (set `TabsTrigger` `69:66`). The registry has `text-foreground/60` (not
  `text-foreground`) with `dark:text-muted-foreground`, and active `text-foreground` in both modes;
  hover is `hover:text-foreground dark:hover:text-foreground`. So `tab-text` is foreground at 60% in
  Light (it was a 60% layer opacity on the label and icon) and `muted-foreground` in Dark. Applied
  to the 8 inactive variants of both variants, line included (the classes are on the trigger, not
  the list): `69:7`, `69:15` (focus), `69:19` (disabled), `69:27`, `69:36`, `69:46`, `69:51`,
  `69:61`. Label fill `tab-text`, label and icon layer opacity back to 1, and the hidden icon's
  Vector stroke (`I<icon>;5:57`) bound to `tab-text`, because the svg uses `currentColor`. Active and
  hover variants stay `foreground`. Checked with the icon on: inactive label and icon Light 108
  (10 × 0.6 + 255 × 0.4 = 108), Dark 161 (neutral-400); active 10 / 250. Tabs Examples (Dark)
  `70:661`: inactive 161 on `muted` (38) and on `background`, active 250. No instance overrides the
  label or icon fill or opacity.
- **SidebarInput** (`90:198`). `SidebarInput` renders `<Input className="h-8 w-full bg-background
  shadow-none">`, and Input's `cn()` runs tailwind-merge: `bg-background` replaces `bg-transparent`,
  while `dark:bg-input/30` has another variant and stays. So Dark is input/30 over the sidebar, not
  `background`; the drawing (an instance override of `background` on the nested Input `90:199`) was
  wrong in Dark. The override on `90:199` is now `sidebar-input-bg`. The variable's alpha survives:
  an instance of SidebarInput on `sidebar` reads Light fill 255, border 229; Dark fill 33
  (23 + 232 × 4.5% = 33), border 66. Sidebar Examples (Dark) instance `96:2637`: sidebar 23, input
  33, border 66; Examples `96:2456`: 250 / 255 / 229. No other component was needed, and no override
  was removed (the 14 SidebarInput instances override only width and height).
- **Select and Native Select hover.** New variants `size=default, state=hover`: SelectTrigger
  `127:10195` in `38:31`, NativeSelect `127:10198` in `36:23`, cloned from state=default and filled
  with `field-bg-hover` (shadcn has only `dark:hover:bg-input/50`, so Light is unchanged). They sit
  before the focus variant in each set's wrap layout (SelectTrigger: row 1 ends with hover; Native
  Select: default, sm, hover / focus, invalid, disabled); the sets keep their sizes (800 × 152,
  640 × 152). Instances: Light 255 for default and hover; Dark default 21, hover 28
  (10 + 245 × 7.5% = 28), hover border 62.
- Descriptions updated on Button `6:327`, TabsTrigger `69:66`, SidebarInput `90:198`, SelectTrigger
  `38:31` and NativeSelect `36:23` (the Dark sentences, and `hover` in the state list).

Notes, drawn like the Direction note (`107:704`, cloned: 640 wide, `background` fill, `border`
stroke, radius 12, padding 40 and gap 16 bound, title Geist SemiBold 20/28 `foreground`, lead
14/20 `foreground`, body and links 14/20 `muted-foreground`). The links are real hyperlinks,
underlined. Each note sits at (100, 140) in its Section; the Section's content moved down by the
note's height + 80 and the Section grew by the same amount.

- **Sonner** (`Overlays` page, Section `125:9374`): `Sonner (note)` `127:12215` (278 high); content
  moved down 358, Section now 4290 × 1546. It is the last Section on the page. Links: Sonner docs
  (https://sonner.emilkowal.ski/) and shadcn Sonner page (https://ui.shadcn.com/docs/components/sonner).
  (The brief said the Feedback page; Sonner is on Overlays, as in "Page regrouping".)
- **Chart** (`Data display` page, Section `125:10548`): `Chart (note)` `127:12221` (258 high);
  content moved down 338, Section now 2488 × 2347. Carousel `125:10813`, Aspect Ratio `125:10814`
  and Empty `125:10890` moved down 338 to keep the 200px gaps. Links: shadcn Chart page
  (https://ui.shadcn.com/docs/components/chart) and Recharts (https://recharts.org/).
- One screenshot of each note: nothing clipped, links underlined.

Found, not changed (outside this brief): the focus variants of the default, secondary, ghost and
link Buttons draw a 1px `ring` stroke and are 2px wider than state=default, but those variants
have no `border` class, so in CSS `focus-visible:border-ring` paints nothing.

## The .fig in the repo (UXA-23)

| Saved | From | File | sha256 | Size |
| --- | --- | --- | --- | --- |
| 2026-12-15 (Figma's export time 21:33 UTC) | `CyjGotTJ6Rzmqu2Xi2GxKg`, after the notes above; Cover frame set as the thumbnail | `starters/shadcn/figma/shadcn UI - Code to Figma.fig` | `7a627e818ed2464bdc0c75b2217d6ba742245e5e43763ab0e417416ddb2ca099` | 828 KB |
| 2026-12-17 (Figma's export time 00:00 UTC) | `CyjGotTJ6Rzmqu2Xi2GxKg`, with the Credits paragraph on the Cover (`133:136`); Cover is the thumbnail | `starters/shadcn/figma/shadcn UI - Code to Figma.fig` | `19d1d995a0ede6af44276209f92d74de79d20b11bd695c4d1f253def9c18fc0e` | 836 KB |
| 2026-12-22 (Figma's export time 04:23 UTC) | `CyjGotTJ6Rzmqu2Xi2GxKg`, with the 15 new Theme variables and the `--ds-` code names; Cover is the thumbnail | `starters/shadcn/figma/shadcn UI - Code to Figma.fig` | `cc06957d4324bc1da9ddc2765e26eb0e47e72cd30ca12f9893d36c1f951ad4a0` | 837 KB |
| 2026-12-22 (Figma's export time 05:23 UTC) | `CyjGotTJ6Rzmqu2Xi2GxKg`, with the Theme note on Foundations (`110:150`) corrected: 38 colours, `--ds-`, no bare names; Cover is the thumbnail | `starters/shadcn/figma/shadcn UI - Code to Figma.fig` | `39aff03ed6b734e3353e87422033de35e1ed23f9d9866937d5e2db5afe3cf13f` | 838 KB |

Add a row each time the `.fig` is saved again (see "Each release" in `docs/releasing.md`).

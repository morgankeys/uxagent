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

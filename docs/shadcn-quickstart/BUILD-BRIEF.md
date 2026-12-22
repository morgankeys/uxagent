# shadcn quickstart Figma file: build brief

Figma file: `shadcn UI - Code to Figma` (key `CyjGotTJ6Rzmqu2Xi2GxKg`). It's built from
scratch, from shadcn/ui's code only: the **new-york-v4** registry and Tailwind CSS 4.3.
Nothing comes from the older community kit, Material, or any other system.

## Sources

- Component source: the registry JSON for each component
  (`https://ui.shadcn.com/r/styles/new-york-v4/<name>.json`, its `files[].content`).
  A local copy is in the build scratchpad.
- Theme: `https://ui.shadcn.com/r/styles/new-york-v4/theme-neutral.json` (`cssVars`).
- Tailwind's defaults: `tailwindcss/theme.css` (4.3.5).

## Foundations (done; don't change them)

Two tiers, following the Figma ↔ Tailwind theme sync plan.

| Collection | Modes | What | Use in components |
| --- | --- | --- | --- |
| `Tailwind` | Value | Tailwind's defaults: `color/<palette>/<shade>`, `color/white`, `color/black`, `spacing/<step>` (`1_5` = 1.5), `radius/<step>`, `text/<size>`, `line-height/<size>`, `font-weight/<name>` | Spacing (padding, gap, width, height) only. `color/white` and `color/black` only where shadcn writes `text-white` or `bg-black/50`. The type variables are hidden alias targets; never bind them. |
| `Theme` | Light, Dark | shadcn's semantic tier: `color/<name>` (31, from theme-neutral, aliasing Tailwind), `radius/base` (`--radius`, 10), `radius/sm…4xl` (derived from `--radius`), `radius/xs`, `radius/full`, `font/sans` (Geist), `font/mono` (Geist Mono), `text/*`, `line-height/*`, `font-weight/*` (aliasing Tailwind's), and the `figma-only/` group (not exported): `ring-focus` and `ring-invalid` (raw, with alpha, for the ring effect styles) and ten Dark helpers for `dark:` classes (see the lessons and `token-contract.md`) | Every colour, radius, font and type size, weight and line height. |

Every variable's WEB code syntax is a CSS name. Tailwind's keep Tailwind's names
(`spacing/2_5` is `calc(var(--spacing) * 2.5)`). The Theme tier is namespaced:
`color/primary` is `var(--ds-color-primary)`, `radius/md` is
`var(--ds-radius-md)`, and `theme.css` maps them onto shadcn's and Tailwind's names
(`--color-primary: var(--ds-color-primary)`). A new Theme variable follows the same
pattern; a `figma-only/` one is never exported.

Text styles (22): `text-xs/normal`, `text-xs/medium`, `text-sm/normal`, `text-sm/medium`,
`text-sm/semibold`, `text-sm/medium leading-none`, `text-base/normal`, `text-base/medium`,
`text-base/semibold leading-none`, `text-lg/semibold`, `text-lg/semibold leading-none`, and
`typography/h1…h4, p, lead, large, small, muted, inline-code, blockquote`. They bind
`font/sans` or `font/mono`, `text/*`, `line-height/*` and `font-weight/*`, all from Theme.

Effect styles (11): `shadow/2xs, xs, sm, md, lg, xl, 2xl` (Tailwind's values),
`shadow/sidebar-outline` and `shadow/sidebar-outline-hover`, `ring/focus`
(`ring-[3px] ring-ring/50`) and `ring/invalid` (`ring-destructive/20`). The two rings' colours
bind the Theme variables `figma-only/ring-focus` and `figma-only/ring-invalid`, so they
follow Light and Dark. No shadow is drawn behind its node, as in CSS.

Icons: 48 lucide icons on the `Icons` page, as components `icon/<lucide name>` at 16px with
a stroke bound to `color/foreground`. Add a missing one with `tools/icon-import.md`.

## Building a component

1. **Read the source** for the component in the registry JSON. Copy its classes exactly:
   every size, padding, gap, radius, colour, border, shadow and text size. The Figma
   component must be what the code renders in Light mode.
2. **Paste `tools/helpers.js`** at the top of every `use_figma` script. It gives `VAR`,
   `c`, `fill`, `stroke`, `pad`, `gap`, `radius`, `size`, `shadow`, `text`, `icon`, `row`,
   `col`, `sectionNamed`, `nextX`, `DARK`. See the Button script below for how they're used.
3. **Bind everything.** Fills, strokes and text colours bind Theme colours. Padding, gap
   and fixed widths and heights bind Tailwind spacing. Corner radii bind Theme radius.
   Text uses a text style. Shadows and focus rings use an effect style. shadcn's opacity
   modifiers (`bg-primary/90`, `bg-accent/50`) are paint opacity on the bound paint.
   Disabled (`opacity-50`) is layer opacity. A value with no token (`ring-[3px]`,
   `h-[1.15rem]`, `min-w-[8rem]`) is set raw and listed in the build log.
4. **Name things like the code.** Each component or component set is named after its
   shadcn export (`Button`, `DropdownMenuItem`, `CardHeader`). Variant properties use
   shadcn's prop names and values (`variant=default`, `size=sm`). Figma-only properties
   are lowercase: `state` (default, hover, focus, disabled, invalid) and shadcn's
   `data-state` values where it uses them (`checked`/`unchecked`, `open`/`closed`,
   `active`/`inactive`). Keep each set under about 70 variants: build every variant ×
   size at state=default, and the other states only at the default size.
5. **Expose properties.** TEXT for labels, BOOLEAN for optional parts, INSTANCE_SWAP for
   icons and for slots that hold another component.
6. **Compose from instances.** A part that is its own shadcn export (a menu item inside a
   menu, a button inside a dialog footer) is an instance of that component, not a copy.
7. **One Section per shadcn component, on its group page.** The Section is named as on
   ui.shadcn.com (`Button`, `Dropdown Menu`, `Alert Dialog`). Inside it, put the component
   sets at the top left, stacked with 80px gaps. Below them, an auto-layout frame
   `Examples` with instances arranged like the main demo on the component's docs page,
   then the same examples in a frame `Examples (Dark)` with `DARK(frame)` applied. Size the
   Section to fit its content with 100px padding (140px at the top, for its title). On the
   group page, the Sections are stacked at x = 0 in the order below, with 200px gaps.
   The file's pages, in order:

   | Page | Components (one Section each) |
   | --- | --- |
   | `Cover` | |
   | `Foundations` | |
   | `Icons` | |
   | `Buttons & Actions` | Button, Button Group, Toggle, Toggle Group, Kbd |
   | `Forms` | Input, Input Group, Input OTP, Textarea, Checkbox, Radio Group, Switch, Slider, Select, Native Select, Combobox, Calendar, Label, Field, Form |
   | `Menus and navigation` | Dropdown Menu, Context Menu, Menubar, Command, Navigation Menu, Breadcrumb, Pagination, Tabs, Sidebar |
   | `Overlays` | Dialog, Alert Dialog, Sheet, Drawer, Popover, Hover Card, Tooltip, Sonner |
   | `Data display` | Card, Item, Table, Avatar, Badge, Chart, Carousel, Aspect Ratio, Empty |
   | `Feedback` | Alert, Progress, Skeleton, Spinner |
   | `Layout` | Accordion, Collapsible, Separator, Scroll Area, Resizable, Direction |
   | `Chat` | Attachment, Bubble, Marker, Message, Message Scroller |

   A new component goes in a new Section on the group page it fits, appended to the
   bottom of the stack. Don't add a page for it. The helpers that take a `page` (`nextX`,
   `place`, `examples`, `stack`, `combineAsVariants`) work the same with the Section in its
   place. `sectionNamed(group, name)` opens the group page and finds or adds the Section;
   `pageNamed` makes a page, so don't use it for components.
8. **Describe each set or component**: the JSX usage, the props it maps, and anything
   not modelled (for example `dark:` classes, animations, responsive classes).
9. **Check it.** Screenshot each component's Section once. Fix clipped text, overlaps, collapsed
   auto-layout, and anything that doesn't match the code. Look at the Dark examples.

Things Figma can't show are left out and noted: hover and focus on nested parts,
animations, `has-[]` padding changes, and `dark:` overrides that have no `figma-only/`
helper yet (see the last lesson).

## Working rules

- Write to Figma with one agent at a time. Never run two `use_figma` calls in parallel.
- Use the session id you were given on every Figma call, and load the `figma:figma-use`
  and `figma:figma-generate-library` skills first.
- Don't change the foundations, the `Icons` page (except to add an icon), or another
  component's Section.
- When a group is done, save a Figma version named after it, and append its section to
  `docs/shadcn-quickstart/build-log.md`: each component's Section, its sets with variant counts and node
  ids, and every raw value or deviation from the code with the reason.

## Reference: Button

`Button` (Section `Button` on the `Buttons & Actions` page) is the reference build: 6 variants × 8 sizes at state=default,
plus hover, focus and disabled at size=default (66 variants). Properties: `label` (TEXT),
`icon left`, `icon right` (BOOLEAN), and `icon left swap`, `icon right swap`, `icon`
(INSTANCE_SWAP). The script is `tools/button.js`.

## Lessons from earlier groups

- Paste `tools/helpers-ext.js` after `tools/helpers.js`. It adds `textV` for text that no
  text style covers (it binds the Theme `font/*`, `text/*`, `font-weight/*`, `line-height/*`
  one by one; never the hidden Tailwind type variables).
- Parts that take arbitrary children get a Figma slot named `children`
  (`component.createSlot()`). Parts with a fixed structure use exposed nested instances
  and BOOLEAN properties. A slot's direction can't be overridden in an instance, so put a
  frame with the needed direction inside the slot.
- A nested instance inside an instance can't be resized. Anything a demo sizes per use
  (an icon at `size-5`) needs a slot, where you append an instance sized first.
- After `setProperties` swaps an instance, the swapped node can lose its layer name. Find
  it by position or type.
- Binding `fontFamily` on text that has a text style does nothing. Detach the style first
  (`setTextStyleIdAsync('')`), then bind the variables.
- CSS borders: set `strokesIncludedInLayout = true` so the border is in the box, as in
  CSS. `border-transparent` is a 1px stroke bound to `border` at 0 opacity. `ring-2
  ring-background` is a 2px outside stroke bound to `background`.
- `muted`, `accent` and `secondary` match the canvas grey, so components in those colours
  look empty on the canvas. Check them in the Examples frames.
- A failed `use_figma` script rolls back completely, so rerunning it is safe.
- Placeholders waiting for a later component (Group 1's login card inputs, the Label
  demo's checkbox) are listed in the build log. The group that builds the real component
  swaps them in.
- A colour-variable fill below full opacity (`bg-primary/20`) renders at 100% in
  instances. Use a child rectangle with a full-opacity fill and set the layer's opacity
  instead.
- A ring's spread only renders when the node has a fill and clips its content. Give ring
  variants a `background` fill at 2% (0.01 is stored as 1). That fill turns opaque in
  instances, which only shows on `card` in Dark.
- A new slot is 100px fixed with a white fill. Set both sizing modes to AUTO and clear the
  fill. Slots exist only on components, and an instance can override a slot's gap but not
  its direction.
- `combineAsVariants` silently drops a variant that would make a component cycle (a
  variant containing an instance of its own set). Make that variant its own set.
- An icon swapped through INSTANCE_SWAP loses its colour override; recolour it after the
  swap.
- Instances are named after their set, not the variant. Find them by `mainComponent`.
- Group 2 helpers in `helpers-ext.js`: `mkSlot`, `rawR`, `ring`, `addFill`, `nested`,
  `zeroR`, `join`.
- Vertical frames shrink to their content unless `counterAxisSizingMode = 'FIXED'`
  (`lockW()`), even after `size()` binds the width.
- Use a layer-opacity rectangle (`tint()`) for every translucent colour (`bg-black/50`),
  not only inside instances: plain frames render it opaque too.
- Popups: put the trigger and the popup in a plain frame at Radix's offsets (`stage()`,
  `relPos()`). Re-place sub menus after any width change.
- Group 3 helpers in `helpers-ext.js`: `tint`, `recolor`, `findInst`, `findAllInst`,
  `absAt`, `own`, `wire`, `stage`, `fitStage`, `relPos`, `fillSlot`, `lockW`.
- You can't move a node out of an instance's slot. Clone it into the new place, then
  remove the old instance.
- Overrides on a freshly cloned Dark frame may not stick in the same script. Check the
  screenshot and re-apply them in a follow-up call.
- A wrap auto-layout frame needs `counterAxisSizingMode = 'AUTO'` after `resize()`, or it
  collapses.
- Load the Geist fonts at the top of a script before setting text alignment on nested
  instances.
- Dialogs, sheets and drawers sit on an 800×600 stand-in viewport (`viewport()`).
- Group 4 helpers in `helpers-ext.js`: `viewport`, `centerIn`, `overlayIn`, `sides`,
  `spacer`, `popBelow`, `placeSide`, `diamond`.
- Opacity on a bound paint is lost, at any value. Assign the bound paint first, then
  reassign it as `{...paint, opacity}` (`paintOp()`). For a transparent border, use a
  stroke with `visible: false` (`hideStroke()`): a hidden stroke takes no layout space.
- An instance override with the same colour variable as the main component renders
  black. Use `resetOverrides()` instead.
- Vectors are normalized to their bounds after `vectorPaths` is set; move them back
  (`vecAt()`).
- Layers inside an instance's slot can't be moved or resized. Build the content
  completely before `fillSlot()`, which sets Fill (use `hugSlot()` where it should hug). A
  slot in a fixed-width container needs Fill inside the component.
- A child hidden by a BOOLEAN property is missing from the instance's `.children`.
- `pad(n, x, null)` throws; use `pad(n, {l, r})`. `resize()` on a horizontal component
  fixes its height; set `counterAxisSizingMode = 'AUTO'` after it.
- Group 5 helpers in `helpers-ext.js`: `hideStroke`, `paintOp`, `hugSlot`, `naturalCtrl`,
  `naturalSegs`, `segPath`, `vecAt`.
- Expose nested instances only after appending them to their component
  (`isExposedInstance` throws before that).
- Set example columns back to hug height after `resize()`, and turn off clipping wherever
  content hangs outside its frame (bubble reactions, rings).
- Group 6 helpers in `helpers-ext.js`: `outRing`, `trunc`, `add`, `stack`, `wrapAt`.
- QA pass: a bound paint's opacity is dropped in every instance, so every translucent
  token colour is a back rectangle with layer opacity (`tintOf`, `strokeTint`). An
  instance override with a bound paint also loses the variable's own alpha (Dark `input`
  and `border`). Rings need a raw white fill at 0.1% and clipping (`ringFill`, `ringOn`).
  A transparent border is a raw black stroke at opacity 0 (`clearStroke`).
- Type wrapper and rings: binding an effect colour to a variable takes the variable's
  alpha and follows the mode, so a ring colour with an opacity needs its own variable with
  the alpha built in (`ring/focus`, `ring/invalid`). `letterSpacing` binds to a number
  variable in pixels only, so tracking stays raw percent. Text inside a slot of an
  instance inside a main component is not found by `page.findAll`; it shows up as an
  instance sublayer (`I…;<id>`) whose last id is the real node, so rebind that node. To
  tell a real instance override from a stale inherited read, check the top instance's
  `overrides` for the node's id.
- Namespace and Dark helpers: model a `dark:` class with a `figma-only/` Theme variable that
  switches by mode (`figma-only/field-bg` is transparent in Light and white at 4.5% in Dark
  for `bg-transparent dark:bg-input/30`), and bind it on the main component, never as an
  instance override. A variable's own alpha survives in instances when nothing overrides
  the paint; it is lost once an instance overrides it. Keep a ring variant's raw ring fill
  and add the helper fill on top. Shadow styles have `showShadowBehindNode` off, because
  in CSS a box-shadow never shows through the element's own translucent fill. A stroke
  that becomes visible counts in layout when `strokesIncludedInLayout` is on, so turn that
  off where the sibling variants keep a hidden stroke, or their sizes differ.
- Dark gaps: a bound paint set on a nested instance *inside a main component* (SidebarInput's
  Input, a TabsTrigger's icon Vector) keeps the variable's own alpha in instances; it is an
  override on an instance placed on the canvas that loses it. A hidden nested instance shows no
  `children` in the API; make it visible, edit its sublayers, and hide it again. Component sets
  here use wrap auto-layout, so a new variant's place is its child index, not `x`/`y`. To check
  pixels, take `get_screenshot` of a top-level node (an instance inside an `Examples (Dark)` frame
  keeps its Dark mode), download it and read pixels with Pillow; at scale 1 the values are exact.

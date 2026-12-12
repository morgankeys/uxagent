# shadcn Figma template: gap analysis

The community shadcn/ui Figma kit compared with the current shadcn codebase: registry
`new-york-v4` (61 `registry:ui` items, 5 base-colour themes, 97 blocks), Tailwind CSS 4.3,
and the token system in [`token-contract.md`](token-contract.md). Component facts below
come from each item's source (`cva` variants, props, `data-*` and `aria-*` selectors) and
its registry entry (`registryDependencies`, npm `dependencies`).

**Priorities**

- **P1**: needed for a credible quick-start template.
- **P2**: complete parity with the registry.
- **P3**: nice to have, or code-only.

## Headline

| | Count |
| --- | --- |
| `registry:ui` items in shadcn | 61 |
| Covered by the kit (showcase frame or primitive set) | 27 |
| Missing components | 34 (12 P1, 13 P2, 9 P3), plus 2 patterns (date picker, typography) |
| Existing components with missing variants, sizes or states | 25 of 27 (all but Aspect Ratio, Collapsible) |
| Figma variables in the kit | 0 (contract needs 244 colour primitives, 31 semantic colours × 2 modes, 10 radius, 29 spacing, ~25 typography) |
| Kit hygiene issues | 9 known |

The foundations are the biggest gap: nothing in the kit is bound to a variable, so every
component has to be rebound before themes or dark mode can work. Do section 3 first.

## 1. Missing components

"Deps" are other registry items it is built from (`registryDependencies` or imports).
Third-party libraries are noted only where they shape what Figma has to show.

### P1

- [x] **Card**: a surface for grouped content (`rounded-xl border bg-card shadow-sm py-6 gap-6`).
  Parts: Card, CardHeader, CardTitle, CardDescription, CardAction (top-right slot),
  CardContent, CardFooter. No variants. Deps: none. Used by chart, login and dashboard blocks.
- [x] **Badge**: a small status label. Variants: default, secondary, destructive, outline,
  ghost, link; hover only when rendered as a link (`[a&]:hover`), focus-visible ring,
  aria-invalid. Deps: none.
- [x] **Alert**: an inline callout with optional icon. Parts: Alert, AlertTitle,
  AlertDescription. Variants: default (`bg-card`), destructive. Layout changes when an
  icon is present (2-column grid). Deps: none.
- [x] **Table**: styled HTML table. Parts: Table, TableHeader, TableBody, TableFooter
  (`bg-muted/50`), TableRow (hover `bg-muted/50`, `data-[state=selected]:bg-muted`),
  TableHead (`h-10 font-medium`), TableCell (`p-2`), TableCaption. Deps: none. The kit's
  `table item` primitive covers head/item, default/selected only; rebuild as Row/Head/Cell
  with a checkbox column. Data table (TanStack) is a pattern on top: table + checkbox +
  dropdown-menu + button + input + pagination.
- [x] **Sheet**: a dialog that slides in from an edge. Parts: Sheet, SheetTrigger,
  SheetClose, SheetOverlay (`bg-black/50`), SheetContent, SheetHeader, SheetFooter,
  SheetTitle, SheetDescription. Variant: `side` top, right (default), bottom, left;
  close button. Deps: none (Radix Dialog). Needed by Sidebar on mobile.
- [x] **Sonner (Toast)**: toast notifications via `sonner`. Uses popover tokens
  (`--popover`, `--popover-foreground`, `--border`, `--radius`). Types with icons:
  default, success, info, warning, error, loading; optional description and action/cancel
  buttons. Deps: none in registry (npm `sonner`, `next-themes`).
- [x] **Skeleton**: loading placeholder (`animate-pulse rounded-md bg-accent`). No
  variants; show common shapes (line, avatar circle, card). Deps: none.
- [x] **Breadcrumb**: path navigation. Parts: Breadcrumb, BreadcrumbList, BreadcrumbItem,
  BreadcrumbLink (hover `text-foreground`), BreadcrumbPage (current), BreadcrumbSeparator
  (chevron, replaceable), BreadcrumbEllipsis. Deps: none (often combined with
  dropdown-menu).
- [x] **Field**: the current form-layout primitive (replaces most uses of Form). Parts:
  FieldSet, FieldLegend (variant legend/label), FieldGroup, Field, FieldContent,
  FieldLabel, FieldTitle, FieldDescription, FieldSeparator, FieldError. Field
  `orientation`: vertical (default), horizontal, responsive; `data-invalid` and
  `data-disabled` states. Deps: label, separator. The kit's input "label to the left" is
  Field horizontal.
- [x] **Sidebar**: app navigation shell. Parts (23): SidebarProvider, Sidebar,
  SidebarTrigger, SidebarRail, SidebarInset, SidebarInput, SidebarHeader, SidebarFooter,
  SidebarSeparator, SidebarContent, SidebarGroup, SidebarGroupLabel, SidebarGroupAction,
  SidebarGroupContent, SidebarMenu, SidebarMenuItem, SidebarMenuButton,
  SidebarMenuAction, SidebarMenuBadge, SidebarMenuSkeleton, SidebarMenuSub,
  SidebarMenuSubItem, SidebarMenuSubButton. Sidebar `variant`: sidebar, floating, inset;
  `side`: left, right; `collapsible`: offcanvas, icon, none; expanded/collapsed.
  SidebarMenuButton `variant` default/outline, `size` sm (h-7) / default (h-8) / lg
  (h-12), active, hover, disabled. SidebarMenuSubButton `size` sm/md. Uses the
  `sidebar-*` tokens and widths 16rem / 3rem (icon) / 18rem (mobile). Deps: button,
  separator, sheet, tooltip, input, skeleton, `use-mobile` hook.
- [x] **Spinner**: loading indicator (`Loader2Icon`, `size-4 animate-spin`). No variants;
  size by class. Deps: none. Replaces the kit's button `type=loading` (compose Spinner +
  Button).
- [x] **Empty**: empty-state block. Parts: Empty, EmptyHeader, EmptyMedia (variant
  default / icon: `size-10 rounded-lg bg-muted`), EmptyTitle, EmptyDescription,
  EmptyContent. Deps: none (usually holds buttons).

### P2

- [ ] **Drawer**: bottom sheet on `vaul`. Parts as Sheet plus a drag handle (bottom only).
  Direction: top, bottom (default), left, right. Deps: none.
- [ ] **Toggle**: a two-state button. Variants: default, outline; sizes: sm (h-8),
  default (h-9), lg (h-10); states off/on (`data-[state=on]:bg-accent`), hover, focus,
  disabled, aria-invalid. Deps: none.
- [ ] **Toggle Group**: a set of toggles, single or multiple. Inherits Toggle `variant`
  and `size`; `spacing` 0 (joined, shared border) or gap; orientation. Deps: toggle.
- [ ] **Button Group**: joins buttons and inputs into one control. Parts: ButtonGroup,
  ButtonGroupText, ButtonGroupSeparator. Orientation: horizontal, vertical. Deps: button,
  separator.
- [x] **Input Group**: an input or textarea with addons. Parts: InputGroup,
  InputGroupAddon (`align` inline-start, inline-end, block-start, block-end),
  InputGroupButton (`size` xs, sm, icon-xs, icon-sm), InputGroupText, InputGroupInput,
  InputGroupTextarea. States: focus-within ring, aria-invalid, disabled. Deps: button,
  input, textarea. The kit's textarea "with button" belongs here.
  Done in UXA-21 for inline addons (icon, text, xs button) and the input; block-start,
  block-end and InputGroupTextarea are not built.
- [ ] **Input OTP**: one-time-code input. Parts: InputOTP, InputOTPGroup, InputOTPSlot
  (states empty, filled, active with blinking caret, invalid), InputOTPSeparator. Deps:
  none (npm `input-otp`).
- [ ] **Item**: a list row/media object. Parts: ItemGroup, ItemSeparator, Item,
  ItemMedia (variant default, icon, image), ItemContent, ItemTitle, ItemDescription,
  ItemActions, ItemHeader, ItemFooter. Item `variant` default, outline, muted; `size`
  default, sm. Deps: separator.
- [ ] **Kbd**: keyboard key (`h-5 rounded-sm bg-muted text-xs`). Parts: Kbd, KbdGroup.
  Inverted look inside a tooltip. Deps: none. Use it for menu and command shortcuts.
- [ ] **Native Select**: a styled `<select>`. Parts: NativeSelect, NativeSelectOption,
  NativeSelectOptGroup. Size: sm, default. States as Input. Deps: none.
- [ ] **Pagination**: page navigation. Parts: Pagination, PaginationContent,
  PaginationItem, PaginationLink (`isActive` → outline button, else ghost; size from
  Button, default `icon`), PaginationPrevious, PaginationNext, PaginationEllipsis. Deps:
  button.
- [ ] **Calendar**: date grid on `react-day-picker`. Parts: Calendar, CalendarDayButton.
  Props: `captionLayout` label or dropdown, `buttonVariant` (default ghost). Day states:
  default, today, selected, range start/middle/end, outside, disabled, focused. Deps:
  button.
- [ ] **Date Picker** (pattern, no registry item): Popover + Calendar + Button. Show
  single, range, with presets (examples `date-picker-demo`, `-with-range`,
  `-with-presets`).
- [ ] **Chart**: Recharts wrapper themed by `--chart-1..5`. Parts: ChartContainer,
  ChartTooltip/ChartTooltipContent (`indicator` dot, line, dashed; label on/off),
  ChartLegend/ChartLegendContent, ChartStyle. Deps: card. Figma needs area, bar, line,
  pie, radar, radial examples plus the tooltip and legend.
- [ ] **Combobox**: searchable select on Base UI (not Radix). Parts: ComboboxValue,
  ComboboxTrigger, ComboboxClear, ComboboxInput (`showTrigger`, `showClear`),
  ComboboxContent, ComboboxList, ComboboxItem, ComboboxGroup, ComboboxLabel,
  ComboboxCollection, ComboboxEmpty, ComboboxSeparator, ComboboxChips, ComboboxChip,
  ComboboxChipsInput (multi-select). Deps: button, input-group.
- [ ] **Typography** (docs pattern, not a registry item): h1–h4, p, lead, large, small,
  muted, blockquote, list, inline code, table. The kit has the text styles; add a
  specimen page using the renamed styles.

### P3

- [ ] **Carousel**: slider on `embla-carousel-react`. Parts: Carousel, CarouselContent,
  CarouselItem, CarouselPrevious, CarouselNext (outline icon buttons). Orientation:
  horizontal, vertical. Deps: button.
- [ ] **Resizable**: split panels on `react-resizable-panels`. Parts:
  ResizablePanelGroup, ResizablePanel, ResizableHandle (`withHandle` grip). Direction
  horizontal/vertical. Deps: none.
- [ ] **Form**: react-hook-form bindings (FormItem, FormLabel, FormControl,
  FormDescription, FormMessage). Code-only; in Figma it is Field. Deps: button, label.
- [ ] **Direction**: `DirectionProvider` for RTL. Code-only, no visual. At most an RTL
  note on the template's cover.
- [ ] **Attachment**: a file chip for uploads in chat or forms. Parts: Attachment,
  AttachmentMedia (variant icon/image), AttachmentContent, AttachmentTitle,
  AttachmentDescription, AttachmentActions, AttachmentAction, AttachmentTrigger,
  AttachmentGroup. `size` default, sm, xs; `orientation` horizontal, vertical; `state`
  idle (dashed border), uploading, processing (shimmer title), error (destructive), done.
  Deps: button (Spinner inside media while busy).
- [ ] **Bubble**: a chat message bubble. Parts: BubbleGroup, Bubble, BubbleContent,
  BubbleReactions. Bubble `variant` default (primary), secondary, muted, tinted (derived
  from `--primary` in OKLCH), outline, ghost, destructive; `align` start/end.
  BubbleReactions `side` top/bottom, `align` start/end. Deps: none.
- [ ] **Message / Message Scroller / Marker** (chat set): Message lays out one chat turn
  (MessageGroup, Message `align` start/end, MessageAvatar, MessageContent,
  MessageHeader, MessageFooter). Message Scroller is the auto-scrolling transcript
  viewport (Provider, MessageScroller, Viewport, Content, Item, Button = "scroll to
  bottom" icon button; deps: button, npm `@shadcn/react`). Marker is an inline system
  note or divider in a transcript (Marker `variant` default, separator (lines both
  sides), border; MarkerIcon, MarkerContent). Build these together as one "Chat"
  page with Bubble and Attachment if the template targets AI products; otherwise skip.

## 2. Missing variants, sizes, and states in components the kit has

Shared state rules from the source, to model once as a variant property `state`:

| State | How shadcn draws it | Applies to |
| --- | --- | --- |
| focus-visible | `border-ring` + 3px ring `ring/50` | button, input, textarea, select trigger, checkbox, radio, switch, slider thumb, tabs trigger, toggle, badge, accordion trigger |
| aria-invalid | `border-destructive` + 3px ring `destructive/20` (dark `/40`) | button, input, textarea, select, checkbox, radio, toggle, badge |
| disabled | `opacity-50`, no pointer | all controls; menu items `data-[disabled]` |
| highlighted (menu) | `bg-accent text-accent-foreground` | menu items, select items, command items (`data-[selected=true]`) |
| open/closed | `data-[state=open]` | triggers of accordion, menus, select, nav menu, collapsible |

| Component | Kit has | Missing | P |
| --- | --- | --- | --- |
| Button | 11 "types", Default/hover | Variants map to shadcn's six: default, destructive, outline, secondary (kit "subtle"), ghost, link. Sizes: xs (h-6), sm (h-8), default (h-9), lg (h-10), icon (9), icon-xs (6), icon-sm (8), icon-lg (10). States: focus, disabled, aria-invalid. "with icon", "loading", "just icon" become boolean/instance-swap props (icon left/right, Spinner) and the icon sizes. "just icon circle" and "primary button" vs "default" are not shadcn variants: drop or demote to examples. | P1 · done (UXA-21) |
| Input | Size default/small; State default/completed/focused/disabled; broken set | shadcn Input has no size: drop "small" (or map to Native Select/Input Group sm). States: default, placeholder, filled, focus, aria-invalid, disabled; file input. `shadow-xs`, `h-9`, `rounded-md`; dark `bg-input/30`. "label to the left" moves to Field. | P1 |
| Textarea | default/with button; default/disabled | States focus, aria-invalid, filled, placeholder; `min-h-16` auto-grow. "with button" moves to Input Group. | P1 · done (UXA-21); Input Group built, without the textarea form |
| Checkbox | default/with text | checked/unchecked, focus, aria-invalid, disabled; `rounded-[4px]`; "with text" moves to Field horizontal. (No indeterminate style in source.) | P1 · done (UXA-21) |
| Radio Group | selected/default | focus, aria-invalid, disabled; group layout with Field. | P1 · done (UXA-21) |
| Switch | on/off | `size` sm (h-3.5 w-6) / default (h-[1.15rem] w-8); focus, disabled; dark thumb colours (checked `primary-foreground`, unchecked `foreground`). | P1 · done (UXA-21); Dark thumb open |
| Select | showcase only | Trigger `size` sm (h-8) / default (h-9), placeholder, open, focus, aria-invalid, disabled. Content `position` item-aligned / popper. Item: default, highlighted, selected (check), disabled. SelectLabel, SelectSeparator, scroll up/down buttons. | P1 · done (UXA-21), except item-aligned |
| Dropdown Menu, Context Menu, Menubar (menu item, menu section title, section items) | item default/hover/disabled; section title | Item `variant` default / destructive; `inset`; leading icon; Shortcut (use Kbd-like `text-xs tracking-widest text-muted-foreground`). CheckboxItem and RadioItem (checked/unchecked). Label (inset). Separator. SubTrigger (with chevron, open state) + SubContent. Menubar trigger open state. | P1 · done (UXA-21) |
| Tabs (tab item, tabs, tab card) | tab item, tabs, tab card | List `variant` default (`bg-muted`) / line (underline indicator); `orientation` horizontal / vertical; trigger active, inactive, hover, focus, disabled; with icon. | P1 · done (UXA-21) |
| Avatar | image/initials | `size` sm (6) / default (8) / lg (10); AvatarBadge (status dot, sized per avatar); AvatarGroup (overlap with `ring-background`), AvatarGroupCount. | P2 · rounded-lg shape only (UXA-21) |
| Dialog | showcase only | Component set: Content with/without close button (`showCloseButton`), Header, Footer (buttons right-aligned, stacked on mobile), Overlay `black/50`. | P1 · done (UXA-21), except mobile layout |
| Alert Dialog | showcase only ("alter dialog") | `size` default / sm (sm centres header and stacks footer); AlertDialogMedia (icon slot); Action = Button default, Cancel = Button outline. | P2 |
| Accordion (accordion item) | open/closed | disabled, focus-visible on trigger, hover underline; chevron rotation per state. | P2 |
| Command | showcase only | CommandDialog (close button optional), CommandInput (with search icon), List, Empty, Group with heading, Separator, Item default/selected/disabled, Shortcut. | P2 |
| Navigation Menu (item, content, content item, poster) | 4 primitives | Trigger open state (chevron rotated), Link active (`data-[active=true]`), Viewport on/off (`viewport` prop), Indicator. | P2 |
| Popover | showcase only | New parts PopoverHeader, PopoverTitle, PopoverDescription; `w-72 p-4 shadow-md`. | P2 |
| Progress | showcase only | Track `primary/20`, indicator `primary`; value examples 0/33/66/100. | P2 |
| Slider | showcase only | Orientation horizontal/vertical; single and range (two thumbs); thumb focus, hover; disabled. | P2 |
| Separator | showcase only | Orientation horizontal / vertical as a component. | P2 · done (UXA-21) |
| Label | showcase only | Disabled state (`group-data-[disabled=true]`, `peer-disabled`); `ui/label` style. | P2 · done (UXA-21) |
| Tooltip | showcase only | Inverted colours `bg-foreground text-background`, arrow; `side` top/right/bottom/left; Kbd inside. | P2 |
| Hover Card | showcase only | `w-64 p-4 shadow-md`; side variants. | P3 |
| Scroll Area (scroll list item) | scroll list item | ScrollBar vertical/horizontal, thumb `bg-border`. | P3 |
| Collapsible, Aspect Ratio | yes | Nothing visual to add. | – |
| Inline code | yes | Rebind to `prose/inline-code` and `muted`; 4px radius exception. | P2 |

## 3. Missing foundations and tokens

Build per [`token-contract.md`](token-contract.md). The kit has zero variables.

| # | Gap | What to build | P |
| --- | --- | --- | --- |
| F1 | No primitive variables; paint styles are Tailwind v3 hex, shades 50–900 | `Tailwind` collection: 22 palettes × 11 shades (50–950) from Tailwind 4.3 OKLCH values converted to sRGB, plus white/black. Delete the ~220 v3 paint styles (or keep them deprecated until components are rebound). Record the OKLCH source value in each variable's description. | P1 |
| F2 | No semantic tokens | `Theme` collection, 31 colour tokens: background, foreground, card, card-foreground, popover, popover-foreground, primary, primary-foreground, secondary, secondary-foreground, muted, muted-foreground, accent, accent-foreground, destructive, border, input, ring, chart-1, chart-2, chart-3, chart-4, chart-5, sidebar, sidebar-foreground, sidebar-primary, sidebar-primary-foreground, sidebar-accent, sidebar-accent-foreground, sidebar-border, sidebar-ring (`radius` is in the theme cssVars too, handled in F5). With WEB code syntax `var(--<name>)` and scopes. | P1 |
| F3 | No dark mode | `Light` and `Dark` modes on `Theme`; dark border/input are translucent white (10% / 15%). | P1 |
| F4 | Only the old slate theme | Base colours neutral (default), stone, zinc, gray, slate from `theme-*` registry items. Recommended: ship neutral in `Theme`, and document a swap (re-alias to another palette) rather than 10 modes; or an extra `Base` collection of 5 modes the `Theme` aliases into, if the Figma plan allows enough modes. | P2 |
| F5 | No radius variables | `Radius` collection driven by `--radius` = 10px: sm 6, md 8, lg 10, xl 14, 2xl 18, 3xl 22, 4xl 26 (multiples 0.6/0.8/1/1.4/1.8/2.2/2.6 in globals.css), xs 2, full. Known raw exceptions: checkbox 4px, tooltip arrow 2px, input-group xs `radius − 5px`. | P1 |
| F6 | One effect style "shadow" (0 4 6, 9%) | Effect styles `shadow/2xs, xs, sm, md, lg, xl` from Tailwind 4.3 (components use xs ×16, sm, md, lg, xl, and plain `shadow`). | P1 |
| F7 | No focus ring | Effect styles `focus/ring` (3px spread, ring at 50%) and `focus/ring-destructive` (3px, destructive at 20%). | P1 |
| F8 | Text styles not bound; misnamed | `Typography` variables (font/sans Inter, font/mono, text sizes xs–5xl, leading, weights) and the 20 renamed `ui/` and `prose/` styles. globals.css also defines `--font-heading`; shadcn now ships 26 sans/serif/mono font items and 26 matching `font-heading-*` items. Add `font/heading` (= sans by default) as a P2 token. | P1 (sizes, styles), P2 (heading) |
| F9 | No spacing variables | `Spacing` collection, Tailwind 4px scale (0 … 96, `1_5` for 1.5). Bind auto-layout padding/gap. | P1 |
| F10 | No grid styles | Layout grids for 12-column desktop and 4-column mobile; sidebar widths 16rem / 3rem / 18rem as number variables. | P3 |
| F11 | Motion | Code-only, documented on a foundations page, not variables: tw-animate-css `animate-in/out`, `fade-in/out-0`, `zoom-in/out-95`, `slide-in-from-{top,right,bottom,left}-2`; `accordion-down/up`, `caret-blink`, `animate-spin`, `animate-pulse`; Tailwind easings `ease-in/out/in-out`. Optional: Figma prototype Smart Animate presets for dialog/menu open. | P3 |
| F12 | Overlay | Not a token: `black` at 50% for dialog, sheet, drawer, alert-dialog overlays. | P1 |
| F13 | Icons are a generic set | shadcn uses `lucide-react`. Check the ~877 icons are Lucide, at 16px default (`size-4`); replace or rename if not. | P2 |

## 4. Kit hygiene

| # | Issue | Fix | P |
| --- | --- | --- | --- |
| H1 | "Inout" (Input showcase) | Rename "Input". | P1 |
| H2 | "suble - semibold" text style | Replace with `ui/text-sm-semibold`. | P1 |
| H3 | "alter dialog" | Rename "Alert Dialog". | P1 |
| H4 | "diabled" | Rename "disabled". | P1 |
| H5 | "defaukt" | Rename "default". | P1 |
| H6 | Mixed-case variant values (`Default`/`default`, `Size`/`type`/`state`) | Lowercase property names and values everywhere, using shadcn's prop names: `variant`, `size`, `state`, `orientation`, `side`. | P1 |
| H7 | Broken input variant set (errors in the set) | Rebuild from scratch with `size` dropped and `state` = default, placeholder, filled, focus, invalid, disabled. | P1 |
| H8 | Slate-era hard-coded values (slate-900 primary, v3 hex, 9% shadow) | Rebind every fill, stroke, text, radius, gap and effect to variables (mapping table in `token-contract.md`); then lint for unbound values. | P1 |
| H9 | Variant names that are not shadcn's (button "primary button", "subtle", "just icon circle"; input "completed") | Rename to code names so Code Connect and agents map one to one. | P1 |

## 5. Blocks worth building as template examples

From 97 `registry:block` items (27 page blocks + 70 chart blocks). Short list:

| Block | Why | Needs | P |
| --- | --- | --- | --- |
| `login-01` (simple card form) | Smallest full-page example; exercises card, field, input, button | card, field, input, button, label | P1 |
| `login-03` or `login-04` (muted background / form + image) | Shows layout variety | as above | P2 |
| `signup-05` (social providers) | Button group and separator patterns | button, separator, field | P3 |
| `dashboard-01` (sidebar, charts, data table) | The flagship app screen; tests almost every token | sidebar, card, chart, table, badge, tabs, dropdown-menu, toggle-group, select, drawer | P1 |
| `sidebar-07` (collapses to icons) | The most common app shell; shows expanded and collapsed | sidebar, avatar, dropdown-menu, collapsible, breadcrumb | P1 |
| `sidebar-08` (inset with secondary nav) | Shows the `inset` variant | sidebar | P3 |
| `chart-area-interactive`, `chart-bar-default`, `chart-pie-donut-text` | One per common chart type, all reuse `--chart-1..5` | chart, card, select | P2 |

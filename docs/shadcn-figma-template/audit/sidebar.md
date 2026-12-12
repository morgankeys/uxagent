# sidebar

Built for UXA-21 (2026-12-12). Main parts only, as scoped. All values bound.

- Page: Primitives (1:22), section `08 · Sidebar` (3155:1047).
- shadcn source: `sidebar.tsx` (new-york-v4) and the `sidebar-07` block.
- Showcase: `Sidebar` frame **3162:1605** on Components (-1371, 4822; two columns wide):
  a 1600×720 app (3162:1684) with the sidebar (team switcher, Platform group with
  Playground open, Projects group, user footer) and the inset (trigger, separator,
  breadcrumb "Building Your Application > Data Fetching", `bg-muted/50 rounded-xl`
  placeholders).

## Components

| Component | id | shadcn part |
| --- | --- | --- |
| `sidebar menu button` (set) | 3160:578 | SidebarMenuButton (in a SidebarMenuItem) |
| `sidebar menu sub button` (set) | 3160:585 | SidebarMenuSubButton |
| `sidebar group label` | 3160:586 | SidebarGroupLabel |
| `sidebar menu sub` | 3160:588 | SidebarMenuSub with sub items |
| `sidebar group` | 3161:532 | SidebarGroup + SidebarGroupContent + SidebarMenu |
| `sidebar` | 3161:593 | Sidebar with SidebarHeader, SidebarContent, SidebarFooter |

### sidebar menu button

| Variant | id |
| --- | --- |
| size=default, state=default / hover / active / focus / disabled | 3160:505 / 513 / 521 / 529 / 537 |
| size=lg, state=default / hover / active | 3160:545 / 556 / 567 |

`size` is shadcn's prop (`sm` not built). `state=active` is `isActive`
(`data-[active=true]`); for `lg` it also stands for `data-[state=open]`.

| Property | Type | Default | Used by |
| --- | --- | --- | --- |
| `icon#3160:40` / `show icon#3160:41` | INSTANCE_SWAP / BOOLEAN | square-terminal / true | default |
| `label#3160:42` | TEXT | Playground | default |
| `chevron#3160:43` / `show chevron#3160:44` | INSTANCE_SWAP / BOOLEAN | chevron-right / false | default |
| `media#3160:45` / `show media#3160:46` | SLOT / BOOLEAN | logo square / true | lg |
| `title#3160:47`, `description#3160:48` | TEXT | Acme Inc, Enterprise | lg |
| `show trailing#3160:49` | BOOLEAN | true (chevrons-up-down) | lg |

```
size=default  COMPONENT  horizontal, 240 × 32 (h spacing/8), p spacing/2, gap spacing/2,
│             radius-md, fill none | sidebar/sidebar-accent (hover, active)
├ icon  16 (spacing/4), sidebar-foreground | sidebar-accent-foreground
├ label  ui/text-sm (active ui/text-sm-medium), fill-width, one line
└ chevron  16, hidden by default
focus: 1px sidebar/sidebar-ring stroke + focus/ring; disabled: 50% layer opacity
size=lg  COMPONENT  240 × 48 (h spacing/12), same padding and gap
├ media  SLOT  → logo 32 (spacing/8), radius-lg, fill sidebar-primary,
│               icon/command 16 sidebar-primary-foreground
├ content  vertical, fill: title ui/text-sm-medium, description ui/text-xs
└ trailing  icon/chevrons-up-down 16
```

### The other parts

```
sidebar menu sub button  h spacing/7, px spacing/2, gap spacing/2, radius-md, ui/text-sm;
                         state default | hover | active (sidebar-accent / -foreground); `label`
sidebar group label      h spacing/8, px spacing/2, radius-md, ui/text-xs-medium,
                         sidebar-foreground at 70% paint opacity; `label`
sidebar menu sub         px spacing/3_5 (mx-3.5) → inner frame with a left 1px
                         sidebar/sidebar-border, px spacing/2_5, py spacing/0_5, gap spacing/1
                         → `items` SLOT (3 sub buttons)
sidebar group            256 (spacing/64), p spacing/2 → group label (`show label`) +
                         `menu` SLOT, gap spacing/1 (Playground + menu sub, Models,
                         Documentation, Settings)
sidebar                  256 (spacing/64) × 720, fill sidebar/sidebar, right 1px
                         sidebar/sidebar-border; `header` SLOT (p spacing/2, gap spacing/2,
                         lg menu button), `content` SLOT (fills height, gap spacing/2,
                         a group), `footer` SLOT (p spacing/2, lg menu button with avatar)
```

## Divergence vs shadcn

- Not built (out of scope): SidebarProvider/collapsing (`collapsible` offcanvas/icon),
  `side=right`, `variant` floating/inset, SidebarRail, SidebarTrigger (drawn in the
  showcase as a 28px frame with icon/sidebar), SidebarInput, SidebarSeparator,
  SidebarGroupAction, SidebarMenuAction, SidebarMenuBadge, SidebarMenuSkeleton, menu
  button `size=sm` and `variant=outline`, mobile sheet.
- The open/closed chevron is a swap (chevron-down when open) instead of `rotate-90`.
- The sidebar is 720 tall (`h-svh` in code); menu widths 240 come from the 256 sidebar
  minus `p-2`. Sub button 200 wide in its set; instances fill.
- The user avatar in the footer is the kit's round `avatar` (fallback "CN"); sidebar-07
  uses `rounded-lg`.
- The focus ring is the kit's `focus/ring` effect with a `sidebar-ring` stroke (code:
  `ring-2 ring-sidebar-ring`).
- Projects items' hover `SidebarMenuAction` (more-horizontal) and its dropdown, and the
  dropdowns of the team switcher and user menu, are not modelled.

## Exceptions

None raw. Light and Dark checked.

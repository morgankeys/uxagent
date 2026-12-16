# Sidebar

Written from shadcn/ui's `sidebar` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `SidebarProvider` | `sidebar-wrapper` | `div` |
| `Sidebar` | `sidebar` | `div` |
| `SidebarTrigger` | `sidebar-trigger` | `Button` |
| `SidebarRail` | `sidebar-rail` | `button` |
| `SidebarInset` | `sidebar-inset` | `main` |
| `SidebarInput` | `sidebar-input` | `Input` |
| `SidebarHeader` | `sidebar-header` | `div` |
| `SidebarFooter` | `sidebar-footer` | `div` |
| `SidebarSeparator` | `sidebar-separator` | `Separator` |
| `SidebarContent` | `sidebar-content` | `div` |
| `SidebarGroup` | `sidebar-group` | `div` |
| `SidebarGroupLabel` | `sidebar-group-label` | `div` |
| `SidebarGroupAction` | `sidebar-group-action` | `button` |
| `SidebarGroupContent` | `sidebar-group-content` | `div` |
| `SidebarMenu` | `sidebar-menu` | `ul` |
| `SidebarMenuItem` | `sidebar-menu-item` | `li` |
| `SidebarMenuButton` | `sidebar-menu-button` | `button` |
| `SidebarMenuAction` | `sidebar-menu-action` | `button` |
| `SidebarMenuBadge` | `sidebar-menu-badge` | `div` |
| `SidebarMenuSkeleton` | `sidebar-menu-skeleton` | `div` |
| `SidebarMenuSub` | `sidebar-menu-sub` | `ul` |
| `SidebarMenuSubItem` | `sidebar-menu-sub-item` | `li` |
| `SidebarMenuSubButton` | `sidebar-menu-sub-button` | `a` |

## Variants

`variant` (from `sidebarMenuButtonVariants`, default `default`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `hover:bg-sidebar-accent hover:text-sidebar-accent-foreground` | colour `sidebar-accent`, colour `sidebar-accent-foreground` |
| `outline` | `bg-background shadow-[0_0_0_1px_var(--sidebar-border)] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:shadow-[0_0_0_1px_var(--sidebar-accent)]` | colour `background`, colour `sidebar-accent`, colour `sidebar-accent-foreground` |

`size` (from `sidebarMenuButtonVariants`, default `default`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `h-8 text-sm` | type size `sm` |
| `sm` | `h-7 text-xs` | type size `xs` |
| `lg` | `h-12 text-sm group-data-[collapsible=icon]:p-0!` | type size `sm` |

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `sidebar-rail` | hover | `hover:after:bg-sidebar-border` |
| `sidebar-group-label` | focus-visible | `focus-visible:ring-2` |
| `sidebar-group-action` | hover | `hover:bg-sidebar-accent hover:text-sidebar-accent-foreground` |
| `sidebar-group-action` | focus-visible | `focus-visible:ring-2` |
| `sidebar-menu-item` | hover | `hover:bg-sidebar-accent hover:text-sidebar-accent-foreground` |
| `sidebar-menu-item` | focus-visible | `focus-visible:ring-2` |
| `sidebar-menu-item` | active | `active:bg-sidebar-accent active:text-sidebar-accent-foreground` |
| `sidebar-menu-item` | disabled | `disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50` |
| `sidebar-menu-item` | open | `data-[state=open]:hover:bg-sidebar-accent data-[state=open]:hover:text-sidebar-accent-foreground` |
| `sidebar-menu-button` | hover | `hover:bg-sidebar-accent hover:text-sidebar-accent-foreground` |
| `sidebar-menu-button` | focus-visible | `focus-visible:ring-2` |
| `sidebar-menu-button` | active | `active:bg-sidebar-accent active:text-sidebar-accent-foreground` |
| `sidebar-menu-button` | disabled | `disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50` |
| `sidebar-menu-button` | open | `data-[state=open]:hover:bg-sidebar-accent data-[state=open]:hover:text-sidebar-accent-foreground` |
| `sidebar-menu-action` | hover | `hover:bg-sidebar-accent hover:text-sidebar-accent-foreground` |
| `sidebar-menu-action` | focus-visible | `focus-visible:ring-2` |
| `sidebar-menu-sub-button` | hover | `hover:bg-sidebar-accent hover:text-sidebar-accent-foreground` |
| `sidebar-menu-sub-button` | focus-visible | `focus-visible:ring-2` |
| `sidebar-menu-sub-button` | active | `active:bg-sidebar-accent active:text-sidebar-accent-foreground` |
| `sidebar-menu-sub-button` | disabled | `disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `sidebar-wrapper` | colour `sidebar` |
| `sidebar` | colour `sidebar`, colour `sidebar-foreground`, radius `lg`, colour `sidebar-border`, shadow `sm` |
| `sidebar-trigger` | none |
| `sidebar-rail` | colour `sidebar-border` |
| `sidebar-inset` | colour `background` |
| `sidebar-input` | colour `background`, shadow `none` |
| `sidebar-header` | none |
| `sidebar-footer` | none |
| `sidebar-separator` | colour `sidebar-border` |
| `sidebar-content` | none |
| `sidebar-group` | none |
| `sidebar-group-label` | radius `md`, type size `xs`, font weight `medium`, colour `sidebar-foreground`, colour `sidebar-ring` |
| `sidebar-group-action` | radius `md`, colour `sidebar-foreground`, colour `sidebar-ring`, colour `sidebar-accent`, colour `sidebar-accent-foreground` |
| `sidebar-group-content` | type size `sm` |
| `sidebar-menu` | none |
| `sidebar-menu-item` | radius `md`, type size `sm`, colour `sidebar-ring`, colour `sidebar-accent`, colour `sidebar-accent-foreground`, font weight `medium` |
| `sidebar-menu-button` | radius `md`, type size `sm`, colour `sidebar-ring`, colour `sidebar-accent`, colour `sidebar-accent-foreground`, font weight `medium`, colour `background`, type size `xs` |
| `sidebar-menu-action` | radius `md`, colour `sidebar-foreground`, colour `sidebar-ring`, colour `sidebar-accent-foreground`, colour `sidebar-accent` |
| `sidebar-menu-badge` | radius `md`, type size `xs`, font weight `medium`, colour `sidebar-foreground` |
| `sidebar-menu-skeleton` | radius `md` |
| `sidebar-menu-sub` | colour `sidebar-border` |
| `sidebar-menu-sub-item` | none |
| `sidebar-menu-sub-button` | radius `md`, colour `sidebar-foreground`, colour `sidebar-ring`, colour `sidebar-accent`, colour `sidebar-accent-foreground` |

## Figma

`Sidebar` in the starter's Figma file, where it has one.

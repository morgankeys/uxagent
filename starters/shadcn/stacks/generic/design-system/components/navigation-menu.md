# Navigation Menu

Written from shadcn/ui's `navigation-menu` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `NavigationMenu` | `navigation-menu` | `NavigationMenuPrimitive.Root` |
| `NavigationMenuList` | `navigation-menu-list` | `NavigationMenuPrimitive.List` |
| `NavigationMenuItem` | `navigation-menu-item` | `NavigationMenuPrimitive.Item` |
| `NavigationMenuTrigger` | `navigation-menu-trigger` | `NavigationMenuPrimitive.Trigger` |
| `NavigationMenuContent` | `navigation-menu-content` | `NavigationMenuPrimitive.Content` |
| `NavigationMenuViewport` | `navigation-menu-viewport` | `NavigationMenuPrimitive.Viewport` |
| `NavigationMenuLink` | `navigation-menu-link` | `NavigationMenuPrimitive.Link` |
| `NavigationMenuIndicator` | `navigation-menu-indicator` | `NavigationMenuPrimitive.Indicator` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `navigation-menu-item` | hover | `hover:bg-accent hover:text-accent-foreground` |
| `navigation-menu-item` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `navigation-menu-item` | focus-visible | `focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1` |
| `navigation-menu-item` | disabled | `disabled:pointer-events-none disabled:opacity-50` |
| `navigation-menu-item` | open | `data-[state=open]:bg-accent/50 data-[state=open]:text-accent-foreground data-[state=open]:hover:bg-accent data-[state=open]:focus:bg-accent` |
| `navigation-menu-trigger` | hover | `hover:bg-accent hover:text-accent-foreground` |
| `navigation-menu-trigger` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `navigation-menu-trigger` | focus-visible | `focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1` |
| `navigation-menu-trigger` | disabled | `disabled:pointer-events-none disabled:opacity-50` |
| `navigation-menu-trigger` | open | `data-[state=open]:bg-accent/50 data-[state=open]:text-accent-foreground data-[state=open]:hover:bg-accent data-[state=open]:focus:bg-accent` |
| `navigation-menu-viewport` | closed | `data-[state=closed]:animate-out data-[state=closed]:zoom-out-95` |
| `navigation-menu-viewport` | open | `data-[state=open]:animate-in data-[state=open]:zoom-in-90` |
| `navigation-menu-link` | hover | `hover:bg-accent hover:text-accent-foreground` |
| `navigation-menu-link` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `navigation-menu-link` | focus-visible | `focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-1` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `navigation-menu` | none |
| `navigation-menu-list` | none |
| `navigation-menu-item` | radius `md`, colour `background`, type size `sm`, font weight `medium`, colour `accent`, colour `accent-foreground`, colour `ring` |
| `navigation-menu-trigger` | radius `md`, colour `background`, type size `sm`, font weight `medium`, colour `accent`, colour `accent-foreground`, colour `ring` |
| `navigation-menu-content` | none |
| `navigation-menu-viewport` | radius `md`, colour `popover`, colour `popover-foreground`, shadow `sm` |
| `navigation-menu-link` | radius `sm`, type size `sm`, colour `accent`, colour `accent-foreground`, colour `ring`, colour `muted-foreground` |
| `navigation-menu-indicator` | radius `sm`, colour `border`, shadow `md` |

## Figma

`Navigation Menu` in the starter's Figma file, where it has one.

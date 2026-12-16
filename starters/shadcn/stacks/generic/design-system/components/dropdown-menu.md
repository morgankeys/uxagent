# Dropdown Menu

Written from shadcn/ui's `dropdown-menu` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `DropdownMenu` | `dropdown-menu` | `DropdownMenuPrimitive.Root` |
| `DropdownMenuPortal` | `dropdown-menu-portal` | `DropdownMenuPrimitive.Portal` |
| `DropdownMenuTrigger` | `dropdown-menu-trigger` | `DropdownMenuPrimitive.Trigger` |
| `DropdownMenuContent` | `dropdown-menu-content` | `DropdownMenuPrimitive.Content` |
| `DropdownMenuGroup` | `dropdown-menu-group` | `DropdownMenuPrimitive.Group` |
| `DropdownMenuItem` | `dropdown-menu-item` | `DropdownMenuPrimitive.Item` |
| `DropdownMenuCheckboxItem` | `dropdown-menu-checkbox-item` | `DropdownMenuPrimitive.CheckboxItem` |
| `DropdownMenuRadioGroup` | `dropdown-menu-radio-group` | `DropdownMenuPrimitive.RadioGroup` |
| `DropdownMenuRadioItem` | `dropdown-menu-radio-item` | `DropdownMenuPrimitive.RadioItem` |
| `DropdownMenuLabel` | `dropdown-menu-label` | `DropdownMenuPrimitive.Label` |
| `DropdownMenuSeparator` | `dropdown-menu-separator` | `DropdownMenuPrimitive.Separator` |
| `DropdownMenuShortcut` | `dropdown-menu-shortcut` | `span` |
| `DropdownMenuSub` | `dropdown-menu-sub` | `DropdownMenuPrimitive.Sub` |
| `DropdownMenuSubTrigger` | `dropdown-menu-sub-trigger` | `DropdownMenuPrimitive.SubTrigger` |
| `DropdownMenuSubContent` | `dropdown-menu-sub-content` | `DropdownMenuPrimitive.SubContent` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `dropdown-menu-content` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95` |
| `dropdown-menu-content` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95` |
| `dropdown-menu-item` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `dropdown-menu-item` | disabled | `data-[disabled]:pointer-events-none data-[disabled]:opacity-50` |
| `dropdown-menu-item` | dark | `dark:data-[variant=destructive]:focus:bg-destructive/20` |
| `dropdown-menu-checkbox-item` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `dropdown-menu-checkbox-item` | disabled | `data-[disabled]:pointer-events-none data-[disabled]:opacity-50` |
| `dropdown-menu-radio-item` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `dropdown-menu-radio-item` | disabled | `data-[disabled]:pointer-events-none data-[disabled]:opacity-50` |
| `dropdown-menu-sub-trigger` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `dropdown-menu-sub-trigger` | open | `data-[state=open]:bg-accent data-[state=open]:text-accent-foreground` |
| `dropdown-menu-sub-content` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95` |
| `dropdown-menu-sub-content` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `dropdown-menu` | none |
| `dropdown-menu-portal` | none |
| `dropdown-menu-trigger` | none |
| `dropdown-menu-content` | radius `md`, colour `popover`, colour `popover-foreground`, shadow `md` |
| `dropdown-menu-group` | none |
| `dropdown-menu-item` | radius `sm`, type size `sm`, colour `accent`, colour `accent-foreground`, colour `destructive`, colour `muted-foreground` |
| `dropdown-menu-checkbox-item` | radius `sm`, type size `sm`, colour `accent`, colour `accent-foreground` |
| `dropdown-menu-radio-group` | none |
| `dropdown-menu-radio-item` | radius `sm`, type size `sm`, colour `accent`, colour `accent-foreground` |
| `dropdown-menu-label` | type size `sm`, font weight `medium` |
| `dropdown-menu-separator` | colour `border` |
| `dropdown-menu-shortcut` | type size `xs`, colour `muted-foreground` |
| `dropdown-menu-sub` | none |
| `dropdown-menu-sub-trigger` | radius `sm`, type size `sm`, colour `accent`, colour `accent-foreground`, colour `muted-foreground` |
| `dropdown-menu-sub-content` | radius `md`, colour `popover`, colour `popover-foreground`, shadow `lg` |

## Figma

`Dropdown Menu` in the starter's Figma file, where it has one.

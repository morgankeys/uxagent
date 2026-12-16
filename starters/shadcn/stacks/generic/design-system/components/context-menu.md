# Context Menu

Written from shadcn/ui's `context-menu` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `ContextMenu` | `context-menu` | `ContextMenuPrimitive.Root` |
| `ContextMenuTrigger` | `context-menu-trigger` | `ContextMenuPrimitive.Trigger` |
| `ContextMenuGroup` | `context-menu-group` | `ContextMenuPrimitive.Group` |
| `ContextMenuPortal` | `context-menu-portal` | `ContextMenuPrimitive.Portal` |
| `ContextMenuSub` | `context-menu-sub` | `ContextMenuPrimitive.Sub` |
| `ContextMenuRadioGroup` | `context-menu-radio-group` | `ContextMenuPrimitive.RadioGroup` |
| `ContextMenuSubTrigger` | `context-menu-sub-trigger` | `ContextMenuPrimitive.SubTrigger` |
| `ContextMenuSubContent` | `context-menu-sub-content` | `ContextMenuPrimitive.SubContent` |
| `ContextMenuContent` | `context-menu-content` | `ContextMenuPrimitive.Content` |
| `ContextMenuItem` | `context-menu-item` | `ContextMenuPrimitive.Item` |
| `ContextMenuCheckboxItem` | `context-menu-checkbox-item` | `ContextMenuPrimitive.CheckboxItem` |
| `ContextMenuRadioItem` | `context-menu-radio-item` | `ContextMenuPrimitive.RadioItem` |
| `ContextMenuLabel` | `context-menu-label` | `ContextMenuPrimitive.Label` |
| `ContextMenuSeparator` | `context-menu-separator` | `ContextMenuPrimitive.Separator` |
| `ContextMenuShortcut` | `context-menu-shortcut` | `span` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `context-menu-sub-trigger` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `context-menu-sub-trigger` | open | `data-[state=open]:bg-accent data-[state=open]:text-accent-foreground` |
| `context-menu-sub-content` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95` |
| `context-menu-sub-content` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95` |
| `context-menu-content` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95` |
| `context-menu-content` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95` |
| `context-menu-item` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `context-menu-item` | disabled | `data-[disabled]:pointer-events-none data-[disabled]:opacity-50` |
| `context-menu-item` | dark | `dark:data-[variant=destructive]:focus:bg-destructive/20` |
| `context-menu-checkbox-item` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `context-menu-checkbox-item` | disabled | `data-[disabled]:pointer-events-none data-[disabled]:opacity-50` |
| `context-menu-radio-item` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `context-menu-radio-item` | disabled | `data-[disabled]:pointer-events-none data-[disabled]:opacity-50` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `context-menu` | none |
| `context-menu-trigger` | none |
| `context-menu-group` | none |
| `context-menu-portal` | none |
| `context-menu-sub` | none |
| `context-menu-radio-group` | none |
| `context-menu-sub-trigger` | radius `sm`, type size `sm`, colour `accent`, colour `accent-foreground`, colour `muted-foreground` |
| `context-menu-sub-content` | radius `md`, colour `popover`, colour `popover-foreground`, shadow `lg` |
| `context-menu-content` | radius `md`, colour `popover`, colour `popover-foreground`, shadow `md` |
| `context-menu-item` | radius `sm`, type size `sm`, colour `accent`, colour `accent-foreground`, colour `destructive`, colour `muted-foreground` |
| `context-menu-checkbox-item` | radius `sm`, type size `sm`, colour `accent`, colour `accent-foreground` |
| `context-menu-radio-item` | radius `sm`, type size `sm`, colour `accent`, colour `accent-foreground` |
| `context-menu-label` | type size `sm`, font weight `medium`, colour `foreground` |
| `context-menu-separator` | colour `border` |
| `context-menu-shortcut` | type size `xs`, colour `muted-foreground` |

## Figma

`Context Menu` in the starter's Figma file, where it has one.

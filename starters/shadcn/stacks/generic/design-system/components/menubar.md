# Menubar

Written from shadcn/ui's `menubar` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Menubar` | `menubar` | `MenubarPrimitive.Root` |
| `MenubarMenu` | `menubar-menu` | `MenubarPrimitive.Menu` |
| `MenubarGroup` | `menubar-group` | `MenubarPrimitive.Group` |
| `MenubarPortal` | `menubar-portal` | `MenubarPrimitive.Portal` |
| `MenubarRadioGroup` | `menubar-radio-group` | `MenubarPrimitive.RadioGroup` |
| `MenubarTrigger` | `menubar-trigger` | `MenubarPrimitive.Trigger` |
| `MenubarContent` | `menubar-content` | `MenubarPrimitive.Content` |
| `MenubarItem` | `menubar-item` | `MenubarPrimitive.Item` |
| `MenubarCheckboxItem` | `menubar-checkbox-item` | `MenubarPrimitive.CheckboxItem` |
| `MenubarRadioItem` | `menubar-radio-item` | `MenubarPrimitive.RadioItem` |
| `MenubarLabel` | `menubar-label` | `MenubarPrimitive.Label` |
| `MenubarSeparator` | `menubar-separator` | `MenubarPrimitive.Separator` |
| `MenubarShortcut` | `menubar-shortcut` | `span` |
| `MenubarSub` | `menubar-sub` | `MenubarPrimitive.Sub` |
| `MenubarSubTrigger` | `menubar-sub-trigger` | `MenubarPrimitive.SubTrigger` |
| `MenubarSubContent` | `menubar-sub-content` | `MenubarPrimitive.SubContent` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `menubar-trigger` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `menubar-trigger` | open | `data-[state=open]:bg-accent data-[state=open]:text-accent-foreground` |
| `menubar-content` | closed | `data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95` |
| `menubar-content` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95` |
| `menubar-item` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `menubar-item` | disabled | `data-[disabled]:pointer-events-none data-[disabled]:opacity-50` |
| `menubar-item` | dark | `dark:data-[variant=destructive]:focus:bg-destructive/20` |
| `menubar-checkbox-item` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `menubar-checkbox-item` | disabled | `data-[disabled]:pointer-events-none data-[disabled]:opacity-50` |
| `menubar-radio-item` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `menubar-radio-item` | disabled | `data-[disabled]:pointer-events-none data-[disabled]:opacity-50` |
| `menubar-sub-trigger` | focus | `focus:bg-accent focus:text-accent-foreground` |
| `menubar-sub-trigger` | open | `data-[state=open]:bg-accent data-[state=open]:text-accent-foreground` |
| `menubar-sub-content` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95` |
| `menubar-sub-content` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `menubar` | radius `md`, colour `background`, shadow `xs` |
| `menubar-menu` | none |
| `menubar-group` | none |
| `menubar-portal` | none |
| `menubar-radio-group` | none |
| `menubar-trigger` | radius `sm`, type size `sm`, font weight `medium`, colour `accent`, colour `accent-foreground` |
| `menubar-content` | radius `md`, colour `popover`, colour `popover-foreground`, shadow `md` |
| `menubar-item` | radius `sm`, type size `sm`, colour `accent`, colour `accent-foreground`, colour `destructive`, colour `muted-foreground` |
| `menubar-checkbox-item` | radius `xs`, type size `sm`, colour `accent`, colour `accent-foreground` |
| `menubar-radio-item` | radius `xs`, type size `sm`, colour `accent`, colour `accent-foreground` |
| `menubar-label` | type size `sm`, font weight `medium` |
| `menubar-separator` | colour `border` |
| `menubar-shortcut` | type size `xs`, colour `muted-foreground` |
| `menubar-sub` | none |
| `menubar-sub-trigger` | radius `sm`, type size `sm`, colour `accent`, colour `accent-foreground` |
| `menubar-sub-content` | radius `md`, colour `popover`, colour `popover-foreground`, shadow `lg` |

## Figma

`Menubar` in the starter's Figma file, where it has one.

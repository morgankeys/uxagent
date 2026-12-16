# Drawer

Written from shadcn/ui's `drawer` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Drawer` | `drawer` | `DrawerPrimitive.Root` |
| `DrawerTrigger` | `drawer-trigger` | `DrawerPrimitive.Trigger` |
| `DrawerPortal` | `drawer-portal` | `DrawerPrimitive.Portal` |
| `DrawerClose` | `drawer-close` | `DrawerPrimitive.Close` |
| `DrawerOverlay` | `drawer-overlay` | `DrawerPrimitive.Overlay` |
| `DrawerContent` | `drawer-portal` | `DrawerPrimitive.Content` |
| `DrawerHeader` | `drawer-header` | `div` |
| `DrawerFooter` | `drawer-footer` | `div` |
| `DrawerTitle` | `drawer-title` | `DrawerPrimitive.Title` |
| `DrawerDescription` | `drawer-description` | `DrawerPrimitive.Description` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `drawer-overlay` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0` |
| `drawer-overlay` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `drawer` | none |
| `drawer-trigger` | none |
| `drawer-portal` | none |
| `drawer-close` | none |
| `drawer-overlay` | none |
| `drawer-portal` | colour `background`, radius `full`, colour `muted` |
| `drawer-header` | none |
| `drawer-footer` | none |
| `drawer-title` | font weight `semibold`, colour `foreground` |
| `drawer-description` | type size `sm`, colour `muted-foreground` |

## Figma

`Drawer` in the starter's Figma file, where it has one.

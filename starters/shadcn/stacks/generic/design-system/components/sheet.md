# Sheet

Written from shadcn/ui's `sheet` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Sheet` | `sheet` | `SheetPrimitive.Root` |
| `SheetTrigger` | `sheet-trigger` | `SheetPrimitive.Trigger` |
| `SheetClose` | `sheet-close` | `SheetPrimitive.Close` |
| `SheetPortal` | `sheet-portal` | `SheetPrimitive.Portal` |
| `SheetOverlay` | `sheet-overlay` | `SheetPrimitive.Overlay` |
| `SheetContent` | `sheet-content` | `SheetPrimitive.Content` |
| `SheetHeader` | `sheet-header` | `div` |
| `SheetFooter` | `sheet-footer` | `div` |
| `SheetTitle` | `sheet-title` | `SheetPrimitive.Title` |
| `SheetDescription` | `sheet-description` | `SheetPrimitive.Description` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `sheet-overlay` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0` |
| `sheet-overlay` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0` |
| `sheet-content` | closed | `data-[state=closed]:animate-out data-[state=closed]:duration-300` |
| `sheet-content` | open | `data-[state=open]:animate-in data-[state=open]:duration-500 data-[state=open]:bg-secondary` |
| `sheet-content` | hover | `hover:opacity-100` |
| `sheet-content` | focus | `focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden` |
| `sheet-content` | disabled | `disabled:pointer-events-none` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `sheet` | none |
| `sheet-trigger` | none |
| `sheet-close` | none |
| `sheet-portal` | none |
| `sheet-overlay` | none |
| `sheet-content` | colour `background`, shadow `lg`, radius `xs`, colour `ring`, colour `secondary` |
| `sheet-header` | none |
| `sheet-footer` | none |
| `sheet-title` | font weight `semibold`, colour `foreground` |
| `sheet-description` | type size `sm`, colour `muted-foreground` |

## Figma

`Sheet` in the starter's Figma file, where it has one.

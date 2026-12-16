# Alert Dialog

Written from shadcn/ui's `alert-dialog` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `AlertDialog` | `alert-dialog` | `AlertDialogPrimitive.Root` |
| `AlertDialogTrigger` | `alert-dialog-trigger` | `AlertDialogPrimitive.Trigger` |
| `AlertDialogPortal` | `alert-dialog-portal` | `AlertDialogPrimitive.Portal` |
| `AlertDialogOverlay` | `alert-dialog-overlay` | `AlertDialogPrimitive.Overlay` |
| `AlertDialogContent` | `alert-dialog-content` | `AlertDialogPrimitive.Content` |
| `AlertDialogHeader` | `alert-dialog-header` | `div` |
| `AlertDialogFooter` | `alert-dialog-footer` | `div` |
| `AlertDialogTitle` | `alert-dialog-title` | `AlertDialogPrimitive.Title` |
| `AlertDialogDescription` | `alert-dialog-description` | `AlertDialogPrimitive.Description` |
| `AlertDialogMedia` | `alert-dialog-media` | `div` |
| `AlertDialogAction` | `alert-dialog-action` | `AlertDialogPrimitive.Action` |
| `AlertDialogCancel` | `alert-dialog-cancel` | `AlertDialogPrimitive.Cancel` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `alert-dialog-overlay` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0` |
| `alert-dialog-overlay` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0` |
| `alert-dialog-content` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95` |
| `alert-dialog-content` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `alert-dialog` | none |
| `alert-dialog-trigger` | none |
| `alert-dialog-portal` | none |
| `alert-dialog-overlay` | none |
| `alert-dialog-content` | radius `lg`, colour `background`, shadow `lg` |
| `alert-dialog-header` | none |
| `alert-dialog-footer` | none |
| `alert-dialog-title` | type size `lg`, font weight `semibold` |
| `alert-dialog-description` | type size `sm`, colour `muted-foreground` |
| `alert-dialog-media` | radius `md`, colour `muted` |
| `alert-dialog-action` | none |
| `alert-dialog-cancel` | none |

## Figma

`Alert Dialog` in the starter's Figma file, where it has one.

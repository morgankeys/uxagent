# Dialog

Written from shadcn/ui's `dialog` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Dialog` | `dialog` | `DialogPrimitive.Root` |
| `DialogTrigger` | `dialog-trigger` | `DialogPrimitive.Trigger` |
| `DialogPortal` | `dialog-portal` | `DialogPrimitive.Portal` |
| `DialogClose` | `dialog-close` | `DialogPrimitive.Close` |
| `DialogOverlay` | `dialog-overlay` | `DialogPrimitive.Overlay` |
| `DialogContent` | `dialog-portal` | `DialogPrimitive.Content` |
| `DialogHeader` | `dialog-header` | `div` |
| `DialogFooter` | `dialog-footer` | `div` |
| `DialogTitle` | `dialog-title` | `DialogPrimitive.Title` |
| `DialogDescription` | `dialog-description` | `DialogPrimitive.Description` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `dialog-overlay` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0` |
| `dialog-overlay` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0` |
| `dialog-portal` | closed | `data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95` |
| `dialog-portal` | open | `data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=open]:bg-accent data-[state=open]:text-muted-foreground` |
| `dialog-portal` | hover | `hover:opacity-100` |
| `dialog-portal` | focus | `focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:outline-hidden` |
| `dialog-portal` | disabled | `disabled:pointer-events-none` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `dialog` | none |
| `dialog-trigger` | none |
| `dialog-portal` | none |
| `dialog-close` | none |
| `dialog-overlay` | none |
| `dialog-portal` | radius `lg`, colour `background`, shadow `lg`, radius `xs`, colour `ring`, colour `accent`, colour `muted-foreground` |
| `dialog-header` | none |
| `dialog-footer` | none |
| `dialog-title` | type size `lg`, font weight `semibold` |
| `dialog-description` | type size `sm`, colour `muted-foreground` |

## Figma

`Dialog` in the starter's Figma file, where it has one.

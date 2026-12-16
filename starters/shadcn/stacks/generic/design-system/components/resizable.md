# Resizable

Written from shadcn/ui's `resizable` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `ResizablePanelGroup` | `resizable-panel-group` |  |
| `ResizablePanel` | `resizable-panel` |  |
| `ResizableHandle` | `resizable-handle` |  |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `resizable-handle` | focus-visible | `focus-visible:ring-1 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:outline-hidden` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `resizable-panel-group` | none |
| `resizable-panel` | none |
| `resizable-handle` | colour `border`, colour `ring`, radius `xs` |

## Figma

`Resizable` in the starter's Figma file, where it has one.

# Message Scroller

Written from shadcn/ui's `message-scroller` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `MessageScroller` | `message-scroller` | `MessageScrollerPrimitive.Root` |
| `MessageScrollerViewport` | `message-scroller-viewport` | `MessageScrollerPrimitive.Viewport` |
| `MessageScrollerContent` | `message-scroller-content` | `MessageScrollerPrimitive.Content` |
| `MessageScrollerItem` | `message-scroller-item` | `MessageScrollerPrimitive.Item` |
| `MessageScrollerButton` | `message-scroller-button` | `MessageScrollerPrimitive.Button` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `message-scroller-button` | hover | `hover:bg-muted hover:text-foreground` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `message-scroller` | none |
| `message-scroller-viewport` | none |
| `message-scroller-content` | none |
| `message-scroller-item` | none |
| `message-scroller-button` | colour `border`, colour `background`, colour `foreground`, colour `muted` |

## Figma

`Message Scroller` in the starter's Figma file, where it has one.

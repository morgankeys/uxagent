# Message

Written from shadcn/ui's `message` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `MessageGroup` | `message-group` | `div` |
| `Message` | `message` | `div` |
| `MessageAvatar` | `message-avatar` | `div` |
| `MessageContent` | `message-content` | `div` |
| `MessageHeader` | `message-header` | `div` |
| `MessageFooter` | `message-footer` | `div` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

No state of its own.

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `message-group` | none |
| `message` | type size `sm` |
| `message-avatar` | radius `full`, colour `muted` |
| `message-content` | none |
| `message-header` | type size `xs`, font weight `medium`, colour `muted-foreground` |
| `message-footer` | type size `xs`, font weight `medium`, colour `muted-foreground` |

## Figma

`Message` in the starter's Figma file, where it has one.

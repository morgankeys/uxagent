# Avatar

Written from shadcn/ui's `avatar` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Avatar` | `avatar` | `AvatarPrimitive.Root` |
| `AvatarImage` | `avatar-image` | `AvatarPrimitive.Image` |
| `AvatarFallback` | `avatar-fallback` | `AvatarPrimitive.Fallback` |
| `AvatarBadge` | `avatar-badge` | `span` |
| `AvatarGroup` | `avatar-group` | `div` |
| `AvatarGroupCount` | `avatar-group-count` | `div` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

No state of its own.

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `avatar` | radius `full` |
| `avatar-image` | none |
| `avatar-fallback` | radius `full`, colour `muted`, type size `sm`, colour `muted-foreground`, type size `xs` |
| `avatar-badge` | radius `full`, colour `primary`, colour `primary-foreground`, colour `background` |
| `avatar-group` | colour `background` |
| `avatar-group-count` | radius `full`, colour `muted`, type size `sm`, colour `muted-foreground`, colour `background` |

## Figma

`Avatar` in the starter's Figma file, where it has one.

# Attachment

Written from shadcn/ui's `attachment` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Attachment` | `attachment` | `div` |
| `AttachmentMedia` | `attachment-media` | `div` |
| `AttachmentContent` | `attachment-content` | `div` |
| `AttachmentTitle` | `attachment-title` | `span` |
| `AttachmentDescription` | `attachment-description` | `span` |
| `AttachmentActions` | `attachment-actions` | `div` |
| `AttachmentAction` | `attachment-action` | `Button` |
| `AttachmentTrigger` | `attachment-trigger` | `button` |
| `AttachmentGroup` | `attachment-group` | `div` |

## Variants

`size` (from `attachmentVariants`, default `none`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `default` | `gap-2 text-sm has-data-[slot=attachment-content]:px-2.5 has-data-[slot=attachment-content]:py-2 has-data-[slot=attachment-media]:p-2` | type size `sm` |
| `sm` | `gap-2.5 text-xs has-data-[slot=attachment-content]:px-2 has-data-[slot=attachment-content]:py-1.5 has-data-[slot=attachment-media]:p-1.5` | type size `xs` |
| `xs` | `gap-1.5 rounded-lg text-xs has-data-[slot=attachment-content]:px-1.5 has-data-[slot=attachment-content]:py-1 has-data-[slot=attachment-media]:p-1` | radius `lg`, type size `xs` |

`orientation` (from `attachmentVariants`, default `none`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `horizontal` | `min-w-40 items-center` |  |
| `vertical` | `w-24 flex-col has-data-[slot=attachment-content]:w-30` |  |

`variant` (from `attachmentMediaVariants`, default `icon`):

| Value | Classes | Tokens |
| --- | --- | --- |
| `icon` | none |  |
| `image` | `opacity-60 group-data-[state=done]/attachment:opacity-100 group-data-[state=idle]/attachment:opacity-100 *:[img]:aspect-square *:[img]:w-full *:[img]:object-cover` |  |

## States

What each state changes, by part, from the classes the part always has.

No state of its own.

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `attachment` | radius `lg`, colour `muted`, colour `foreground`, radius `md`, colour `destructive`, radius `xl`, colour `card`, colour `card-foreground`, colour `ring`, type size `sm`, type size `xs` |
| `attachment-media` | radius `lg`, colour `muted`, colour `foreground`, radius `md`, colour `destructive` |
| `attachment-content` | none |
| `attachment-title` | font weight `medium` |
| `attachment-description` | type size `xs`, colour `muted-foreground`, colour `destructive` |
| `attachment-actions` | none |
| `attachment-action` | none |
| `attachment-trigger` | none |
| `attachment-group` | none |

## Figma

`Attachment` in the starter's Figma file, where it has one.

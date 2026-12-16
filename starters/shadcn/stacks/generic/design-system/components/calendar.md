# Calendar

Written from shadcn/ui's `calendar` component (new-york-v4) by `refresh-shadcn`. It describes
the component without tying it to a framework, so it can be built in any stack. Class
names are Tailwind's, as shadcn writes them; the tokens they use are listed in words.

## Parts

| Part | Slot | Element or primitive |
| --- | --- | --- |
| `Calendar` | `calendar` | `DayPicker` |

## Variants

None.

## States

What each state changes, by part, from the classes the part always has.

| Part | State | Classes |
| --- | --- | --- |
| `calendar` | selected | `data-[selected=true]:rounded-none aria-selected:text-muted-foreground` |

## Tokens

The tokens each part uses, in any state or variant.

| Part | Tokens |
| --- | --- |
| `calendar` | colour `background`, type size `sm`, font weight `medium`, radius `md`, colour `input`, shadow `xs`, colour `ring`, colour `popover`, font weight `normal`, colour `muted-foreground`, colour `accent`, radius `none`, colour `accent-foreground` |

## Figma

`Calendar` in the starter's Figma file, where it has one.

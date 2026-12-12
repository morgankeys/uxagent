# input group

Built for UXA-21 group 4 (2026-12-12). All values bound.

- Page: Primitives (1:22), section `01 · Actions & inputs` (3146:133).
  - Component set `input group addon` **3184:982** (`align` × `type`, 6 variants).
  - Component set `input group` **3184:1019** (`state`, 4 variants).
- shadcn source: `input-group.tsx` (new-york-v4). Parts: InputGroup, InputGroupAddon
  (`align`), InputGroupButton (`size`), InputGroupText, InputGroupInput,
  InputGroupTextarea. Deps: button, input, textarea.
- Showcase: `Input Group` frame **3184:2140** on Components (new, at -5781, 6000), four
  examples: search icon + "12 results"; "https://" + ".com" text addons; a "Copy" button
  at the end; an info icon at the end.

## input group addon

| Property | Type | Default |
| --- | --- | --- |
| `align` | VARIANT | inline-start, inline-end |
| `type` | VARIANT | icon, text, button |
| `icon` | INSTANCE_SWAP | icon/search (16, `spacing/4`, `muted/muted-foreground`) |
| `text` | TEXT | 12 results (`ui/text-sm-medium`, `muted/muted-foreground`) |

Horizontal, gap `spacing/2`, `py spacing/1_5`; the outer side pads `spacing/3` (pl-3 or
pr-3). The button type holds a `button` ghost / xs instance ("Copy"); its outer padding
is `spacing/1`, close to shadcn's `pl-3` minus `0.45rem` (4.8px).

## input group

| Property | Type | Default |
| --- | --- | --- |
| `state` | VARIANT | default, focus, invalid, disabled |
| `inline-start` | BOOLEAN | true (exposed addon instance, icon) |
| `inline-end` | BOOLEAN | true (exposed addon instance, text) |
| `value` | TEXT | Search... |

```
state=…  COMPONENT  horizontal, spacing/80 × spacing/9, radius-md, fill base/background,
│        1px border/input + shadow/xs (focus: border/ring + focus/ring; invalid:
│        destructive + focus/ring-destructive; disabled: 50% layer opacity), clips
├ inline-start  INSTANCE input group addon (exposed)
├ control  FRAME  horizontal, fill, px spacing/2, py spacing/1
│ └ value  TEXT  ui/text-sm, muted/muted-foreground (the input's placeholder text)
└ inline-end  INSTANCE input group addon (exposed)
```

## Divergences from shadcn

- The control keeps `px-2` when an addon is hidden; shadcn goes back to `px-3`.
- Dark `bg-input/30` is not modelled; the group uses `base/background`, like `input`.
- The `text` property's default is shared by both aligns ("12 results"); set it per
  instance ("https://" in the showcase).
- Swapping the addon icon resets its colour to the icon's own; recolour it to
  `muted/muted-foreground` (done in the showcase).
- Not built: block-start and block-end addons, InputGroupTextarea, `icon-xs`/`icon-sm`
  and `sm` button sizes, kbd addons.

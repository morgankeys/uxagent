# tab item (Primitives)

- Component set: `tab item` **6:205**, page Primitives (1:22). Dashed #9747ff outline, radius 5, no auto layout.
- Used by: `tabs` 6:212 (2 instances) and "tabs and content" (13:492, 2).

## What it is in shadcn

`TabsTrigger`: `inline-flex h-[calc(100%-1px)] flex-1 items-center justify-center gap-1.5
rounded-md border border-transparent px-2 py-1 text-sm font-medium whitespace-nowrap
text-foreground/60`, `hover:text-foreground`, active `bg-background text-foreground shadow-sm`
(dark: `border-input bg-input/30`), `focus-visible:border-ring ring-[3px] ring-ring/50`,
`disabled:opacity-50`, icons `size-4`. Variant `line` (on the list): transparent, active shows a 2px
`bg-foreground` underline (`after:h-0.5 bottom-[-5px]`). Vertical orientation: `w-full justify-start`.

## Variants

| Variant | id | Size |
| --- | --- | --- |
| state=selected | 6:203 | 83x32 |
| state=unselected | 6:204 | 101x32 |

Variant property `state` = selected | unselected. No component properties (no TEXT property for the
label, no icon slot). No nested instances.

## Anatomy

```
state=selected | unselected  COMPONENT HORIZONTAL pad 6/12/6/12 gap 10, hug, radius 3      6:203 | 6:204
   fill #fff (selected) / #fff hidden paint (unselected)
└─ label TEXT hug, subtle-medium 14/20; slate/900 (selected) / slate/700 (unselected)       6:198 | 6:202
```

## Raw values and target tokens

| Node | Layer | Property | Current | Bound today | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 6:205 | tab item (set) | stroke | #9747ff | no | LEAVE | high | Figma component-set outline (#9747ff dashed); leave alone |
| 6:203 | state=selected | fill | #ffffff | no | Theme/base/background | high | data-[state=active]:bg-background (dark: bg-input/30 + border-input) |
| 6:203 | state=selected | effectStyle | none | no | Effect shadow/sm | high | data-[state=active]:shadow-sm; missing |
| 6:203 | state=selected | cornerRadius | 3 | no | Radius/radius-md | high | rounded-md = 8 (Figma 3) |
| 6:203 | state=selected | paddingTop | 6 | no | Spacing/spacing/1 | medium | px-2 py-1; current 12/6 makes trigger 32px tall vs 29px (h-[calc(100%-1px)] inside h-9 list with p-[3px]) |
| 6:203 | state=selected | paddingRight | 12 | no | Spacing/spacing/2 | medium | px-2 py-1; current 12/6 makes trigger 32px tall vs 29px (h-[calc(100%-1px)] inside h-9 list with p-[3px]) |
| 6:203 | state=selected | paddingBottom | 6 | no | Spacing/spacing/1 | medium | px-2 py-1; current 12/6 makes trigger 32px tall vs 29px (h-[calc(100%-1px)] inside h-9 list with p-[3px]) |
| 6:203 | state=selected | paddingLeft | 12 | no | Spacing/spacing/2 | medium | px-2 py-1; current 12/6 makes trigger 32px tall vs 29px (h-[calc(100%-1px)] inside h-9 list with p-[3px]) |
| 6:203 | state=selected | itemSpacing | 10 | no | Spacing/spacing/1_5 | high | gap-1.5 (icon + label) |
| 6:198 | label | fill | #0f172a (style slate/900) | paint style | Theme/base/foreground | high | active text-foreground |
| 6:198 | label | textStyle | subtle-medium | text style | Typography/text style ui/text-sm-medium | high | text-sm font-medium |
| 6:204 | state=unselected | fill | #ffffff (hidden paint) | no | LEAVE | high | inactive trigger is transparent; delete the hidden paint |
| 6:204 | state=unselected | cornerRadius | 3 | no | Radius/radius-md | high | rounded-md = 8 (Figma 3) |
| 6:204 | state=unselected | paddingTop | 6 | no | Spacing/spacing/1 | medium | px-2 py-1; current 12/6 makes trigger 32px tall vs 29px (h-[calc(100%-1px)] inside h-9 list with p-[3px]) |
| 6:204 | state=unselected | paddingRight | 12 | no | Spacing/spacing/2 | medium | px-2 py-1; current 12/6 makes trigger 32px tall vs 29px (h-[calc(100%-1px)] inside h-9 list with p-[3px]) |
| 6:204 | state=unselected | paddingBottom | 6 | no | Spacing/spacing/1 | medium | px-2 py-1; current 12/6 makes trigger 32px tall vs 29px (h-[calc(100%-1px)] inside h-9 list with p-[3px]) |
| 6:204 | state=unselected | paddingLeft | 12 | no | Spacing/spacing/2 | medium | px-2 py-1; current 12/6 makes trigger 32px tall vs 29px (h-[calc(100%-1px)] inside h-9 list with p-[3px]) |
| 6:204 | state=unselected | itemSpacing | 10 | no | Spacing/spacing/1_5 | high | gap-1.5 (icon + label) |
| 6:202 | label | fill | #334155 (style slate/700) | paint style | Theme/base/foreground | medium | inactive is text-foreground/60: bind foreground and set paint opacity 60% (dark: muted-foreground) |
| 6:202 | label | textStyle | subtle-medium | text style | Typography/text style ui/text-sm-medium | high | text-sm font-medium |

20 raw values; confidence: high 11, medium 9. No node in this component is bound to a variable today.

## Divergences from shadcn (new-york-v4)

1. Size: 32px tall with px-12/py-6; shadcn trigger is px-2 py-1, height = list 36 − 2×3 − 1 = 29px, and `flex-1` (equal widths) inside the list.
2. Radius 3 → rounded-md (8). Active state has no `shadow-sm`; no transparent 1px border.
3. Inactive colour slate-700; shadcn is `text-foreground/60` (dark `text-muted-foreground`).
4. Missing states: hover (text-foreground), focus-visible ring, disabled (50%). Missing `line` variant, vertical orientation, icon slot (gap-1.5, size-4), label TEXT property.
5. Unselected variant keeps a hidden white paint; remove it.
6. Names: `state` lower-case vs other sets' `State`; align with shadcn data attribute `state=active|inactive`.

## API after UXA-18 cleanup

`tab item` 6:205: `state` = active (was selected), inactive (was unselected), as Radix `data-state`.

## UXA-21 group 3 (2026-12-12): renamed `tabs trigger`, all variants and states

The set 6:205 is now `tabs trigger` (shadcn's TabsTrigger). The two old variants were kept
(their ids and instances survive) and 18 were added: `variant` default / line ×
`orientation` horizontal / vertical × `state` active, inactive, hover, focus, disabled.
`variant` mirrors the list's variant, because the trigger's look depends on it.

| Property | Type | Default |
| --- | --- | --- |
| `label` | TEXT | Account |
| `show icon` | BOOLEAN | false |
| `icon` | INSTANCE_SWAP | icon 4:5354 (16, `spacing/4`) |

Anatomy: horizontal auto layout, `px spacing/2 py spacing/1`, gap `spacing/1_5`,
`radius-md`, text `ui/text-sm-medium`. Vertical triggers are `spacing/32` wide and
left-aligned (`w-full justify-start`).

| state | default variant | line variant |
| --- | --- | --- |
| active | `base/background` fill, `shadow/sm`, text `base/foreground` | no fill; 2px `base/foreground` indicator 5px below (horizontal) or 4px right (vertical) |
| inactive | text `base/foreground` at 60% paint opacity | same |
| hover | text `base/foreground` | same |
| focus | active look + `border/ring` stroke + `focus/ring` (replaces `shadow/sm`: one effect style per layer) | active look + ring |
| disabled | inactive look at 50% layer opacity | same |

Divergences: in Dark shadcn draws the active trigger `border-input bg-input/30` and the
inactive text `muted-foreground`; the Figma trigger uses one token per paint
(`base/background`, `base/foreground`/60) in both modes. `h-[calc(100%-1px)]` is not
modelled (trigger hugs to 28).

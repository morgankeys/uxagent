# tabs (Primitives)

- Component: `tabs` **6:212** (single COMPONENT, not a set), page Primitives (1:22). 180x42.
- Used by: "tabs and content" (13:492, 1).

## What it is in shadcn

`TabsList` (default variant): `inline-flex w-fit items-center justify-center rounded-lg p-[3px]
text-muted-foreground bg-muted h-9`; `line` variant: `gap-1 bg-transparent rounded-none`. The
`Tabs` root is `flex flex-col gap-2` (list above content); that wrapper is not modelled.

## Properties

No variants, no component properties. Children are two `tab item` instances.

## Anatomy

```
tabs  COMPONENT HORIZONTAL pad 5 gap 0, hug (180x42), radius 6, fill slate/100           6:212
├─ tab item  INSTANCE → tab item/state=selected (6:203)   "Account"   80x32               6:206
└─ tab item  INSTANCE → tab item/state=unselected (6:204) "Password"  90x32               6:208
```

Instance overrides: label characters only (no raw value overrides).

## Raw values and target tokens

| Node | Layer | Property | Current | Bound today | Token | Conf. | Note |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 6:212 | tabs | fill | #f1f5f9 (style slate/100) | paint style | Theme/muted/muted | high | TabsList bg-muted |
| 6:212 | tabs | cornerRadius | 6 | no | Radius/radius-lg | high | rounded-lg = 10 |
| 6:212 | tabs | paddingTop | 5 | no | LEAVE | medium | p-[3px] is an arbitrary value with no spacing token; set 3 raw (known exception) |
| 6:212 | tabs | paddingRight | 5 | no | LEAVE | medium | p-[3px] is an arbitrary value with no spacing token; set 3 raw (known exception) |
| 6:212 | tabs | paddingBottom | 5 | no | LEAVE | medium | p-[3px] is an arbitrary value with no spacing token; set 3 raw (known exception) |
| 6:212 | tabs | paddingLeft | 5 | no | LEAVE | medium | p-[3px] is an arbitrary value with no spacing token; set 3 raw (known exception) |
| 6:212 | tabs | height | 42 | no | Spacing/spacing/9 | high | h-9 = 36 (current hugs to 42) |

7 raw values; confidence: high 3, medium 4. No node in this component is bound to a variable today.

## Divergences from shadcn (new-york-v4)

1. Height 42 (5 + 32 + 5); shadcn h-9 = 36 with p-[3px] and 29px triggers. Padding 5 → 3 (arbitrary 3px; no spacing token, keep raw).
2. Radius 6 → rounded-lg (10).
3. Triggers hug; shadcn triggers are `flex-1` (equal width). The demo's tabs list is `w-full`-ish inside `max-w-sm`; consider triggers FILL.
4. Missing `line` variant, vertical orientation, and the `Tabs` wrapper (list + content, gap-2).
5. Only two items hard-wired; no way to show 3+ tabs without detaching. Consider a slot or a 2/3/4 count variant.

## UXA-21 group 3 (2026-12-12): `tabs list` set

6:212 is now the `variant=default, orientation=horizontal` variant of the set
`tabs list` **3176:991** (instances in "tabs and content" and on the Cover keep working).
Variants: `variant` default / line × `orientation` horizontal / vertical (3176:940,
3176:959, 3176:975). Each holds two `tabs trigger` instances (Account active, Password
inactive) set to the matching variant and orientation.

| | default | line |
| --- | --- | --- |
| fill | `muted/muted` | none |
| radius | `radius-lg` | 0 (`rounded-none`) |
| gap | 0 | `spacing/1` |

Horizontal: height `spacing/9` (h-9), items centred. Vertical: hugs (`h-fit`, flex-col).
Padding is 3px on all sides (`p-[3px]`), left raw: there is no 3px Spacing variable.

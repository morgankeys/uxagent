# button

- Page: Primitives (1:22). Component set: `button` **1:85** (205×964, vertical auto layout, set padding 20, gap 10, dashed #9747ff outline, radius 5).
- shadcn source: `button.tsx` (new-york-v4, cva).
- Component properties: `type` (VARIANT, default `default`), `state` (VARIANT, default `Default`). No TEXT, BOOLEAN or INSTANCE_SWAP properties: the label and the icon cannot be changed from the instance panel.
- Nothing in the set is bound to a variable. Fills use the old slate paint styles (`slate/900`, `slate/700`, `slate/100`, `slate/200`, `red/500`, `red/600`, `white`) on some nodes and raw hex on others.

## Variants (19)

| Variant | id | Size | Notes |
| --- | --- | --- | --- |
| type=default, state=Default | 1:72 | 93×40 | |
| type=primary button, state=hover | 13:903 | 93×40 | Hover of `default`, but under a different `type` value |
| type=destructive, state=Default | 1:86 | 110×40 | |
| type=destructive, state=hover | 13:905 | 110×40 | |
| type=outline, state=Default | 1:73 | 79×40 | |
| type=outline, state=hover | 13:901 | 79×40 | |
| type=subtle, state=Default | 1:88 | 76×40 | = shadcn `secondary` |
| type=subtle, state=hover | 13:907 | 76×40 | |
| type=ghost, state=Default | 1:90 | 73×40 | |
| type=ghost, state=hover | 13:911 | 73×40 | |
| type=link, state=Default | 1:92 | 60×40 | |
| type=link, state=hover | 13:913 | 60×40 | Label has no text style; underline |
| type=with icon, state=Default | 1:94 | 165×40 | icon/mail instance + label |
| type=with icon, state=hover | 13:936 | 165×40 | Icon is a **detached frame** `mail` 13:937, not an instance |
| type=just icon, state=Default | 13:2231 | 32×32 | outline look, icon/plus; hidden label |
| type=just icon, state=hover | 13:2239 | 32×32 | |
| type=just icon circle, state=Default | 13:2247 | 40×40 | radius 96 |
| type=just icon circle, state=hover | 13:2257 | 40×40 | |
| type=loading, state=Default | 1:99 | 110×40 | 50% paint opacity, ellipse spinner; no hover |

Set order on canvas: 1:72, 13:903, 1:86, 13:905, 1:73, 13:901, 1:88, 13:907, 1:90, 13:911, 1:92, 13:913, 1:94, 13:2231, 13:2239, 13:2247, 13:2257, 13:936, 1:99 (the with-icon hover sits after the icon buttons).

Nested instances: `icon/mail` (4:5354) in 1:94 as 13:2244; `icon/plus` (4:5460) in 13:2231/13:2239/13:2247/13:2257 as 13:2236/13:2240/13:2248/13:2258. Icon mains are on the Icons page with raw `#000000` 2px strokes (24 grid); at 16px they render 1.333px. Instance 13:2244 overrides both vector strokes to `#ffffff`.

Used elsewhere in this audit: textarea (8:264, 25:1104 → 1:72), collapsible (13:2262, 13:2282 → 13:2231 with stroke removed). The input set does **not** use it (it has detached button frames).

## Anatomy

Text buttons (default, primary button, destructive, outline, subtle, ghost, link; both states):
```
COMPONENT  H auto layout, hug×hug, pad 8/16/8/16, gap 10, align center/center, radius 6
└ TEXT label  hug, style body-medium (Inter Medium 14/24)  [13:914: no style + UNDERLINE]
```
outline (1:73, 13:901) adds stroke 1 INSIDE.

with icon (1:94; 13:936):
```
COMPONENT  H, pad 8/16/8/16, gap 8, radius 6
├ INSTANCE icon/mail 16×16 (13:2244)  | 13:936: FRAME "mail" 13:937 with VECTOR 13:938, 13:939
└ TEXT label "Login with Email" body-medium
```
just icon (13:2231, 13:2239) / just icon circle (13:2247, 13:2257):
```
COMPONENT  H, pad 8 (circle: 12) all sides, gap 8, radius 6 (circle: 96), stroke 1 INSIDE
├ INSTANCE icon/plus 16×16
└ TEXT "Login with Email" HIDDEN (junk, fixed size 109×24)
```
loading (1:99):
```
COMPONENT  H, pad 8/16/8/16, gap 8, radius 6, fill #0f172a @50% paint opacity
├ GROUP "Group 1" 16×16
│ └ ELLIPSE "loading" 16×16 stroke #ffffff 1 INSIDE (partial arc)
└ TEXT "Loading" body-medium
```

## Figma `type` → shadcn cva

| Figma type | shadcn `variant` | shadcn `size` | Notes |
| --- | --- | --- | --- |
| default / primary button | default | default (h-9 px-4 py-2) | Figma is h-10 (40) because the label uses 24px line height |
| destructive | destructive | default | text is literal `text-white` |
| outline | outline | default | missing `shadow-xs` |
| subtle | secondary | default | rename |
| ghost | ghost | default | |
| link | link | default | Figma colours the text foreground, shadcn `text-primary` |
| with icon | default + leading icon | default (`has-[>svg]:px-3`) | Not a variant: should be an icon slot (BOOLEAN + INSTANCE_SWAP) on every variant |
| just icon | outline | icon-sm (size-8) | No `icon` (size-9) |
| just icon circle | outline | icon-lg (size-10) + `rounded-full` | rounded-full is a className, not a size |
| loading | default, disabled + Spinner | default | Not a variant in shadcn |

shadcn sizes and what exists:

| size | classes | px | In Figma |
| --- | --- | --- | --- |
| default | h-9 px-4 py-2, has-svg px-3 | 36 | approximated at 40 |
| xs | h-6 gap-1 px-2 text-xs, has-svg px-1.5, icons size-3 | 24 | missing |
| sm | h-8 gap-1.5 px-3, has-svg px-2.5 | 32 | missing |
| lg | h-10 px-6, has-svg px-4 | 40 | missing (current 40 height but px-4) |
| icon | size-9 | 36 | missing |
| icon-xs | size-6, icons size-3 | 24 | missing |
| icon-sm | size-8 | 32 | "just icon" |
| icon-lg | size-10 | 40 | "just icon circle" (round) |

Base classes: `inline-flex gap-2 rounded-md text-sm font-medium`, icons `size-4`, `focus-visible:border-ring ring-[3px] ring-ring/50`, `disabled:opacity-50`, `aria-invalid:border-destructive ring-destructive/20`.

## Raw values → tokens

Full per-node list: `button.bindings.json` (240 entries). Summary by role:

| Node(s) | Prop | Current | Bound? | Token | Conf. |
| --- | --- | --- | --- | --- | --- |
| 1:72 | fill | #0f172a | style slate/900 | Theme/primary/primary | high |
| 13:903, 13:936 (hover) | fill | #334155 | style slate/700 | primary/primary @90% paint opacity | high |
| 1:94 | fill | #0f172a | style | primary/primary | high |
| 1:59, 13:904, 1:95, 13:940, 1:103 | text fill | #ffffff | raw | primary/primary-foreground | high |
| 1:86 | fill | #ef4444 | style red/500 | destructive/destructive | high |
| 13:905 | fill | #dc2626 | style red/600 | destructive/destructive @90% | high |
| 1:87, 13:906 | text fill | #ffffff | raw | Tailwind/color/white (shadcn `text-white`) | medium |
| 1:73 | fill | #ffffff | raw | base/background | high |
| 1:73 / 13:901 | stroke | #e2e8f0 | style / raw | border/border | high |
| 13:901, 13:911, 13:2239, 13:2257 | fill | #f1f5f9 | style slate/100 | accent/accent | high |
| 13:902, 13:912 | text fill | #0f172a | raw | accent/accent-foreground | high |
| 1:71, 1:91 | text fill | #0f172a | raw | base/foreground | high |
| 1:88 | fill | #f1f5f9 | style slate/100 | secondary/secondary | high |
| 13:907 | fill | #e2e8f0 | style slate/200 | secondary/secondary @80% | high |
| 1:89, 13:908 | text fill | #0f172a | raw | secondary/secondary-foreground | high |
| 1:93, 13:914 | text fill | #0f172a | raw | primary/primary | high |
| 1:90, 1:92, 13:913 | fill | #ffffff @0% | raw | LEAVE (remove) | high |
| 13:2231, 13:2247 | fill | #ffffff | style white | base/background | high |
| 13:2231/2239/2247/2257 | stroke | #e2e8f0 | style slate/200 | border/border | high |
| all outline-look buttons | effect | none | – | Effect shadow/xs (add) | high |
| text variants, with icon, loading | radius | 6 | raw | Radius/radius-md (8) | high |
| 13:2247, 13:2257 | radius | 96 | raw | Radius/radius-full | high |
| text variants | padding T/B, L/R | 8 / 16 | raw | Spacing/spacing/2 / spacing/4 | high |
| with icon, loading | padding L/R | 16 | raw | Spacing/spacing/3 (has-svg px-3) | medium |
| just icon / circle | padding | 8 / 12 | raw | Spacing/spacing/2 / spacing/3 | high |
| text variants | gap | 10 | raw | Spacing/spacing/2 | medium (no visual effect) |
| with icon, icon, loading | gap | 8 | raw | Spacing/spacing/2 | high |
| all text buttons | height | 40 hug | – | Spacing/spacing/9 (36) | medium |
| just icon / circle | width, height | 32 / 40 | hug | Spacing/spacing/8 / spacing/10 | medium |
| all labels | text style | body-medium (14/24) | style | Typography/text style ui/text-sm-medium | high |
| 13:914 | text style | none (Inter Medium 14/24) | raw | ui/text-sm-medium (+ underline override) | high |
| I13:2244;4:3047/3048 | stroke | #ffffff override | raw | primary/primary-foreground | high |
| 13:938, 13:939 | stroke | #ffffff | raw | primary/primary-foreground | high |
| icon/plus vectors in icon buttons | stroke | #000000 (from main) | raw | base/foreground (bind on the icon main) | medium |
| icon vectors | stroke weight | 1.333 | raw | LEAVE (geometry) | high |
| 1:99 | fill | #0f172a @50% paint | raw | primary/primary at 100% + layer opacity 0.5 | high |
| 1:104 | stroke | #ffffff | raw | primary/primary-foreground | high |
| hidden labels 13:2235, 13:2241, 13:2249, 13:2259 | – | – | – | LEAVE: delete | high |
| 1:85 | stroke #9747ff, radius 5 | | | LEAVE | high |

Typography: switching labels to `ui/text-sm-medium` (20px line height) makes the hugged height 36, which is shadcn's `h-9`. No effects exist anywhere in the set.

## Divergences from shadcn

1. **Variant model is one flat `type` axis.** shadcn has two axes: `variant` (default, destructive, outline, secondary, ghost, link) × `size` (default, xs, sm, lg, icon, icon-xs, icon-sm, icon-lg). Figma mixes variants, sizes (just icon, just icon circle), content (with icon) and state (loading) into `type`. Rebuild as `variant` × `size` × `state`.
2. **default/hover split across two type values**: `type=default` has only `Default`; its hover is `type=primary button, state=hover`. Selecting state=hover on a default button does nothing (no matching variant). Same for `loading` (no hover) and for `with icon` (OK). Set is missing many combinations.
3. **Sizes**: every text button is 40px tall with 14/24 text (old shadcn default). New default is h-9 (36) text-sm/20. xs, sm, lg, icon (size-9), icon-xs are missing.
4. **Radius 6** (old) → radius-md is now 8.
5. **States missing**: focus-visible (border-ring + 3px ring/50, `focus/ring` effect), disabled (opacity 50%), aria-invalid (`focus/ring-destructive` + border-destructive). Hover colours are hard-coded slate shades instead of the token at 90% / 80% opacity.
6. **outline**: no `shadow-xs`. Hover uses slate-100 = accent; OK by role.
7. **subtle** is shadcn `secondary`: rename.
8. **link**: text is foreground, should be `primary`. Hover label lost its text style (raw).
9. **destructive**: red-500 / red-600 (slate-era). Token is `--destructive` (red-600 light, red-400 dark); text is literal white.
10. **with icon**: should be a BOOLEAN `icon left` + INSTANCE_SWAP on every variant, with `px-3` when an icon is present. Hover version uses a **detached** frame `mail` (13:937) instead of an `icon/mail` instance.
11. **just icon / just icon circle**: carry a hidden 109×24 "Login with Email" label (junk). Circle radius 96 instead of full; round icon buttons are not a shadcn size.
12. **loading**: not a shadcn variant; uses 50% paint opacity on the fill (not layer opacity), an ellipse arc instead of the `Spinner`/`Loader2Icon` icon, and a GROUP inside auto layout.
13. **No component properties**: no TEXT property for the label, no icon swap.
14. Slate palette throughout (contract base colour is neutral); bindings fix this.
15. Icon colours depend on raw strokes in the icon mains (`#000000`) plus raw overrides; icons need to be bound (foreground) at the main and overridden per variant.

## API after UXA-18 cleanup

Set `button` 1:85, 15 variants, vertical list ordered by variant (default, destructive, outline, secondary, ghost, link, then size=icon).

| Property | Type | Values |
| --- | --- | --- |
| `variant` | VARIANT | default, destructive, outline, secondary, ghost, link |
| `size` | VARIANT | default, icon (size-9, 36×36; outline only) |
| `state` | VARIANT | default, hover, loading (loading only on variant=default) |
| `icon start` | BOOLEAN | false (default) / true: shows a leading icon in every text variant |
| `icon` | INSTANCE_SWAP | the leading icon (text variants) and the icon of size=icon; default icon/plus |

Old → new: `type=default` / `type=primary button` (hover) → variant=default; `subtle` → secondary (label text "Subtle" → "Secondary"); `just icon` → variant=outline, size=icon (32×40 → 36×36, padding spacing/2_5); `loading` → variant=default, state=loading; `with icon` (1:94, 13:936) deleted, replaced by `icon start` + `icon` (hidden icon instance in each text variant, stroke bound to the label's colour variable); `just icon circle` (13:2247, 13:2257) deleted: `rounded-full` is a className, so it is now the composition example `3132:888` on Primitives (an outline size=icon instance with radius-full). Not yet: sizes xs/sm/lg/icon-xs/icon-sm/icon-lg, focus/disabled/invalid states, a TEXT property for the label, `px-3` when an icon is shown.

## UXA-21 group 3 (2026-12-12): sizes and states

The set (1:85, now 67 variants, laid out as a grid: rows = variant, columns = state and
size; icon sizes below) adds:

| Added | Variants | Values |
| --- | --- | --- |
| `size` xs, sm, lg | all six variants, state default | h `spacing/6` / `8` / `10`; px `spacing/2` / `3` / `6`; gap `spacing/1` / `1_5` / `2`; xs text `ui/text-xs-medium` and icon 12 |
| `size` icon-xs, icon-sm, icon, icon-lg | default, outline, secondary, ghost (outline icon existed) | `spacing/6` / `8` / `9` / `10` square, padding `spacing/1_5` / `2` / `2_5` / `3`, icon 12 / 16 |
| `state` hover at icon-sm | ghost | fill `accent/accent`, icon `accent-foreground` |
| `state` focus | all six, size default | `focus/ring` (destructive: `focus/ring-destructive`); outline also gets a `border/ring` stroke |
| `state` invalid | all six, size default | `focus/ring-destructive`; outline also gets a `destructive` stroke |
| `state` disabled | all six, size default | 50% layer opacity |

shadcn only has a border on `outline`, so `focus-visible:border-ring` and
`aria-invalid:border-destructive` change nothing on the other variants; they get the ring
only. Not modelled: `has-[>svg]` padding (px-3 etc. when an icon is shown), and states on
the non-default sizes. The Button showcase now shows variants, sizes and states.

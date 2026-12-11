# Cover page (2:287)

One frame, `Cover` **13:2144** (1152×700, fill `white` paint style, no auto layout), at
(1871, -568). It is the file thumbnail: brand line, headline, a collage of live component
instances, and a credit footer. Bindings: `cover.bindings.json`.

## Structure

```
Cover  FRAME 1152×700, fill white style   13:2144
└─ Frame 7  vertical, gap 24, 976 wide, at x88 y23   13:2560
   ├─ Frame 7  vertical, gap 12   13:2557
   │  ├─ Frame 7 (hero)  vertical, gap 12   21:1326
   │  │  ├─ Frame 7 (brand)  horizontal, gap 8   21:1328
   │  │  │  ├─ Ellipse 6  24×24 slate/900   21:1327
   │  │  │  └─ "shadcn/ui"  TEXT `large` (Semi Bold 18/28) slate/900   21:1325
   │  │  └─ "Beautifully designed components built with RadixUI and Tailwind CSS"
   │  │       TEXT raw Inter Extra Bold 48/60, -1.2%, slate/900, 976×120   13:2556
   │  └─ Frame 1 (collage)  horizontal, gap 56, 976×424   13:2499
   │     ├─ Frame 7  vertical, gap 44   13:2555
   │     │  ├─ radio group INSTANCE → 13:1679   13:2543
   │     │  └─ popover INSTANCE → 13:888   13:2311
   │     ├─ Frame 1  vertical, gap 53   13:2497
   │     │  ├─ Frame 1  horizontal, gap 37 → switch INSTANCE → state=on 9:337 (13:2480) + button → 1:72 "Continue" (13:2478)
   │     │  ├─ hover card INSTANCE → 4:462   13:2340
   │     │  └─ tabs INSTANCE → 6:212   13:2358
   │     └─ dropdown menu INSTANCE → 4:6588 (224×424)   13:2363
   └─ footer  horizontal, gap 32   21:1145
      ├─ "This figma file was made with love by @skirano"  TEXT, mixed: style `p` (16/28) +
      │   raw Regular 16/24 on "@skirano" (link), slate/400   13:2558
      └─ Frame 7  horizontal, gap 16   21:1149
         ├─ tooltip INSTANCE → 13:896 "Beta", fill override slate/900, text override #fff raw   21:1143
         └─ label INSTANCE → 21:1142 "v1.0.0"   21:1146
```

## Raw values

| Node | Value | Token |
| --- | --- | --- |
| 13:2144 fill | white style | Theme/base/background |
| gaps 24 / 12 / 12 / 8 / 56 / 44 / 32 / 16 | | spacing/6, 3, 3, 2, 14, 11, 8, 4 |
| gaps 53 (13:2497), 37 (13:2498) | off-scale | LEAVE (composition) or round to spacing/12, spacing/9 |
| 21:1327, 21:1325, 13:2556 fills | slate/900 | Theme/base/foreground |
| 21:1325 text | `large` | prose/large |
| 13:2556 text | raw 48/60 ExtraBold -1.2% | no contract style: text/5xl + font-weight/extrabold + -2.5% (or prose/h1) |
| 13:2558 fill / text | slate/400, mixed | muted-foreground / ui/text-base (one style) |
| 21:1143 fill override | slate/900 style | base/foreground (matches the v4 tooltip; reset once the main is fixed) |
| I21:1143;13:894 | #fff raw, raw Medium 14 | base/background, ui/text-xs |

The collage instances carry their mains' raw values (hover card 4:462: raw #e5e7eb stroke
and raw #aeaeae 25% shadow; dropdown menu: slate styles; see their audits).

## What to change for the template

- Replace copy: "Beautifully designed components built with **Radix UI** and Tailwind CSS"
  (current says "RadixUI"); credit the community author and say it is adapted for uxagent
  (keep the attribution, replace the @skirano-only footer or add a second line). Version
  badge "Beta" / "v1.0.0" should read the template version.
- Headline needs a display text style (or prose/h1); bind all colours to Theme so the cover
  previews in Dark mode (add a Dark variant of the cover, or set the frame's variable mode).
- Collage: once the components are rebuilt, re-instance the v4 versions (dark tooltip,
  32×18 switch, etc.). The `label` instance shows its stray checkbox square next to "v1.0.0";
  use a badge component instead. Hover card avatar is a black circle placeholder.
- Gaps 53 and 37 are eyeballed; use auto layout with scale values.

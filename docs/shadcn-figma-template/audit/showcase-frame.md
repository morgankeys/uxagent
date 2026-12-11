# Showcase frame pattern (Components page)

Every top-level frame on the Components page (4:6598) is a documentation showcase built the
same way: a header (title, description, "View docs" button, divider) and below it one
example. This spec describes the pattern once; the per-component specs only cover the
example. Binding map: `showcase-frame.bindings.json` (all 13 frames in this audit batch).

## Frames in this batch

| Frame | Id | Size | Example child | Example spec |
| --- | --- | --- | --- | --- |
| Accordion | 13:1023 | 792×552 | COMPONENT `accordion` 6:237 | accordion.md |
| Alert Dialog | 13:1026 | 792×480 | COMPONENT `alter dialog` 1:78 | alert-dialog.md |
| Aspect Ratio | 13:1611 | 792×688 | RECTANGLE (image) 13:1631 | showcase-aspect-ratio.md |
| Avatar | 13:1051 | 792×340 | INSTANCE `avatar` 13:1603 | showcase-avatar.md |
| Button | 13:1070 | 792×340 | INSTANCE `button` 13:1598 | showcase-button.md |
| Checkbox | 13:1086 | 792×314 | INSTANCE `checkbox` 13:1600 | showcase-checkbox.md |
| Collapsible | 13:1633 | 792×376 | INSTANCE `collapsible` 13:2294 | showcase-collapsible.md |
| command | 55:1102 | 792×620 | COMPONENT `command` 57:1305 | command.md |
| Context Menu | 13:1135 | 792×660 | COMPONENT `context menu` 12:393 | context-menu.md |
| Dialog | 13:1154 | 792×616 | COMPONENT `dialog` 4:329 | dialog.md |
| Dropdown Menu | 13:1236 | 792×724 | COMPONENT `dropdown menu` 4:6588 | dropdown-menu.md |
| Hover Card | 13:1246 | 792×390 | COMPONENT `hover card` 4:462 | hover-card.md |
| Inout (Input) | 13:1256 | 792×392 | INSTANCE `input` 13:1589 | showcase-input.md |

## Header node ids

For every frame except Accordion the header ids are the frame id + 1 … + 8, in this order:
header, title row, text column, title, description, Group 6, button instance, line. The
button label is `I<button id>;1:59`.

| Frame | header | row | column | title | description | group | button | line |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Accordion 13:1023 | 13:1025 | 13:1022 | 13:1021 | 13:981 | 13:1020 | 13:1010 | 13:982 | 13:1024 |
| Alert Dialog 13:1026 | 13:1027 | 13:1028 | 13:1029 | 13:1030 | 13:1031 | 13:1032 | 13:1033 | 13:1034 |
| Aspect Ratio 13:1611 | 13:1612 | 13:1613 | 13:1614 | 13:1615 | 13:1616 | 13:1617 | 13:1618 | 13:1619 |
| Avatar 13:1051 | 13:1052 | 13:1053 | 13:1054 | 13:1055 | 13:1056 | 13:1057 | 13:1058 | 13:1059 |
| Button 13:1070 | 13:1071 | 13:1072 | 13:1073 | 13:1074 | 13:1075 | 13:1076 | 13:1077 | 13:1078 |
| Checkbox 13:1086 | 13:1087 | 13:1088 | 13:1089 | 13:1090 | 13:1091 | 13:1092 | 13:1093 | 13:1094 |
| Collapsible 13:1633 | 13:1634 | 13:1635 | 13:1636 | 13:1637 | 13:1638 | 13:1639 | 13:1640 | 13:1641 |
| command 55:1102 | 55:1103 | 55:1104 | 55:1105 | 55:1106 | 55:1107 | 55:1108 | 55:1109 | 55:1110 |
| Context Menu 13:1135 | 13:1136 | 13:1137 | 13:1138 | 13:1139 | 13:1140 | 13:1141 | 13:1142 | 13:1143 |
| Dialog 13:1154 | 13:1155 | 13:1156 | 13:1157 | 13:1158 | 13:1159 | 13:1160 | 13:1161 | 13:1162 |
| Dropdown Menu 13:1236 | 13:1237 | 13:1238 | 13:1239 | 13:1240 | 13:1241 | 13:1242 | 13:1243 | 13:1244 |
| Hover Card 13:1246 | 13:1247 | 13:1248 | 13:1249 | 13:1250 | 13:1251 | 13:1252 | 13:1253 | 13:1254 |
| Inout 13:1256 | 13:1257 | 13:1258 | 13:1259 | 13:1260 | 13:1261 | 13:1262 | 13:1263 | 13:1264 |

## Anatomy

```
<Frame name>  FRAME  vertical auto layout, hug×hug, pad 32/32/64/32, gap 64, counter-align CENTER, fill #ffffff (raw), no radius/stroke/effect, clip off, width 792
├─ Frame 8 (header)  FRAME  vertical, hug×hug, pad 0, gap 32, counter CENTER, 728 wide
│  ├─ Frame 8 (title row)  FRAME  horizontal, hug×hug, pad 0, gap 45, 725×108 (80 on Hover Card)
│  │  ├─ Frame 8 (text column)  FRAME  vertical, hug×hug, gap 16, 584 wide
│  │  │  ├─ <Title>  TEXT  hug, raw Inter Semi Bold 30/36, letter spacing -0.75%, fill slate/900 style
│  │  │  └─ <Description>  TEXT  fill-width×hug (584), raw Inter Regular 20/28, fill slate/600 style
│  │  └─ Group 6  GROUP  96×40
│  │     └─ button  INSTANCE of button / type=default, state=Default (1:72, Primitives)
│  │        └─ Continue (label)  TEXT  "View docs"  overrides: characters, fontName, fontSize, lineHeight,
│  │           letterSpacing, textDecoration (UNDERLINE), hyperlink, textStyleId (cleared → raw Inter Medium 14/24)
│  │           instance overrides: width/height/primaryAxisSizingMode (fixed 96×40)
│  └─ Line 2  LINE  728 wide, stroke slate/200 style, 1px, center
└─ <example>  (component, instance or image; see the per-component spec)
```

Text content per frame: title = component name ("Input" in the misspelt `Inout` frame);
description = shadcn docs tagline. Collapsible (13:1638) reuses Checkbox's description
verbatim ("A control that allows the user to toggle between checked and not checked.");
shadcn's is "An interactive component which expands/collapses a panel." Dialog and Alert
Dialog share one description, as do Context Menu and Dropdown Menu (the Context Menu one
should read "…triggered by right click").

## Raw values and tokens

| Node | Prop | Current | Bound? | Token | Conf. |
| --- | --- | --- | --- | --- | --- |
| frame | fill | #ffffff | no | Theme/base/background | medium (doc canvas, not a shadcn part; binding makes Dark mode previews work) |
| frame | padding T/R/L | 32 | no | Spacing/spacing/8 | high |
| frame | padding B | 64 | no | Spacing/spacing/16 | high |
| frame | gap | 64 | no | Spacing/spacing/16 | high |
| header | gap | 32 | no | Spacing/spacing/8 | high |
| title row | gap | 45 | no | LEAVE → make row SPACE_BETWEEN, or spacing/12 | low |
| text column | gap | 16 | no | Spacing/spacing/4 | high |
| title | fill | #0f172a | style slate/900 | Theme/base/foreground | high |
| title | text | Inter Semi Bold 30/36, -0.75% | no style | prose/h2 (adds -2.5%) | high |
| description | fill | #475569 | style slate/600 | Theme/muted/muted-foreground | high |
| description | text | Inter Regular 20/28 | no style | prose/lead | high |
| button label | text | Inter Medium 14/24 + underline | style cleared by override | ui/text-sm-medium (reset override) | high |
| button | size | 96×40 fixed | override | LEAVE, reset to hug | high |
| line | stroke | #e2e8f0 | style slate/200 | Theme/border/border | high |
| line | strokeWeight | 1 | — | LEAVE | high |

The button main's own values (fill slate/900, radius 6, padding 8/16, gap 10) belong to
the Primitives button audit; nothing else is overridden.

## Divergences and clean-up

- **Raw type**: title and description use no text style; the "View docs" label had its
  text style detached (overrides on font, size, line height, decoration). Bind title →
  prose/h2, description → prose/lead, reset the label overrides.
- **Underlined "View docs"**: textDecoration override; shadcn docs "View docs"/"API
  reference" buttons are not underlined. Drop it (keep the hyperlink override).
- **Group 6** wraps the button for no reason (GROUP inside auto layout, sizing FF). Unwrap.
- **Fixed button size**: 96×40 width/height override; with the label reset it should hug.
- **Gap 45** in the title row is off-scale; use SPACE_BETWEEN with the row filling 728.
- **Frame widths**: frames hug, so width (792) comes from the header (728 + 2×32).
- **Names**: header layers are all `Frame 8`; the button label layer is `Continue` while
  showing "View docs". Frame names: `Inout` (should be Input), `command` (lowercase, others
  Title Case). Collapsible description copy is duplicated from Checkbox.
- **Trailing newline** in the descriptions of Aspect Ratio (13:1616), Avatar (13:1056),
  Button (13:1075) and command (55:1107): the text box is 56 high for one line, so the
  header is 28px taller than needed. Strip the `\n`.
- The "View docs" button overrides are identical in all 13 frames (3 fields on the
  instance, 11 on the label): the frames are copies of one master.
- **Colours are slate** (old theme): slate-900/600/200. Map by role as above.
- Not variable-bound anywhere: the file has no local variable collections yet.

# Showcase frame pattern, batch 2 (Components page)

Same pattern as `showcase-frame.md` (read that for the anatomy, the raw-value table and
the clean-up list; every value and token is identical). This file lists the 14 frames of
batch 2 and what is specific to them. Binding map: `showcase-frame-2.bindings.json`
(frame + header nodes of all 14 frames, 17 entries each).

## Frames

All frames: vertical auto layout, hug, pad 32/32/64/32, gap 64, counter-align CENTER,
fill #ffffff raw, width 792. Header ids are frame id + 1 … + 8 (header, title row, text
column, title, description, Group 6, button, line); the button label is `I<button>;1:59`.

| Frame | Id | Size | Example child | Spec |
| --- | --- | --- | --- | --- |
| Label | 13:1266 | 792×314 | COMPONENT `label` 21:1142 | label.md |
| Menubar | 13:1276 | 792×534 | COMPONENT `menubar and content` 13:443 | menubar-and-content.md |
| Navigation Menu | 13:1286 | 792×662 | COMPONENT `navigation menu and content` 13:788 | navigation-menu-and-content.md |
| Popover | 13:1296 | 792×565 | COMPONENT `popover` 13:888 | popover.md |
| Progress | 13:1306 | 792×316 | COMPONENT `progress` 13:1649 | progress.md |
| Radio Group | 13:1316 | 792×364 | COMPONENT `radio group` 13:1679 | radio-group.md |
| Scroll Area | 13:1438 | 792×578 | COMPONENT `scroll-area` 20:1084 | scroll-area.md |
| Select | 13:1448 | 792×856 | FRAME `Frame 7` 13:2111 → COMPONENTs `select` 8:302, `select options` 13:2034 | select.md |
| Separator | 13:1458 | 792×390 | COMPONENT `separator` 13:2142 | separator.md |
| Slider | 13:1472 | 792×308 | COMPONENT `slider` 13:2119 | slider.md |
| Switch | 13:1482 | 792×324 | INSTANCE `switch` 13:1577 (→ 9:336) | showcase-switch.md |
| Tabs | 13:1492 | 792×644 | COMPONENT `tabs and content` 13:492 | tabs-and-content.md |
| Text Area | 13:1513 | 792×426 | INSTANCE `textarea` 13:1582 (→ 8:266) | showcase-textarea.md |
| Tooltip | 13:1551 | 792×334 | COMPONENT `tooltip` 13:896 | tooltip.md |

## Header copy

| Frame | Title (id) | Description (id) | Issue |
| --- | --- | --- | --- |
| Label | 13:1270 | 13:1271 "Renders an accessible label associated with controls.\n" | trailing newline (box 56 high for one line) |
| Menubar | 13:1280 | 13:1281 | — |
| Navigation Menu | 13:1290 | 13:1291 "A collection of links for navigating websites.\n" | trailing newline |
| Popover | 13:1300 | 13:1301 "Displays rich content in a portal, triggered by a button.\n" | trailing newline |
| Progress | 13:1310 | 13:1311 | — |
| Radio Group | 13:1320 | 13:1321 | — |
| Scroll Area | 13:1442 | 13:1443 "Visually or semantically separates content.\n" | **wrong copy** (Separator's tagline) + trailing newline. shadcn: "Augments native scroll functionality for custom, cross-browser styling." |
| Select | 13:1452 | 13:1453 | — |
| Separator | 13:1462 | 13:1463 "…content.\n" | trailing newline |
| Slider | 13:1476 | 13:1477 | missing final period |
| Switch | 13:1486 | 13:1487 | — |
| Tabs | 13:1496 | 13:1497 | — |
| Text Area | 13:1517 "Textarea" | 13:1518 | frame named "Text Area", title "Textarea" (shadcn: Textarea) |
| Tooltip | 13:1555 | 13:1556 "…when receives keyboard focus…" | grammar ("when the element receives") |

Same overrides on every "View docs" button as batch 1 (underline, cleared text style,
fixed 96×40). Every header uses slate/900, slate/600 and slate/200 paint styles and raw
type; map as in `showcase-frame.md`.

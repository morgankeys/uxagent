# Typography page (0:1)

One frame, `Typography` **21:1223** (1033×3244, vertical auto layout, pad 32/32/64/32,
gap 64, fill #fff raw), built like a Components showcase. It becomes the text-styles
foundation page. Bindings: `typography-page.bindings.json` (102 entries).

## Structure

```
Typography  FRAME   21:1223
├─ Frame 8 (header, gap 32)  21:1224 → row 21:1225 (gap 0) → column 21:1226 (gap 16):
│    "Typography" raw Semi Bold 30/36 slate/900 (21:1227), "Styles for headings, paragraphs,
│    lists...etc" raw Regular 20/28 slate/600 (21:1228); Group 6 → button "View docs" (21:1230);
│    Line 2 slate/200 (21:1231)
└─ Frame 16 (specimens)  vertical, gap 56   21:1281
   └─ per specimen: FRAME vertical gap 32 → label TEXT (style `h2`, #0f172a raw) + specimen,
      separated by LINE dividers (slate/200, 969 wide)
```

| Section frame | Label | Specimen | Current style | Contract style |
| --- | --- | --- | --- | --- |
| 21:1282 | h1 (21:1283) | "Taxing Laughter: The Joke Tax Chronicles" 21:1284 | h1 48/48 ExtraBold -1.2% | prose/h1 (36/40, -2.5%) |
| 21:1285 | h2 | "The People of the Kingdom" 21:1287 | h2 30/36 -0.75% | prose/h2 |
| 21:1288 | h3 | "The Joke Tax" 21:1290 | h3 24/32 | prose/h3 |
| 21:1291 | h4 | "People stopped telling jokes" 21:1293 | h4 20/28 | prose/h4 |
| 21:1294 | p | 21:1296 | p 16/28 | prose/p |
| 21:1297 | blockquote | Group 1 21:1299 → text 21:1300 + LINE 21:1301 (#e3e3e3 raw, 2 px) | blockquote italic 16/24 | prose/blockquote; rule → border/border, pl-6 |
| 21:1393 | table | `table` COMPONENT 21:1392 (4 rows × 2 `table item` instances, set 21:1363 on Primitives) | table head / table item 16/24 | prose/table-head, prose/table-cell |
| 21:1331 | list | FRAME 21:1341 gap 8 → 3 texts `list`, slate/900 | list 16/24 | prose/list |
| 21:1347 | inline code | `inline code` INSTANCE 21:1345 → 21:1344 (Primitives; pad 3/4, radius 3, slate/100; text `inline code` Menlo Bold 14/20 #000) | inline code | prose/inline-code (mono semibold), bg muted, radius 4 raw |
| 21:1311 | lead | 21:1313 slate/900 | lead 20/28 | prose/lead + muted-foreground |
| 21:1305 | large | 21:1307 #000 | large 18/28 | prose/large |
| 21:1302 | small | "Email address" 21:1304 #000 | small 14/14 | ui/label |
| 21:1308 | subtle | "Enter your email address." 21:1310 slate/500, **raw** 14/20 | (none) | ui/text-sm + muted-foreground (v4 "muted") |

Specimen texts in h1–blockquote use #0f172a **raw** (not the style); list/lead use the
slate/900 style; large/small use #000 raw.

## What to change for the foundation page

- Rename styles to the contract (`prose/*`, `ui/*`), bind them to the Typography variables,
  and show **all 20** text styles: the page has no `ui/text-xs`, `ui/text-xs-medium`,
  `ui/text-sm-medium`, `ui/text-sm-semibold`, `ui/text-base`, `ui/text-base-medium` specimens,
  and none of the body/detail/subtle-medium/p-ui styles that components actually use.
- For each specimen show the style name, size/line height/weight and the CSS (`text-sm
  leading-none font-medium`), and bind specimen colours to Theme (foreground; muted-foreground
  for lead and muted, as in v4 typography).
- h1 goes from 48 to 36 (v4 `text-4xl`); tracking -2.5% on h1–h4 (today -1.2% … -0.5%,
  i.e. -0.6 px absolute values).
- Section labels use the `h2` style itself; give them a smaller doc-label style.
- Blockquote is a GROUP with a LINE: rebuild as a frame with a 2 px left border (border/border) and pl-6.
- List has **no bullets** (v4 `ml-6 list-disc [&>li]:mt-2`): add bullets/indent.
- Table (v4: `w-full`, rows `border-t even:bg-muted`, cells `border px-4 py-2`, head `font-bold`)
  uses a `selected` row state instead of even-row striping.
- Inline code font is Menlo Bold (contract: `font/mono` semibold; Menlo may be missing on
  non-Mac machines), padding 3/4 (`px-[0.3rem] py-[0.2rem]`), radius 3 (4 raw).
- Frame and header fills/strokes are raw/slate: bind as in `showcase-frame.md`.

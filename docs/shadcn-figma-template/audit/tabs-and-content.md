# tabs and content (Components page)

- Component: `tabs and content` **13:492** (single COMPONENT), page Components, in showcase
  frame Tabs 13:1492. 400×344. Also the Cover instances the bare `tabs` (13:2358).
- Primitives it instances: `tabs` 6:212 (→ `tab item` set 6:205: state=selected 6:203,
  state=unselected 6:204) and `tab card` 6:420 (→ `input` set 2:285 variant Size=small,
  State=completed, type=default 6:305 ×2; `button` type=default, state=Default 1:72).
  Specs: `tabs.md`, `tab-item.md`, `tab-card.md`, `input.md`, `button.md`.
- Bindings: `tabs-and-content.bindings.json`.

## shadcn source (`tabs.tsx` + demo)

Tabs `flex flex-col gap-2`. TabsList (cva `variant` default | line): `inline-flex w-fit
items-center justify-center rounded-lg p-[3px] text-muted-foreground h-9`, default `bg-muted`,
line `gap-1 bg-transparent rounded-none`. TabsTrigger `h-[calc(100%-1px)] flex-1 gap-1.5
rounded-md border border-transparent px-2 py-1 text-sm font-medium text-foreground/60`,
hover `text-foreground`, active `bg-background text-foreground shadow-sm` (dark: `border-input
bg-input/30`), line variant active underline `after:h-0.5 bg-foreground`, focus-visible ring,
disabled 50%. v4 demo: Tabs `w-[400px]`, list Account / Password; content is a Card with
CardHeader (CardTitle "Account", CardDescription "Make changes to your account here. Click
save when you're done."), CardContent `grid gap-6` of `grid gap-3` Label+Input (Name, Username),
CardFooter Button "Save changes".

## Anatomy

```
tabs and content  COMPONENT  vertical, hug, gap 8   13:492
├─ tabs  INSTANCE → 6:212  horizontal, pad 5, gap 0, radius 6, fill slate/100, 180×42   13:490
│  ├─ tab item → 6:203 selected "Account"  pad 6/12, radius 3, fill #fff, text subtle-medium slate/900
│  └─ tab item → 6:204 unselected "Password"  pad 6/12, radius 3, no fill, text subtle-medium slate/700
└─ tab card  INSTANCE → 6:420  vertical, pad 25, gap 25, radius 6, fill #fff, stroke slate/200 inside, 400×294   13:491
   └─ Frame 1 (gap 16) → description (subtle, slate/500), Frame 1 (gap 8) → 2 × input (label raw
      Medium 14/20 slate/900 detached, field slate/300, value subtle), button "Save changed" (body-medium)
```

No overrides on 13:490 or 13:491 (only characters inside the Primitives mains).

## Raw values and tokens (composite)

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 13:492 | itemSpacing | 8 | Spacing/spacing/2 | high |
| I6:208;6:202 (main 6:202) | fill | slate/700 | foreground at 60% (dark: muted-foreground) | medium |

Main targets: list fill → muted/muted, radius → radius-lg, height → spacing/9, padding 3
(LEAVE raw); trigger active fill → base/background + shadow/sm, radius-md, pad spacing/1·2,
text ui/text-sm-medium; card → card/card, border/border, radius-xl, spacing/6, shadow/sm.

## Divergences

- List radius 6 (rounded-lg = 10), padding 5 (3), height 42 (36); triggers radius 3, 32 high,
  px-3 py-1.5; active trigger has no shadow-sm; inactive text slate/700 (foreground/60).
- List hugs its triggers; in v4 triggers are `flex-1` and the list width follows Tabs (the demo is 400 wide).
- No `line` variant, no disabled / focus states, no icon-in-trigger example.
- Card: missing CardTitle "Account"; radius 6 (rounded-xl = 14), no shadow-sm, padding 25
  (stroke-compensated 24); field stack gap 8 (gap-6/gap-3).
- Copy typo: button "Save changed" (Save changes). Input labels in the card have detached text styles.
- `tabs and content` is one fixed component; the content panel can't be swapped (consider a slot / instance swap).

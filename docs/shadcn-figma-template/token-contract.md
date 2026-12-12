# shadcn Figma template: token contract

The variable system the shadcn Figma template is built on. Every Figma variable below
has a WEB code syntax equal to the CSS custom property shadcn (Tailwind v4,
new-york-v4 registry) uses, so a Figma variables export builds with
`npx uxagent design-tokens` into the names shadcn components already reference.

Source of truth: `shadcn` registry `new-york-v4` (themes `theme-neutral` etc.), Tailwind
CSS 4.3 `theme.css`, and the shadcn v4 app's `globals.css` for the radius scale.

## Collections

Tiers (UXA-20, documentation only: see [tier-alignment.md](tier-alignment.md)). The tier
is what `tokens.collections.<name>.tier` in `.uxagent/config.json` should say for each
collection.

| Collection | Modes | Variables | Tier | Why |
| --- | --- | --- | --- | --- |
| `Tailwind` | Value | 288 colours | primitive | Mirrors Tailwind v4's palette; only `Theme` aliases it |
| `Spacing` | Value | 29 numbers | primitive | Mirrors Tailwind's 4px spacing scale |
| `Theme` | Light, Dark | 32 colours | semantic | shadcn's colour roles; aliases `Tailwind` |
| `Radius` | Value | 10 numbers | semantic | shadcn's `--radius` scale, not Tailwind's defaults |
| `Typography` | Value | 2 strings, 24 numbers | mixed | `font/sans` and `font/mono` are semantic (the project's fonts); `text/*`, `leading/*` and `font-weight/*` are primitives that mirror Tailwind |

### `Tailwind` (primitives, one mode `Value`, hidden from pickers)

- `color/<palette>/<shade>`: the 22 Tailwind v4 palettes (slate, gray, zinc, neutral,
  stone, red, orange, amber, yellow, lime, green, emerald, teal, cyan, sky, blue, indigo,
  violet, purple, fuchsia, pink, rose) × shades 50, 100 … 900, 950, converted from OKLCH
  to sRGB. Plus `color/white`, `color/black`. WEB: `var(--color-neutral-500)`.
- Scopes: none (primitives are only aliased by `Theme`), except `color/black`, which is
  published with fill scopes for overlays (`bg-black/50`), the one place shadcn uses a
  fixed colour that is right in both modes. Everything else follows the theme, even where
  shadcn's code hardcodes white (decision, 2026-12-11).

### `Theme` (semantic colour, modes `Light` and `Dark`)

Leaf name = CSS name. WEB: `var(--<leaf>)`. Values alias `Tailwind` primitives (base
colour `neutral`, shadcn's default); the few translucent values in Dark are raw.

| Figma path | CSS | Light | Dark | Scopes |
| --- | --- | --- | --- | --- |
| base/background | --background | white | neutral-950 | frame, shape fill |
| base/foreground | --foreground | neutral-950 | neutral-50 | text fill, shape fill (icons) |
| card/card | --card | white | neutral-900 | frame, shape fill |
| card/card-foreground | --card-foreground | neutral-950 | neutral-50 | text, shape fill |
| popover/popover | --popover | white | neutral-900 | frame, shape fill |
| popover/popover-foreground | --popover-foreground | neutral-950 | neutral-50 | text, shape fill |
| primary/primary | --primary | neutral-900 | neutral-200 | frame, shape fill, stroke |
| primary/primary-foreground | --primary-foreground | neutral-50 | neutral-900 | text, shape fill |
| secondary/secondary | --secondary | neutral-100 | neutral-800 | frame, shape fill |
| secondary/secondary-foreground | --secondary-foreground | neutral-900 | neutral-50 | text, shape fill |
| muted/muted | --muted | neutral-100 | neutral-800 | frame, shape fill |
| muted/muted-foreground | --muted-foreground | neutral-500 | neutral-400 | text, shape fill |
| accent/accent | --accent | neutral-100 | neutral-800 | frame, shape fill |
| accent/accent-foreground | --accent-foreground | neutral-900 | neutral-50 | text, shape fill |
| destructive/destructive | --destructive | red-600 | red-400 | all fills, stroke |
| destructive/destructive-foreground | --destructive-foreground | neutral-50 | neutral-50 | text, shape fill |
| border/border | --border | neutral-200 | white 10% | stroke, frame/shape fill (separators) |
| border/input | --input | neutral-200 | white 15% | stroke, frame/shape fill (switch track off) |
| border/ring | --ring | neutral-400 | neutral-500 | stroke, effect |
| chart/chart-1 … chart-5 | --chart-1 … | orange-600, teal-600, cyan-900, amber-400, amber-500 | blue-700, emerald-500, amber-500, purple-500, rose-500 | fills, stroke |
| sidebar/sidebar | --sidebar | neutral-50 | neutral-900 | frame, shape fill |
| sidebar/sidebar-foreground | --sidebar-foreground | neutral-950 | neutral-50 | text, shape fill |
| sidebar/sidebar-primary | --sidebar-primary | neutral-900 | blue-700 | fills |
| sidebar/sidebar-primary-foreground | --sidebar-primary-foreground | neutral-50 | neutral-50 | text, shape fill |
| sidebar/sidebar-accent | --sidebar-accent | neutral-100 | neutral-800 | fills |
| sidebar/sidebar-accent-foreground | --sidebar-accent-foreground | neutral-900 | neutral-50 | text, shape fill |
| sidebar/sidebar-border | --sidebar-border | neutral-200 | white 10% | stroke, fill |
| sidebar/sidebar-ring | --sidebar-ring | neutral-400 | neutral-500 | stroke, effect |

Fixed colours: shadcn's dialog/sheet overlay is `bg-black/50`, not a theme token: bind
it to `Tailwind/color/black` with 50% paint opacity. The destructive button's text and
the slider thumb follow the theme instead of shadcn's hardcoded white: the text binds to
`destructive/destructive-foreground` (defined in shadcn's own docs app; in code the Dark
button is `bg-destructive/60`, which Figma can't model per mode, so Dark contrast looks
lower in Figma than in the browser), and the thumb binds to `base/background` with a
`primary/primary` border, as shadcn's earlier slider did.

### `Radius` (one mode)

| Figma | WEB | px |
| --- | --- | --- |
| radius | var(--radius) | 10 |
| radius-xs | var(--radius-xs) | 2 |
| radius-sm | var(--radius-sm) | 6 |
| radius-md | var(--radius-md) | 8 |
| radius-lg | var(--radius-lg) | 10 |
| radius-xl | var(--radius-xl) | 14 |
| radius-2xl | var(--radius-2xl) | 18 |
| radius-3xl | var(--radius-3xl) | 22 |
| radius-4xl | var(--radius-4xl) | 26 |
| radius-full | var(--radius-full) | 9999 |

Scope: corner radius. (shadcn's `rounded-[4px]` on checkbox and `rounded` = 4px on inline
code are arbitrary values in code; bind them to `radius-xs`? No: leave 4px raw and list it
as a known exception.)

### `Spacing` (one mode)

Tailwind's 4px scale. Figma names cannot hold a dot, so `1.5` is `1_5`.
`spacing/0`=0, `spacing/px`=1, `spacing/0_5`=2, `spacing/1`=4, `spacing/1_5`=6,
`spacing/2`=8, `spacing/2_5`=10, `spacing/3`=12, `spacing/3_5`=14, `spacing/4`=16,
`spacing/5`=20, `spacing/6`=24, `spacing/7`=28, `spacing/8`=32, `spacing/9`=36,
`spacing/10`=40, `spacing/11`=44, `spacing/12`=48, `spacing/14`=56, `spacing/16`=64,
`spacing/20`=80, `spacing/24`=96, `spacing/32`=128, `spacing/40`=160, `spacing/48`=192,
`spacing/64`=256, `spacing/72`=288, `spacing/80`=320, `spacing/96`=384.
WEB: `var(--spacing-1_5)`. Scopes: gap (padding and gap), width/height.

### `Typography` (one mode)

- `font/sans` = Inter, `font/mono` = a monospace family available in Figma. Scope font
  family. WEB `var(--font-sans)`, `var(--font-mono)`.
- `text/<size>`: xs 12, sm 14, base 16, lg 18, xl 20, 2xl 24, 3xl 30, 4xl 36, 5xl 48.
  Scope font size. WEB `var(--text-sm)`.
- `leading/<size>`: line height for each size: xs 16, sm 20, base 24, lg 28, xl 28,
  2xl 32, 3xl 36, 4xl 40, 5xl 48. Plus `leading/none` (= size, used per style) is not a
  variable; `leading/7` = 28 (prose paragraphs). Scope line height.
  WEB `var(--text-sm--line-height)`, `var(--leading-7)`.
- `font-weight/<name>`: normal 400, medium 500, semibold 600, bold 700, extrabold 800.
  Scope font weight. WEB `var(--font-weight-medium)`.
- Letter spacing stays unbound: `tracking-tight` is -0.025em, set as -2.5% on heading
  styles.

## Text styles

Bound to the `Typography` variables (family, size, line height, weight).

| Style | Size / line height / weight | Replaces |
| --- | --- | --- |
| ui/text-xs | xs / xs / normal | (new) |
| ui/text-xs-medium | xs / xs / medium | detail |
| ui/text-sm | sm / sm / normal | subtle, body |
| ui/text-sm-medium | sm / sm / medium | subtle-medium, body-medium |
| ui/text-sm-semibold | sm / sm / semibold | suble - semibold |
| ui/label | sm / 14 (leading-none) / medium | small |
| ui/text-base | base / base / normal | p-ui |
| ui/text-base-medium | base / base / medium | p-ui-medium |
| ui/text-base-semibold | base / base / semibold | (new, UXA-21: CardTitle, SheetTitle) |
| ui/text-lg-medium | lg / lg / medium | (new, UXA-21: EmptyTitle) |
| prose/h1 | 4xl / 4xl / extrabold, -2.5% | h1 |
| prose/h2 | 3xl / 3xl / semibold, -2.5% | h2 |
| prose/h3 | 2xl / 2xl / semibold, -2.5% | h3 |
| prose/h4 | xl / xl / semibold, -2.5% | h4 |
| prose/p | base / leading-7 / normal | p |
| prose/lead | xl / xl / normal | lead |
| prose/large | lg / lg / semibold | large |
| prose/blockquote | base / base / normal italic | blockquote |
| prose/list | base / base / normal | list |
| prose/inline-code | mono sm / sm / semibold | inline code |
| prose/table-head | base / base / bold | table head |
| prose/table-cell | base / base / normal | table item |

## Effect styles

Tailwind v4 shadows: `shadow/2xs`, `shadow/xs`, `shadow/sm`, `shadow/md`, `shadow/lg`,
`shadow/xl`. The old `shadow` style becomes `shadow/md`. Focus ring: `focus/ring`
(3px spread, `--ring` at 50%), `focus/ring-destructive` (3px, `--destructive` at 20%).

## Mapping raw values in the current file

The current file was built on the old shadcn `slate` theme. Map by role, not by hex:

| Current value | Usual role → token |
| --- | --- |
| white / #ffffff fill on page, input, button-outline | base/background |
| white fill on card, dialog | card/card |
| white fill on popover, menu, dropdown, tooltip content, select list | popover/popover |
| slate-900 / #0f172a fill (primary button, checked checkbox, switch on, progress) | primary/primary |
| white text on primary | primary/primary-foreground |
| slate-900 / #0f172a / #000 text | base/foreground (or card-/popover-foreground inside those) |
| slate-500 / #64748b text | muted/muted-foreground |
| slate-400 text (placeholder) | muted/muted-foreground |
| slate-700 text | base/foreground (old secondary text; shadcn has no slate-700 role) |
| slate-100 fill (secondary button, tabs list, skeleton, hover) | secondary/secondary, muted/muted, or accent/accent by component (see shadcn source) |
| slate-200 / #e2e8f0 stroke | border/border |
| slate-300 / #cbd5e1 stroke on inputs | border/input |
| slate-400 / slate-700 focus stroke | border/ring |
| red-500 / red-600 | destructive/destructive |
| #9747ff stroke | Figma's component-set outline: leave alone |
| radius 6 | radius-md (now 8) |
| radius 5, 4, 3 | radius-sm (6) or the shadcn value for that part |
| radius 50 / 96 / full circles | radius-full |

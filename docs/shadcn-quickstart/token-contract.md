# shadcn quickstart: token contract

The variables in the Figma file "UX Agent - shadcn quickstart"
(`CyjGotTJ6Rzmqu2Xi2GxKg`), and the CSS each one stands for. The file is built from
shadcn/ui only: the new-york-v4 registry, its `theme-neutral` theme, and Tailwind CSS
4.3.5's `theme.css`. It follows the two tiers described in [`README.md`](README.md):

- **`Tailwind`** mirrors Tailwind's default theme. It is there so the Theme tier can alias
  it and so the validator can check it against Tailwind. It is never exported.
- **`Theme`** is shadcn's semantic tier. It is what a project exports as `theme.css`
  (`:root`, `.dark` and `@theme inline`), and the only tier components bind for colour,
  radius, font and type.

Every variable's WEB code syntax is the CSS that Tailwind or shadcn uses for it, so a
component inspected in Dev Mode shows the class's variable.

## `Tailwind` (one mode, `Value`; 367 variables)

| Figma path | CSS (WEB code syntax) | Scopes |
| --- | --- | --- |
| `color/<palette>/<shade>`: 26 palettes × 50…950, plus `color/white` and `color/black` | `var(--color-red-500)` | none (hidden) |
| `spacing/0` … `spacing/96` (35 steps; `spacing/2_5` is 2.5) | `calc(var(--spacing) * 2.5)`; `spacing/px` is `1px` | gap, width and height |
| `radius/xs` … `radius/4xl` (2, 4, 6, 8, 12, 16, 24, 32), `radius/full` (9999) | `var(--radius-md)`; `radius/full` is `calc(infinity * 1px)` | none (hidden) |
| `text/xs` … `text/9xl` | `var(--text-sm)` | none (hidden) |
| `line-height/*` | `var(--text-sm--line-height)` | none (hidden) |
| `font-weight/thin` … `font-weight/black` | `var(--font-weight-medium)` | none (hidden) |

The type variables are hidden: they are only alias targets for the Theme type variables
below, and nothing in the file binds them directly.

The palettes are Tailwind 4.3.5's, converted from OKLCH to sRGB. Where two palettes share
a value (neutral, zinc and mauve at 50), the Theme aliases neutral.

## `Theme` (modes `Light` and `Dark`; 80 variables)

### Colour

The values are shadcn's `theme-neutral`. Each `color/<name>` has the WEB code syntax
`var(--color-<name>)`, the name `@theme inline` gives it, and stands for the `--<name>`
that `:root` and `.dark` set. Three Dark values are white at an opacity, as shadcn writes
them, so they are raw rather than aliases.

### Base

| Figma variable | CSS | Light | Dark |
| --- | --- | --- | --- |
| `color/background` | `--background` | white | neutral-950 |
| `color/foreground` | `--foreground` | neutral-950 | neutral-50 |

### Card and popover

| Figma variable | CSS | Light | Dark |
| --- | --- | --- | --- |
| `color/card` | `--card` | white | neutral-900 |
| `color/card-foreground` | `--card-foreground` | neutral-950 | neutral-50 |
| `color/popover` | `--popover` | white | neutral-900 |
| `color/popover-foreground` | `--popover-foreground` | neutral-950 | neutral-50 |

### Primary, secondary, muted, accent

| Figma variable | CSS | Light | Dark |
| --- | --- | --- | --- |
| `color/primary` | `--primary` | neutral-900 | neutral-200 |
| `color/primary-foreground` | `--primary-foreground` | neutral-50 | neutral-900 |
| `color/secondary` | `--secondary` | neutral-100 | neutral-800 |
| `color/secondary-foreground` | `--secondary-foreground` | neutral-900 | neutral-50 |
| `color/muted` | `--muted` | neutral-100 | neutral-800 |
| `color/muted-foreground` | `--muted-foreground` | neutral-500 | neutral-400 |
| `color/accent` | `--accent` | neutral-100 | neutral-800 |
| `color/accent-foreground` | `--accent-foreground` | neutral-900 | neutral-50 |

### Destructive

| Figma variable | CSS | Light | Dark |
| --- | --- | --- | --- |
| `color/destructive` | `--destructive` | red-600 | red-400 |

### Border, input, ring

| Figma variable | CSS | Light | Dark |
| --- | --- | --- | --- |
| `color/border` | `--border` | neutral-200 | white at 10% (raw) |
| `color/input` | `--input` | neutral-200 | white at 15% (raw) |
| `color/ring` | `--ring` | neutral-400 | neutral-500 |

### Ring colours

The colours of the `ring/focus` and `ring/invalid` effect styles. They carry the alpha of
shadcn's opacity modifier, so they are raw colours rather than aliases (as Dark `border`
is). Scope: effect colour only.

| Figma variable | CSS (WEB code syntax) | Light | Dark |
| --- | --- | --- | --- |
| `ring/focus` | `color-mix(in oklab, var(--ring) 50%, transparent)` (`ring-ring/50`) | neutral-400 at 50% | neutral-500 at 50% |
| `ring/invalid` | `color-mix(in oklab, var(--destructive) 20%, transparent)` (`ring-destructive/20`) | red-600 at 20% | red-400 at 40% |

Dark `ring/invalid` is 40% because shadcn adds `dark:ring-destructive/40`; the variable's
description says so, since the code syntax can only hold the Light opacity.

### Chart

| Figma variable | CSS | Light | Dark |
| --- | --- | --- | --- |
| `color/chart-1` | `--chart-1` | orange-600 | blue-700 |
| `color/chart-2` | `--chart-2` | teal-600 | emerald-500 |
| `color/chart-3` | `--chart-3` | cyan-900 | amber-500 |
| `color/chart-4` | `--chart-4` | amber-400 | purple-500 |
| `color/chart-5` | `--chart-5` | amber-500 | rose-500 |

### Sidebar

| Figma variable | CSS | Light | Dark |
| --- | --- | --- | --- |
| `color/sidebar` | `--sidebar` | neutral-50 | neutral-900 |
| `color/sidebar-foreground` | `--sidebar-foreground` | neutral-950 | neutral-50 |
| `color/sidebar-primary` | `--sidebar-primary` | neutral-900 | blue-700 |
| `color/sidebar-primary-foreground` | `--sidebar-primary-foreground` | neutral-50 | neutral-50 |
| `color/sidebar-accent` | `--sidebar-accent` | neutral-100 | neutral-800 |
| `color/sidebar-accent-foreground` | `--sidebar-accent-foreground` | neutral-900 | neutral-50 |
| `color/sidebar-border` | `--sidebar-border` | neutral-200 | white at 10% (raw) |
| `color/sidebar-ring` | `--sidebar-ring` | neutral-400 | neutral-500 |

### Radius

| Figma variable | CSS | Value |
| --- | --- | --- |
| `radius/base` | `var(--radius)` | 10 |
| `radius/sm` | `var(--radius-sm)` = `calc(var(--radius) - 4px)` | 6 |
| `radius/md` | `var(--radius-md)` = `calc(var(--radius) - 2px)` | 8 |
| `radius/lg` | `var(--radius-lg)` = `var(--radius)` | aliases `radius/base` |
| `radius/xl` | `var(--radius-xl)` = `calc(var(--radius) + 4px)` | 14 |
| `radius/2xl` … `radius/4xl` | `calc(var(--radius) + 8px)` … `+ 16px` | 18, 22, 26 |
| `radius/xs`, `radius/full` | `var(--radius-xs)`, `calc(infinity * 1px)` | alias `Tailwind` |

### Fonts

| Figma variable | CSS | Value |
| --- | --- | --- |
| `font/sans` | `var(--font-sans)` | Geist |
| `font/mono` | `var(--font-mono)` | Geist Mono |

### Type

The kit's own type scale, so designers edit these and not Tailwind's. Each aliases the
`Tailwind` variable of the same name in both modes, and has the same WEB code syntax as
it: a Tailwind project changes its type scale by redefining those names in `@theme`, and
the export only writes values that differ from Tailwind's.

| Figma variable | CSS (WEB code syntax) | Value | Scopes |
| --- | --- | --- | --- |
| `text/xs` … `text/9xl` (13) | `var(--text-sm)` | aliases `Tailwind/text/*` | font size |
| `line-height/xs` … `line-height/9xl` (13) | `var(--text-sm--line-height)` | aliases `Tailwind/line-height/*` | line height |
| `font-weight/thin` … `font-weight/black` (9) | `var(--font-weight-medium)` | aliases `Tailwind/font-weight/*` | font weight |

There are no tracking variables. Figma binds `letterSpacing` to a number variable in
pixels only (binding switches the unit from percent to pixels), so Tailwind's
`--tracking-*` em values can't be expressed. Tracking stays raw percent.

## Styles

- **Text styles (22):** `text-<size>/<weight>` for the sizes and weights shadcn's
  components use (with a `leading-none` variant where components set it), and `typography/h1` … `typography/blockquote` from shadcn's Typography
  page. They bind `font/*` and size, weight and line height from Theme.
  Geist has no italic, so the blockquote is upright.
- **Effect styles (9):** `shadow/2xs` … `shadow/2xl` with Tailwind's values, plus
  `ring/focus` (`ring-ring/50`, spread 3) and `ring/invalid` (`ring-destructive/20`). The
  two rings bind their colour to the Theme variables `ring/focus` and `ring/invalid`. An
  effect colour bound to a variable takes the variable's alpha, so the variables carry it,
  and the rings follow Light and Dark.

## What is raw on purpose

Values with no token are set by hand, and each is listed with its reason in
[`build-log.md`](build-log.md): arbitrary classes like `rounded-[4px]` and `min-w-5`,
tracking and leading multipliers with no text style, Sonner's own CSS, and the stand-in
viewport for overlays.

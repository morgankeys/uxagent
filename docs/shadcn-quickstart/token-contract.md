# shadcn quickstart: token contract

The variables in the Figma file "shadcn UI - Code to Figma"
(`CyjGotTJ6Rzmqu2Xi2GxKg`), and the CSS each one stands for. The file is built from
shadcn/ui only: the new-york-v4 registry, its `theme-neutral` theme, and Tailwind CSS
4.3.5's `theme.css`. It follows the two tiers described in [`README.md`](README.md):

- **`Tailwind`** mirrors Tailwind's default theme. It is there so the Theme tier can alias
  it and so the validator can check it against Tailwind. It is never exported.
- **`Theme`** is shadcn's semantic tier. It is what a project exports as `theme.css`
  (`:root`, `.dark` and `@theme inline`), and the only tier components bind for colour,
  radius, font and type.

Every variable has a WEB code syntax, so a component inspected in Dev Mode shows a CSS
variable. The `Tailwind` tier uses Tailwind's own names (`var(--color-red-500)`). The
`Theme` tier is the design system's own, so its names carry the `ds` namespace
(`var(--ds-color-primary)`); see "Namespace" below.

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

## `Theme` (modes `Light` and `Dark`; 105 variables)

### Namespace

The design system's own variables are namespaced `ds`: every Theme token's WEB code
syntax is `var(--ds-<name>)`, where `<name>` is the CSS name shadcn or Tailwind uses
(`color/primary` is `var(--ds-color-primary)`, `radius/base` is
`var(--ds-radius)`, `line-height/sm` is `var(--ds-text-sm--line-height)`). So
they never collide with Tailwind's own variables. The generated `theme.css` defines the
`--ds-*` values, each a literal (UXA-33), and maps them onto Tailwind's names, for
example `--color-primary: var(--ds-color-primary)`. shadcn's bare names (`--primary`,
`--radius`) are not written; the starter's components read `--ds-*` instead.
The CSS columns below give those mapped names. The `figma-only/` variables keep their own
code syntax and are not exported (see "Figma-only helpers").

### Colour

The values are shadcn's `theme-neutral`. Each `color/<name>` has the WEB code syntax
`var(--ds-color-<name>)`, which `theme.css` maps onto `--color-<name>` (the name
`@theme inline` gives it). It stands for shadcn's `--<name>`, which is not written. Three Dark values are white at an opacity, as shadcn writes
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
| `radius/xs`, `radius/full` | `var(--radius-xs)`, `var(--radius-full)` (Tailwind writes `calc(infinity * 1px)`) | alias `Tailwind` |

### Fonts

| Figma variable | CSS | Value |
| --- | --- | --- |
| `font/sans` | `var(--font-sans)` | Geist |
| `font/mono` | `var(--font-mono)` | Geist Mono |

### Type

The kit's own type scale, so designers edit these and not Tailwind's. Each aliases the
`Tailwind` variable of the same name in both modes. Its WEB code syntax is the namespaced
form of Tailwind's name (`var(--ds-text-sm)`), which `theme.css` maps onto
`--text-sm` in `@theme`, so a Tailwind project's type scale follows the kit; the export
only writes values that differ from Tailwind's.

| Figma variable | CSS (WEB code syntax) | Value | Scopes |
| --- | --- | --- | --- |
| `text/xs` … `text/9xl` (13) | `var(--ds-text-sm)` | aliases `Tailwind/text/*` | font size |
| `line-height/xs` … `line-height/9xl` (13) | `var(--ds-text-sm--line-height)` | aliases `Tailwind/line-height/*` | line height |
| `font-weight/thin` … `font-weight/black` (9) | `var(--ds-font-weight-medium)` | aliases `Tailwind/font-weight/*` | font weight |

There are no tracking variables. Figma binds `letterSpacing` to a number variable in
pixels only (binding switches the unit from percent to pixels), so Tailwind's
`--tracking-*` em values can't be expressed. Tracking stays raw percent.

### Figma-only helpers

The `figma-only/` group holds 12 colour variables that exist only to make the Figma
components right. The export leaves the whole `figma-only/` group out of `theme.css`, and
they are hidden from publishing. They carry an alpha or switch by mode where shadcn uses an
opacity modifier or a `dark:` class, so the main components show the right look in both
modes with no instance overrides. Where alpha is needed they are raw sRGB with alpha (as
Dark `border` is); otherwise they alias. Each one's description names the class it stands
for, and its WEB code syntax is that class.

| Figma variable | Stands for | Light | Dark | Scopes |
| --- | --- | --- | --- | --- |
| `figma-only/ring-focus` | `ring-ring/50` (WEB `color-mix(in oklab, var(--ring) 50%, transparent)`) | neutral-400 at 50% | neutral-500 at 50% | effect colour |
| `figma-only/ring-invalid` | `ring-destructive/20 dark:ring-destructive/40` (WEB `color-mix(in oklab, var(--destructive) 20%, transparent)`) | red-600 at 20% | red-400 at 40% | effect colour |
| `figma-only/field-bg` | `bg-transparent dark:bg-input/30` | transparent | white at 4.5% | fills |
| `figma-only/field-bg-hover` | `dark:hover:bg-input/50` | transparent | white at 7.5% | fills |
| `figma-only/outline-bg` | `bg-background dark:bg-input/30` | `color/background` | white at 4.5% | fills |
| `figma-only/outline-bg-hover` | `hover:bg-accent dark:hover:bg-input/50` | `color/accent` | white at 7.5% | fills |
| `figma-only/outline-border` | `border dark:border-input` | `color/border` | `color/input` | stroke |
| `figma-only/tab-border` | `border-transparent dark:data-[state=active]:border-input` | transparent | `color/input` | stroke |
| `figma-only/tab-text` | `text-foreground/60 dark:text-muted-foreground` | neutral-950 at 60% | `color/muted-foreground` | text, stroke |
| `figma-only/destructive-bg` | `bg-destructive dark:bg-destructive/60` | `color/destructive` | red-400 at 60% | fills |
| `figma-only/destructive-bg-hover` | `hover:bg-destructive/90 dark:bg-destructive/60` | red-600 at 90% | red-400 at 60% | fills |
| `figma-only/sidebar-input-bg` | `bg-background dark:bg-input/30` (SidebarInput) | `color/background` | white at 4.5% | fills |

Dark `input` is white at 15%, so `input/30` is white at 4.5% and `input/50` white at 7.5%.
Transparent is black at 0%. The two ring variables are the colours of the `ring/focus` and
`ring/invalid` effect styles; Dark `ring-invalid` is 40% because shadcn adds
`dark:ring-destructive/40`. They bind on: the outline Button (`outline-bg`,
`outline-bg-hover` on hover, `outline-border`); Input, Textarea, SelectTrigger,
NativeSelect, InputGroup and InputOTPSlot (`field-bg`); the hover variants of SelectTrigger and
NativeSelect (`field-bg-hover`); the active TabsTrigger of the default variant (`outline-bg`,
`tab-border`); the inactive TabsTriggers of both variants (`tab-text`, on the label and the icon
stroke); the destructive Button (`destructive-bg`, and `destructive-bg-hover` on hover); and
SidebarInput's nested Input (`sidebar-input-bg`).

Destructive hover in Dark stays at 60%: `hover:bg-destructive/90` and `dark:bg-destructive/60`
have the same specificity, and Tailwind sorts the `dark` variant after `hover`, so the `dark:`
rule wins while hovering. SidebarInput is `cn(inputClasses, "bg-background …")`: tailwind-merge
drops Input's `bg-transparent` for `bg-background` but keeps `dark:bg-input/30`, which has a
different variant.

## Styles

- **Text styles (22):** `text-<size>/<weight>` for the sizes and weights shadcn's
  components use (with a `leading-none` variant where components set it), and `typography/h1` … `typography/blockquote` from shadcn's Typography
  page. They bind `font/*` and size, weight and line height from Theme.
  Geist has no italic, so the blockquote is upright.
- **Effect styles (11):** `shadow/2xs` … `shadow/2xl` with Tailwind's values,
  `shadow/sidebar-outline` and `shadow/sidebar-outline-hover` for the Sidebar, plus
  `ring/focus` (`ring-ring/50`, spread 3) and `ring/invalid` (`ring-destructive/20`). The
  two rings bind their colour to the Theme variables `figma-only/ring-focus` and
  `figma-only/ring-invalid`. An effect colour bound to a variable takes the variable's
  alpha, so the variables carry it, and the rings follow Light and Dark. As in CSS, no
  shadow is drawn behind its node (`showShadowBehindNode` is off), so a shadow doesn't
  show through a translucent fill.

## What is raw on purpose

Values with no token are set by hand, and each is listed with its reason in
[`build-log.md`](build-log.md): arbitrary classes like `min-w-5`,
tracking and leading multipliers with no text style, Sonner's own CSS, and the stand-in
viewport for overlays.

# Spec: Tailwind checks in the design validator (UXA-29)

Status: proposal for Morgan to review. Nothing here is built yet.

In a project whose styling engine is Tailwind, the validator checks the theme and the class
names, because neither Tailwind nor shadcn does. It compares the theme in code with the Figma
file and with the installed Tailwind, and it reads the classes in product code for
primitives, raw values, off-scale spacing, dark-mode logic, and classes that generate nothing.
Theme mismatches fail the run; class findings are deviations in the backlog, like every other
finding.

This spec builds on the token build of PR #16 (UXA-22, `claude/uxa-22-tailwind-theme-css`),
which adds `tokens.engine` and `tier`. It follows the rules in
[`architecture.md`](../architecture.md#changing-the-validator) and the validator contract,
[`design-in-code.md`](../../agents/reference/design-in-code.md#validator-contract).

Paths below are project paths with the default layout (`design-system/`, an app in `src/`),
unless they start with `scripts/`, `src/config/`, `agents/`, `test/`, or `docs/`, which are
paths in this repo.

## Contents

- [How it turns on](#how-it-turns-on)
- [What it reads](#what-it-reads)
- [The checks](#the-checks)
- [Theme errors: a second kind of error](#theme-errors-a-second-kind-of-error)
- [What happens to the existing rules](#what-happens-to-the-existing-rules)
- [Config](#config)
- [Conflicts with shadcn's components](#conflicts-with-shadcns-components)
- [Open questions](#open-questions)
- [Implementation plan](#implementation-plan)
- [How the numbers and claims were checked](#how-the-numbers-and-claims-were-checked)

## How it turns on

The checks run when `tokens.engine` in `.uxagent/config.json` is `"tailwind"`. Nothing else
turns them on, and with any other engine (or none) the validator behaves exactly as today.

With the engine on, the validator needs Tailwind 4 installed where each app can resolve it:

- It resolves `tailwindcss/package.json` from each app's folder, so an app in a monorepo uses
  its own Tailwind. It reads the version from there.
- Tailwind 3, or no Tailwind at all, exits 2 ("could not run"):
  `` design-validator: `tokens.engine` is "tailwind", but the app `web` has no Tailwind 4 installed (found 3.4.17). The Tailwind checks read Tailwind 4's theme.css. ``
- Tailwind is not added to the validator's `requires`. A project without the engine must not
  need it. The validator loads the project's own copy by path (`createRequire` from the app
  folder, then `import()` of the resolved file), the way it reads any project file. Loading a
  package by path is not an import by name, so `test/setup/packages.test.mjs` is unaffected;
  the code says why in a comment.

The two theme-drift checks also need the token export and the `design-tokens` command (the
`tokens` module). When either is missing, those two checks are off and the summary says so
on one line. They never fail the run for that reason.

## What it reads

| Input | Where | Used by |
| --- | --- | --- |
| The Figma export | Each `*.zip` in `design-system/tokens/`, read through `npx uxagent design-tokens --check --json` (see below), which also reads `unpacked/` | `primitive-drift`, `theme-drift` |
| The theme | The file `tokens.css` names in the config (`design-system/tokens/theme.css` by default with the engine) | `theme-drift`, `stray-theme-variable`, the class checks |
| The token manifest | `manifest.json` in `design-system/tokens/`, or `validate.manifest` | the class checks (which names are semantic, which are `hidden`) |
| Tailwind's own theme | `tailwindcss/theme.css`, resolved from each app's folder | `primitive-drift`, the class checks |
| The global CSS | `validate.globalStylesheets`, plus the file `tailwind.css` names in a `components.json` at the project root or an app's root | `stray-theme-variable`, and the class checks compile from it |
| Product code | Every app's folder, skipping `validate.ignore` (details below) | the class checks |

### The Figma export, through the token script

The validator never parses the Figma export itself. The script contract lets a script import
only files in its own folder, and a second reader of the export would drift from the first.
Instead, the token script gets a read-only mode, and the validator runs it as a command, the
way `stack-setup` runs `uxagent setup` (through the bin of the package it imports
`uxagent/config` from):

```bash
npx uxagent design-tokens --check --json
```

It builds everything in memory from the zips (unpacking them in memory too, so an export that
was dropped in but not built still counts), writes nothing, and prints:

```json
{
  "engine": "tailwind",
  "theme": { "file": "design-system/tokens/theme.css", "upToDate": false,
    "differences": [
      { "name": "--primary", "where": ".dark", "expected": "var(--color-neutral-200)", "actual": "var(--color-neutral-300)", "line": 41 },
      { "name": "--sidebar", "where": ":root", "expected": "var(--color-neutral-50)", "actual": null, "line": null }
    ] },
  "primitives": [
    { "name": "--color-blue-600", "collection": "Tailwind", "figma": "color/blue/600", "type": "color",
      "value": "#1d4ed8", "file": "design-system/tokens/unpacked/Tailwind/Value.tokens.json", "line": 812 }
  ],
  "aliases": [
    { "name": "--primary", "mode": "Light", "aliasOf": "--color-neutral-900" },
    { "name": "--primary", "mode": "Dark", "aliasOf": "--color-neutral-200" }
  ]
}
```

- `primitives` lists every variable in a collection with `"tier": "primitive"`, by the web
  name Figma declares. Numbers are in px, as Figma stores them; colours are hex with alpha.
- `aliases` lists every alias in every mode. The manifest keeps only the default mode's
  `aliasOf`, which is not enough to list what points at a primitive in Dark.
- `--check` without `--json` prints the same as a sentence or two and exits 1 when the theme
  is out of date, so a person can run it too.

A customized `design-tokens` made before this release has no `--check`. The validator then
says so and turns the two drift checks off; it does not fail.

### Product code: where class names are found

Files: every file in an app's folder of these types, skipping `validate.ignore`:
`.jsx`, `.tsx`, `.js`, `.mjs`, `.ts`, `.mts` (class lists often live in a `variants.ts`),
`.html`, `.svelte`, `.vue`, `.astro`, and any `validate.componentExtensions`. In style files
the validator already reads, `@apply` lists count too.

Class lists are read from:

| Written as | Read |
| --- | --- |
| `className="…"`, `class="…"`, `className={'…'}`, `` className={`…`} `` | The string. In a template literal, only the parts outside `${…}`. |
| `className={cn(…)}`, and calls to `cn`, `clsx`, `classnames`, `cx`, `twMerge`, `twJoin`, anywhere | Each string argument, and strings reached through `&&`, `\|\|`, `??`, `? :`, arrays, and the keys of an object argument (`{ 'p-2': active }`). Not the arguments of other calls nested inside (`buttonVariants({ variant: 'ghost' })`), and not a string compared with `===` or `!==`. |
| `cva(base, { variants, compoundVariants })` and `tv(…)` | The base string, every value under `variants.<name>.<value>`, and `class`/`className` in each compound variant. Not `defaultVariants`. |
| Vue `:class="…"` and `v-bind:class` | As for `cn(…)` above. |
| Svelte `class:name={…}` | `name`. |
| `@apply …;` in CSS | The list. |

A class list is split on whitespace outside brackets, so `[&_svg:not([class*='size-'])]:size-4`
is one class.

The scanner is the one `inline-styles.mjs` already has (strings, template literals,
comments, regular expressions, JSX tags and text), with `blankComments` from
`components.mjs`. No parser package.

What is skipped and counted, never evaluated, as for inline styles: a `${…}` part of a
template literal, and a class list held in a variable (`className={styles}`). When there are
any, the summary has one line:

```text
  12 class names in 5 files were not checked, because they are built at run time (a variable, `${…}`). Check them by hand; see "Tailwind projects" in the validator contract (design-in-code.md in uxagent's reference docs).
```

Why not Tailwind's own scanner (`@tailwindcss/oxide`, `Scanner.getCandidatesWithPositions`):
it takes every word in a file as a possible class (`import`, `from`, `react`), which is right
for generating CSS and wrong for telling a typo from prose. It cannot support `unknown-class`.

### How a class is judged: Tailwind's compiler

Every class check asks the project's own Tailwind what a class generates, instead of copying
Tailwind's utility tables into the validator. Per app:

1. **Load the compiler from the project.** Prefer `compile()` from `@tailwindcss/node`,
   resolved from the app's folder: it resolves `@import` and `@plugin` the way the project's
   build does. Every Tailwind 4 build tool (`@tailwindcss/vite`, `@tailwindcss/postcss`,
   `@tailwindcss/cli`) depends on it. If it is missing, use `compile()` from `tailwindcss`
   with a `loadStylesheet` the validator writes (resolve the id from the importing file's
   folder; `tailwindcss` and `tailwindcss/*` from the package folder).
2. **Compile the app's entry stylesheet:** the global CSS that imports `tailwindcss` (see
   [Config](#config)). This matters: shadcn's global CSS imports `tw-animate-css`. Compiled
   from a bare `@import "tailwindcss"`, 366 of shadcn's class uses (`animate-in`,
   `fade-in-0`, `zoom-out-95`) would look unknown.
3. **Build every class at once.** `build(classes)` returns the CSS of all of them. A class
   generated something when a rule's selector contains it, escaped as CSS escapes it
   (`.ring-\[3px\]`), not followed by another name character. Marker classes (`group`,
   `peer`, `group/<name>`, `peer/<name>`) generate no rule of their own and are known by name.
   `build()` adds to what it built before, so one call with every class is both correct and
   fast; one call per class is slow (3.2 s for 1,480 classes, against 79 ms for one call).
4. **A second compiler, without the primitives that must be semantic.** Same entry, but
   Tailwind's default theme is replaced by only the namespaces that may be used directly (see
   `validate.tailwind.semantic`), and variables the manifest marks `hidden` are left out. A
   class that generates CSS in the first compiler and nothing in the second reads a primitive.

Tested on Tailwind 4.3.5 with shadcn's 50 components: this matches
`candidatesToCss()` from Tailwind's `__unstable__loadDesignSystem` on every class except
the marker classes. That API returns `null` per class directly and is just as fast (88 ms),
but it is marked unstable; see [open question 9](#9-which-tailwind-api).

## The checks

Eight rules, each with a new id. Two are theme errors, which fail the run. Six are
deviations. Ids follow the existing style: lowercase, hyphenated, saying what is wrong, no
engine prefix (see [open question 6](#6-rule-ids-with-or-without-a-prefix)).

| Rule | Kind | Compares | Catches |
| --- | --- | --- | --- |
| `primitive-drift` | Theme error | Figma's primitive collections vs. the installed `tailwindcss/theme.css` | The Figma mirror out of date after a Tailwind upgrade, a primitive edited in Figma, a primitive Tailwind does not have |
| `theme-drift` | Theme error | What the token build would write from the export vs. the theme file | Hand edits to the theme, Figma changes not built yet |
| `stray-theme-variable` | Deviation | The global CSS vs. the theme | Variables `shadcn add` wrote into the global CSS |
| `primitive-class` | Deviation | Product code | `bg-blue-600`, `shadow-md`, where the category must be semantic |
| `arbitrary-value` | Deviation | Product code | `p-[13px]`, `bg-[#ff0000]` |
| `off-scale-spacing` | Deviation | Product code | `p-13`, outside the mirrored spacing steps |
| `dark-variant-on-semantic` | Deviation | Product code | `dark:bg-input/30`: theme logic written around the semantic tier |
| `unknown-class` | Deviation | Product code | Classes that generate nothing |

Detail strings follow the contract's rule for rationale: they name the class or variable
and what is wrong, and nothing that changes when unrelated code or theme values change. A
class is quoted as written, variants included. One entry per class per line.

### `primitive-drift`

**Kind:** theme error. Not written to the backlog; listed after the summary; exit 1.

**Compares.** Each entry of `primitives` from `design-tokens --check --json` with the
variable of the same name in Tailwind's `theme.css`:

- Tailwind's file is parsed with PostCSS (already a validator dependency). Every custom
  property directly inside an `@theme` block counts. Skipped: the deprecated
  `@theme default inline reference { … }` block, `@keyframes` nested in `@theme`, and
  `--default-*` variables (they point at other variables with `--theme(…)`). Tailwind 4.3.5
  has 419 such variables: 288 colours, 26 text sizes, 13 containers, 9 radii, 9 shadows,
  9 font weights, and the rest.
- Spacing is one variable in Tailwind 4, `--spacing: 0.25rem`. A Figma primitive named
  `--spacing-<n>` is compared with `n × --spacing`.
- Colours: both sides are converted to sRGB, 8 bits per channel, clipping each channel to
  the sRGB range (Tailwind's palette is OKLCH and partly outside sRGB; a Figma file in sRGB
  holds the clipped value). `none` in `oklch()` is read as 0. They are equal when every
  channel is within 1 and alpha within 0.01. See [open question 8](#8-colour-tolerance).
- Lengths: `rem` is 16 px, as the token build assumes. Equal within 0.01 px.
- Other values (font stacks, weights): compared as normalized text.

**Findings**, each on the line of the variable in the unpacked mode file:

- A different value:
  `` `--color-blue-600` (Tailwind/color/blue/600) is #1d4ed8 in Figma and #155dfc in Tailwind 4.3.5 (oklch(54.6% 0.245 262.881)). ``
- A primitive Tailwind does not have:
  `` `--color-brand-500` (Tailwind/color/brand/500) is in a primitive collection, but Tailwind 4.3.5 has no such variable, so nothing writes it. ``

A Tailwind variable the mirror lacks is not a finding (the mirror may hold a subset, such as
29 spacing steps). The summary gives the count on one line, so a Tailwind upgrade that adds
colours is visible.

**The explanation and the fixes** print once, after the findings, for every changed
primitive together. Simplest first:

```text
design-validator: 1 primitive in Figma differs from Tailwind 4.3.5.
  Tailwind's defaults are the primitive tier, and Tailwind writes them, not the token build.
  So code shows Tailwind's value while Figma shows another. Fix it in Figma, one of three ways:
  1. Restore Tailwind's value. Set `color/blue/600` to #155dfc.
  2. Point the semantic variables that use it at another Tailwind colour instead. Closest to
     #1d4ed8: `color/blue/700` (#1447e6). These use `color/blue/600`:
       `--primary` (Theme, Light), `--ring` (Theme, Light)
  3. If no Tailwind colour fits, make a custom primitive in a collection without a tier,
     with a name Tailwind does not use (`color/brand/600`), and point those variables at it.
  Then export again and run `npx uxagent design-tokens`.
```

The aliasing list comes from `aliases`. The closest Tailwind colour is the one with the
smallest OKLab distance to the Figma value; it is printed only for colours.

**Config:** none. Which collections are primitive is `tier` under `tokens.collections`.

**False positives:** a Figma file in Display P3 holds unclipped values; the export's
`colorSpace` says so, and the comparison then converts to P3 instead of clipping. Without a
primitive collection the check is off and the summary says so (the token build already
warns).

**Contract and backlog:** a theme error, so `validate.exemptions` cannot cover it and it is
never in the backlog.

### `theme-drift`

**Kind:** theme error.

**Compares.** The `theme.differences` from `design-tokens --check --json`: every
declaration the build would write (each mode block, `@theme`, `@theme inline`, and each
`@utility` from `styles.json`) against what the theme file holds. The token script parses
both sides with the reader the alpha guard already uses (`readDeclarations` in
`guard.mjs`), so comments and formatting do not count.

**Findings**, on the line in the theme file (or line 1 for something missing):

- `` `--primary` under `.dark` is `var(--color-neutral-300)` in theme.css, and the export makes it `var(--color-neutral-200)`. ``
- `` `--sidebar` under `:root` is missing from theme.css; the export has it. ``
- `` `--brand` under `:root` is in theme.css, but not in the export. ``

One line of advice after them:

```text
  theme.css is generated. If it was edited by hand, make the change in Figma instead. Then run `npx uxagent design-tokens`, which also builds any export not built yet.
```

**Config:** none.

**False positives:** none expected: both sides come from the same code. A project that
customized `design-tokens` gets its own build compared, which is right.

**Contract and backlog:** a theme error. It replaces the contract's line "The validator
never checks it" for the theme file, with the engine: the theme is still never linted by
the style rules, only compared with its source.

### `stray-theme-variable`

**Kind:** deviation.

**Compares.** Every custom property declared in a global stylesheet, in any rule or inside
`@theme` or `@theme inline`, with the theme. Runs as a Stylelint rule in `plugin.mjs` on the
`global` kind of file, so it shows in the editor too.

**Findings**, on the declaration:

- A name the theme also declares (an override):
  `` `--primary` in the global CSS overrides the design system's theme.css. ``
- A name the theme does not declare:
  `` `--sidebar` is a theme variable in the global CSS, outside the design system's theme.css. ``

The fix, in the contract and in the summary's pointer: add the variables to the semantic
collection in Figma, export, run `npx uxagent design-tokens`, then delete them from the
global CSS. `shadcn add sidebar` is the common case: its registry item carries 16 variables,
8 per mode, written into the file `components.json` names. This is why `components.json`
must name the global CSS, never the theme file: shadcn writes into the file it names, and an
edit to the theme is a `theme-drift` error.

**Config:** `validate.allowedVariables` (existing) skips names a framework sets, such as
`--tw-*`.

**False positives:** none known. The fresh starter's global CSS holds no variables (PR #16:
"It holds no theme values of its own").

### `primitive-class`

**Kind:** deviation.

**Compares.** A class that generates CSS with the project's full theme and nothing with the
second compiler (Tailwind's defaults only for the namespaces that may be primitive, plus the
project's theme minus `hidden` variables). See
[How a class is judged](#how-a-class-is-judged-tailwinds-compiler).

**Finding:** `` `bg-blue-600` reads a Tailwind primitive; colour comes from the semantic tier. ``
The category word (colour, shadow, radius) is the namespace the class reads; the validator
finds it by building the class against a theme with only that namespace taken out, so the
detail never names a value. For a theme-less class that still names a primitive in a
modifier (`bg-black/50`), the base colour is what is reported.

**Config:** `validate.tailwind.semantic`, the namespaces that must be semantic. Default:
`["color", "shadow", "inset-shadow", "drop-shadow", "text-shadow", "radius"]`. Everything
else (spacing, type scale, weights, leading, tracking, breakpoints, containers, blur,
easing, animation) may be used straight from Tailwind's defaults, because the Figma file
mirrors them as primitives.

**False positives:**

- Keywords that are not theme values (`bg-transparent`, `text-current`, `border-inherit`)
  read no theme variable and pass.
- Custom primitives: `--color-brand-500` is written into `@theme` by the token build, so
  `bg-brand-500` generates CSS. It is caught because the manifest marks it `hidden` (hidden
  from publishing in Figma, as the starter's primitives are). See
  [open question 11](#11-telling-custom-primitives-apart).
- `rounded-*` is semantic in shadcn, because the theme defines `--radius-sm` to `--radius-xl`.
  A size the theme does not define (`rounded-xs`, `rounded-2xl`) falls back to Tailwind's
  default and is flagged.

### `arbitrary-value`

**Kind:** deviation.

**Compares.** A class whose value is in square brackets (`p-[13px]`), or an arbitrary
property (`[padding:13px]`), when both hold:

1. **The utility is in a token category**, the same families the existing value rules cover:
   colour (any colour utility), spacing (`p*`, `m*`, `gap*`, `space-*`), radius
   (`rounded*`), shadow (`shadow`, `inset-shadow`, `drop-shadow`), type (`text-` with a size,
   `font`, `leading`, `tracking`), and border, ring, and outline widths. Sizes, positions,
   transforms, grid templates, transitions, and `z-` are not checked, as `raw-spacing` does
   not check `width`. See [open question 3](#3-utilities-or-values).
2. **The value has a literal in it:** a length, a number, or a colour, including one mixed
   with a variable or inside `calc()`, as `raw-spacing` does. A value that only reads the
   theme (`--spacing(8)`, `var(--radius)`) or is an allowed keyword (`inherit`, and the rest
   of `validate.allowedValues`) passes.

CSS system colours (`Canvas`, `CanvasText`, `Highlight`, `ButtonText`, and the rest of the
list in CSS Color 4) pass in colour utilities. They are forced-colours support, not design
choices; shadcn's native select uses them.

**Finding:** `` `p-[13px]` sets a raw value in a spacing utility. `` When Tailwind has a
named class that writes the same CSS, the detail says so, because it is the obvious fix:
`` `ring-[3px]` sets a raw value in a ring width utility; `ring-3` writes the same CSS. ``
(The validator finds the twin by building the bare-number or named form and comparing the
declarations.)

**Config:** `validate.allowedValues` (existing).

**False positives:** none known within the categories. Sizes are out of scope on purpose.

### `off-scale-spacing`

**Kind:** deviation.

**Compares.** Every class whose CSS has `calc(var(--spacing) * <n>)`, which is how Tailwind 4
writes any spacing-scale value: `p-13`, `size-9`, `-mt-2`, `inset-x-4`, and `--spacing(5.5)`
inside an arbitrary value. `<n>` (without its sign) must be a step of the Spacing
collection. This catches spacing in sizes and positions too, because Tailwind uses the same
scale there and the Figma file binds widths and heights to the same variables.

**The steps** come from `primitives`: every `--spacing-<n>` in a primitive collection. If
there are none, `validate.tailwind.spacingSteps` is used. If neither exists, the check is off
and the summary says so.

**Finding:** `` `p-13` is spacing step 13, which is not in the Spacing collection. ``

**Config:** `validate.tailwind.spacingSteps`, a list of numbers, used only when the export
has no spacing primitives.

**False positives:** `p-px` (1px) and `p-0` are not multiples of `--spacing` in the
generated CSS and pass. An arbitrary length (`p-[13px]`) is `arbitrary-value`'s, not this
rule's, so it is never reported twice.

### `dark-variant-on-semantic`

**Kind:** deviation.

**Compares.** A class with `dark` anywhere in its variant chain (`dark:hover:bg-input/50`,
`dark:data-[state=checked]:bg-primary`) whose utility sets a colour, a shadow, or a radius:
the namespaces of `validate.tailwind.semantic`, read from the CSS the class generates (a
colour property, including Tailwind's `--tw-ring-color`, `--tw-shadow-color` and the like;
`box-shadow`; `border-radius`). The dark variant is found by name: the `dark` variant, and a
custom variant the entry stylesheet declares with `@custom-variant dark`.

**Finding:** `` `dark:bg-input/30` changes a colour for dark mode in the class. Put the dark value in the theme's Dark mode instead. ``

**Why:** the semantic tier already switches by mode (`.dark` in the theme). A `dark:` colour
in a class is a second theme, outside Figma and outside the validator's view of the theme.

**Config:** none beyond `validate.tailwind.semantic`.

**False positives:** `dark:` on a layout utility (`dark:hidden`) is not this rule's. It is
allowed: showing a different picture in dark mode is not theme logic.

### `unknown-class`

**Kind:** deviation.

**Compares.** A class from a class list that generates nothing in the first compiler, and is
not a marker class (`group`, `peer`, `group/<name>`, `peer/<name>`) or a known class.

**Finding:** `` `origin-top-center` generates no CSS. ``

**Config:** `validate.tailwind.knownClasses`, a list of `{ "class", "for" }`: classes used
on purpose that Tailwind does not generate, such as a hook for a library's own CSS. Same
shape as `allowedGlobalClasses`, kept separate because allowing a class here must not let
the global stylesheet style it.

**False positives**, and how each is handled:

- Classes from CSS the entry imports (`tw-animate-css`) are known, because the compiler
  starts from the entry stylesheet.
- A component library's hook class (`toaster` on Sonner's root): `knownClasses`.
- A string that is not a class list but sits where one is read. The extraction rules above
  leave out nested calls and comparisons; shadcn's `pagination.tsx` passes
  `variant: isActive ? "outline" : "ghost"` to `buttonVariants()` inside `cn()`, which a
  looser reading would report as the class `ghost`.
- Class lists in data (`const sizes = { sm: 'h-8' }`, used later): not read at all, so not
  checked. Listed in the contract's "what is not checked".

## Theme errors: a second kind of error

Today the validator has one kind of error, the scoping error. This spec adds a second, the
**theme error**: the theme in code disagrees with its source. It behaves like a scoping
error:

- never in the backlog, never exempted, listed after the summary with file, line, and rule;
- exit 1 with or without `--strict`;
- rationale never excuses it, because the fix is always a rebuild or a change in Figma.

In code: `GATE_RULES` grows to `['unscoped-style', 'global-component-leak', 'primitive-drift', 'theme-drift']`,
and a new `THEME_RULES` names the last two so the summary can print them under their own
heading. The contract marks them `**Theme error.**`, and `test/docs/docs-agree.mjs` accepts
either marker as a gate. The exemption error message changes from "Scoping errors can't be
exempted" to name the kind of error it is.

Why errors and not deviations: CI already fails on a stale backlog, and a Figma change not
built yet is the same kind of staleness. A changed primitive means code and Figma show
different colours with no way to agree short of a fix. See
[open question 5](#5-theme-errors-or-deviations).

## What happens to the existing rules

With the engine, names have no namespace, so `settings.prefix` (`--ds-`) cannot say what a
token is. `isNamespaceVar` becomes "is a token" and means, with the engine:

- a name the manifest lists (the semantic tier, including names in `@theme`);
- a `--color-<name>` that `@theme inline` maps;
- a Tailwind theme variable in a namespace that may be primitive (`--spacing`,
  `--breakpoint-*`, `--text-*`, and so on);
- `--tw-*`, which Tailwind sets.

So `non-token-variable` flags a Tailwind primitive in a semantic namespace read with `var()`
in CSS (`var(--color-blue-600)`), with the detail
`` `--color-blue-600` is a Tailwind primitive; use a semantic variable from theme.css. ``
`local-token-override` uses the same test. The token-usage rules, `style-partial`, and the
scoping rules read CSS as before; with the engine they see manifest names without a prefix.
None of them reads classes (see [later ideas](#later-ideas)).

## Config

New keys, all under `validate.tailwind`, an object read only with the engine. With another
engine the key is allowed and ignored, and the summary says so once, so a project can turn
the engine on and off without editing it.

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `validate.tailwind` | object | `{}` | Settings for the Tailwind checks. |
| `validate.tailwind.entry` | path, list of paths, or `null` | `null`: for each app, the stylesheet among `validate.globalStylesheets` and `components.json`'s `tailwind.css` that is in its folder and imports `tailwindcss` | The stylesheet Tailwind compiles from, for the class checks. |
| `validate.tailwind.semantic` | list of Tailwind namespaces | `["color", "shadow", "inset-shadow", "drop-shadow", "text-shadow", "radius"]` | Namespaces a class must take from the semantic tier, never from Tailwind's defaults. Read by `primitive-class` and `dark-variant-on-semantic`. |
| `validate.tailwind.spacingSteps` | list of numbers, or `null` | `null`: the `--spacing-<n>` primitives in the export | On-scale spacing steps, when the export has none. |
| `validate.tailwind.knownClasses` | list of `{ "class", "for" }` | `[]` | Classes used on purpose that generate nothing. |
| `validate.tailwind.classFunctions` | list of names | `[]` | Functions whose string arguments are class lists, besides `cn`, `clsx`, `classnames`, `cx`, `twMerge`, `twJoin`, `cva`, and `tv`. |

And one addition to an existing key:

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `validate.exemptions[].classes` | list of classes | none: every class | Narrows an exemption to these classes. A class matches as written, or by its utility without variants (`text-white` matches `hover:text-white`). Only the class rules read it. |

Each row goes into `docs/configuration.md`, `schema/config.schema.json`, and
`DEFAULT_VALIDATE` in `src/config/defaults.mjs`, and the loader's key check learns
`tailwind`. The `validate` table in `agents/skills/design-validator/SKILL.md` gets the keys a
project fills in.

## Conflicts with shadcn's components

Counted in shadcn's `new-york-v4` sources: 50 components, 6,151 lines, 3,125 class uses,
read as the extraction rules above say, compiled with Tailwind 4.3.5, shadcn's neutral theme
mapped as the token build writes it (radius `sm` to `xl` defined), and `tw-animate-css`
imported. The issue's estimates came from a text search; the rule-by-rule numbers differ a
little.

**The principle for deciding:** the copied components stay as shadcn writes them, so
re-adding a component or comparing with upstream stays easy. A component is changed only
when the change renders the same or fixes a bug. Everything else is solved in the theme
(the design system defines the value) or with an exemption the starter seeds, narrowed to
the folder and, where possible, to the classes.

The folder is the one `components.json` names under `aliases.ui`, as a project path:
`src/components/ui/` in the starter.

| Rule | Found | Examples | Decision | Why |
| --- | --- | --- | --- | --- |
| `primitive-class` | 49 uses, 31 files | `shadow-xs` ×15, `shadow-md` ×8, `shadow-lg` ×6, `rounded-xs` ×4, `bg-black/50` ×4, `text-white` ×2, `bg-white` ×1 | **Theme** for shadows and radius; **change** 2; **exempt** 7 by class | See below. |
| `arbitrary-value` | 109 bracketed values, 34 files. In the rule's scope: 38 uses, 22 files | `ring-[3px]` ×22 (19 files), `rounded-[2px]` ×3, `rounded-[calc(var(--radius)-5px)]` ×3, `ml-[-0.45rem]`, `p-[3px]`, `text-[0.8rem]` ×2, `shadow-[0_0_0_1px_var(--sidebar-border)]` ×2 | **Relax** the rule to token categories (done above: drops 71 uses such as `min-w-[8rem]` ×7, `h-[1.15rem]`, `transition-[color,box-shadow]` ×12, `bg-[Canvas]`); **change** `ring-[3px]` to `ring-3` (22); **exempt** the other 16 by class | `ring-3` writes exactly the same CSS (checked). The other 16 are shadcn's fine tuning, with no named equivalent. |
| `off-scale-spacing` | 1 use, 1 file (if the steps include the 21 shadcn uses) | `h-[calc(--spacing(5.5))]` in `combobox.tsx` | **Theme:** the Spacing collection includes every step shadcn uses; **exempt** the one class | shadcn uses 21 steps: 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 12, 16, 24, 44, 64, 72, 96. |
| `dark-variant-on-semantic` | 51 uses, 20 files | `dark:bg-input/30` ×10, `dark:aria-invalid:ring-destructive/40` ×9, `dark:hover:bg-input/50` ×3, `dark:bg-destructive/60` ×2, `dark:bg-transparent` ×2 | **Exempt** `src/components/ui/**` for this rule | It is systemic (two in five components), and moving it into the theme means inventing several semantic variables shadcn does not have, then rewriting 51 classes. Product code is still checked. |
| `unknown-class` | 36 uses, 17 files | `group` ×5, `peer` ×3, `group/<name>` and `peer/<name>` ×25, `toaster`, `ghost`, `origin-top-center` | Markers: **by design** (never flagged). `ghost`: **by design** (not read). `toaster`: **known class**. `origin-top-center`: **change** (delete it) | `origin-top-center` generates nothing in Tailwind 4.3.5, so deleting it renders the same. It is a bug upstream; worth reporting to shadcn. |
| `stray-theme-variable` | 0 in the starter | `shadcn add sidebar` would add 16 | **Theme:** the starter's Figma file has the sidebar and chart variables, so the theme already holds them | The fix for a later `shadcn add` is the rule's own advice. |
| `primitive-drift`, `theme-drift` | 0 | — | Nothing to decide | They compare files, not component code. |

**`primitive-class` in detail.**

- **Shadows, 38 uses in 29 files: theme.** The design system owns elevation. The starter's
  Figma file adds an `Elevation` collection of string variables named `shadow-2xs` to
  `shadow-2xl`, valued as Tailwind's defaults. The token build (PR #16, as it is) writes
  names in a Tailwind namespace with one value into `@theme`, so `shadow-xs` reads the
  design system's value and passes. Checked: with those variables in the theme, the shadow
  findings go away.
- **Bare `shadow`, 2 uses in `navigation-menu.tsx`: change to `shadow-sm`.** `shadow` reads
  `--shadow` from Tailwind's deprecated block, whose value is the same as `--shadow-sm`. Same
  CSS, and it leaves the deprecated name.
- **`rounded-xs`, 4 uses in 3 files: theme.** The Radius collection adds `radius-xs`.
- **`bg-black/50` (4 overlays), `text-white` (destructive button and badge), `bg-white`
  (slider thumb), 7 uses in 7 files: exempt by class.** The alternative is three new
  semantic variables (overlay, on-destructive, thumb) and seven edits to upstream code.
  Exempting them by class keeps the rule alive in those files: a `bg-blue-600` added to
  `button.tsx` is still a finding.

**What the starter seeds** in `.uxagent/config.json`:

```json
"tailwind": {
  "knownClasses": [{ "class": "toaster", "for": "Sonner's root; Sonner styles it" }]
},
"exemptions": [
  { "files": "src/components/ui/**", "rules": ["dark-variant-on-semantic"],
    "why": "shadcn's own dark-mode adjustments, kept as upstream writes them" },
  { "files": "src/components/ui/**", "rules": ["primitive-class"],
    "classes": ["bg-black/50", "text-white", "bg-white"],
    "why": "shadcn's overlays, destructive text, and slider thumb, kept as upstream writes them" },
  { "files": "src/components/ui/**", "rules": ["arbitrary-value"],
    "classes": ["rounded-[2px]", "rounded-[4px]", "rounded-[calc(var(--radius)-5px)]", "text-[0.8rem]", "p-[3px]",
                "ml-[-0.45rem]", "ml-[-0.35rem]", "mr-[-0.45rem]", "mr-[-0.35rem]",
                "shadow-[0_0_0_1px_var(--sidebar-border)]", "shadow-[0_0_0_1px_var(--sidebar-accent)]"],
    "why": "shadcn's fine tuning with no named equivalent, kept as upstream writes it" },
  { "files": "src/components/ui/combobox.tsx", "rules": ["off-scale-spacing"],
    "classes": ["h-[calc(--spacing(5.5))]"], "why": "shadcn's chip height, kept as upstream writes it" }
]
```

**What the starter changes** in its copies: `ring-[3px]` to `ring-3` (22), `shadow` to
`shadow-sm` (2), and `origin-top-center` deleted (1): 25 edits in 19 files, none of them visible.

**What the starter's theme must hold** for the starter to pass with `--strict`: the
`Elevation` shadows, `radius-xs`, and the 21 spacing steps.

A later `shadcn add` brings its own findings. They are deviations, so the run still exits 0;
`arbitrary-value` names the twin class where there is one, so the fix is quick. The
`design-add-components` skill should say this.

## Open questions

Each has a recommended answer. The first four are the issue's.

### 1. Property-specific namespaces

Use Tailwind 4's property namespaces (`--background-color-*`, `--text-color-*`)?

**Recommended: not now, and the validator needs nothing for them.** They work in Tailwind
4.3.5: with `--background-color-surface`, `bg-surface` exists and `text-surface` does not
(checked). That would turn "on-primary is a text colour" into a class that cannot be
written, which is what Figma scopes say. But shadcn's components use `--color-*` for
everything, so the starter cannot use them without rewriting components. The validator's
checks are built on the compiler, so they work either way. Later idea: the token build writes
property namespaces from Figma scopes (`TEXT_FILL` to `--text-color-*`) for projects that
are not on shadcn.

### 2. Which spacing steps are on-scale

The Figma file mirrors 29; the plan's example has 8.

**Recommended: whatever the Spacing collection holds, read from the export.** The validator
does not decide the scale; the design system does. For the shadcn starter, the collection must
include the 21 steps shadcn uses (listed above), or hundreds of spacing uses need decisions. An
8-step scale is a fine choice for a project that is not on shadcn.

### 3. Utilities or values

Does the validator restrict which utilities are allowed, or only values?

**Recommended: only values,** in the token categories, plus classes that generate nothing.
Layout utilities (`flex`, `grid`, `absolute`) carry no design value, and banning some would
be a style guide, not a design-system check. This matches the existing rules, which check
values in properties and never forbid a property.

### 4. The neutral fallback theme

What goes in the theme a project gets when it has no Figma file yet?

**Recommended: shadcn's neutral theme, written as aliases to Tailwind's neutral and red
palettes, shipped as a Figma-format export** (the zips the token build reads), not as a
`theme.css`. Its values are exactly Tailwind's (shadcn's `oklch(0.205 0 0)` is
`--color-neutral-900`, its light destructive is `--color-red-600`), so the aliases lose
nothing. Shipping zips means the token build writes the theme, and every check, including
`theme-drift`, works the same with or without a Figma file. It holds:

- every variable in shadcn's `theme-neutral`: 31 colours per mode (including `chart-1` to
  `chart-5` and the eight `sidebar-*`) and `radius`;
- `radius-xs` to `radius-xl`;
- the shadow scale `shadow-2xs` to `shadow-2xl`;
- the primitive collections, `Tailwind` (the colours the semantic tier aliases) and
  `Spacing` (at least the 21 steps).

### 5. Theme errors or deviations

**Recommended: errors**, as argued in
[Theme errors](#theme-errors-a-second-kind-of-error). The cost: a Tailwind upgrade that
changes a default fails CI until Figma is updated. That is the point of the check, and the
message says how to fix it.

### 6. Rule ids with or without a prefix

**Recommended: no prefix** (`primitive-class`, not `tw-primitive-class`). No existing id has
one, the ids describe what is wrong rather than the engine, and an id is forever. If a second
engine comes, the same ids can apply to it.

### 7. Exempting by class, or new semantic variables

For `bg-black/50`, `text-white`, `bg-white` in shadcn's components.

**Recommended: the new `classes` field on exemptions.** It is small, it keeps upstream code
as it is, and it keeps every other class in those files checked. A file-level exemption
would hide exactly the edits the rule is for (`bg-blue-600` in `button.tsx`).

### 8. Colour tolerance

**Recommended: sRGB, 8 bits, clip, ±1 per channel**, as described under `primitive-drift`.
To confirm before building: export the real `Tailwind` collection from the starter's Figma
file and run the comparison on it. If the mirror was made another way (for example from
Tailwind 3's hex values), the tolerance must change or the mirror must be redone; that run
will say which.

### 9. Which Tailwind API

**Recommended: `compile()` and one `build()`**, the public API, as described in
[How a class is judged](#how-a-class-is-judged-tailwinds-compiler). `__unstable__loadDesignSystem().candidatesToCss()`
answers per class and is what Tailwind's editor extension uses, but its name says it may
change without notice, and the issue asks for "whichever Tailwind version is installed".

### 10. Shadows: semantic or primitive

**Recommended: semantic**, through the `Elevation` collection (decision above). The issue
notes `shadow-*` is not semantic in shadcn today; making it semantic costs the starter one
collection and no component edits.

### 11. Telling custom primitives apart

PR #16 gives a custom primitive collection (`brand-500`) no tier, so the build writes it
like a semantic variable.

**Recommended: use `hidden`** (hidden from publishing in Figma), which the manifest already
records and `token-not-for-direct-use` already reads. The starter hides its primitives.
The alternative is a third tier value (`"tier": "custom"`), which is clearer in the config
but is one more thing to set; worth deciding together with UXA-22.

### 12. Running `design-tokens` from the validator

**Recommended: yes, as a command** (`--check --json`), because the script contract forbids
importing another script and a second reader of the export would drift. The cost is one
child process per run.

## Implementation plan

Depends on PR #16 (UXA-22) being merged: `tokens.engine`, `tier`, and the theme file.

### Files

| File | Change |
| --- | --- |
| `src/config/defaults.mjs`, `src/config/load.mjs` | `validate.tailwind` defaults and its key check; `exemptions[].classes`. |
| `schema/config.schema.json`, `docs/configuration.md` | The new options. |
| `scripts/design-tokens/index.mjs`, `build.mjs` | `--check` and `--check --json`: build in memory, compare with the theme file, report `primitives` and per-mode `aliases`. Writes nothing. |
| `agents/skills/design-tokens/SKILL.md` | `--check`, in a line. |
| `scripts/design-validator/settings.mjs` | `THEME_RULES`, `CLASS_RULES`, the new deviations, `GATE_RULES` with the theme errors, `STYLE_RULES` without the class and theme rules; `engine`; the "is a token" test; `tailwind` settings; exemptions with `classes`. |
| `scripts/design-validator/lib/tailwind.mjs` (new) | Find Tailwind per app; load `@tailwindcss/node` or `tailwindcss`; the two compilers; parse `tailwindcss/theme.css`; build classes and attribute the CSS to each. |
| `scripts/design-validator/lib/colors.mjs` (new) | Parse hex, `rgb()`, `oklch()`; convert to sRGB and OKLab; compare; nearest colour. |
| `scripts/design-validator/class-names.mjs` (new) | Find class lists in source files, as the table above says. Reuses the scanner in `inline-styles.mjs` (moved to `lib/scanner.mjs` so both use one copy) and `blankComments`. |
| `scripts/design-validator/classes.mjs` (new) | `primitive-class`, `arbitrary-value`, `off-scale-spacing`, `dark-variant-on-semantic`, `unknown-class`; the "not checked" count. |
| `scripts/design-validator/theme.mjs` (new) | `primitive-drift` and `theme-drift`: run `design-tokens --check --json`, compare, write the explanation and fixes. |
| `scripts/design-validator/plugin.mjs` | `stray-theme-variable`; the "is a token" test for `non-token-variable` and `local-token-override`. |
| `scripts/design-validator/validate.mjs` | Wire the new checks; print theme errors under their own heading; the "not checked" line; one line for each check that is off and why. |
| `agents/reference/design-in-code.md` | A "Tailwind projects" section: the rules table under `### Tailwind rules` (with `**Theme error.**` on the two), what is read, what is not checked, and the fixes. Update "Validation and linting" and "Exit codes and CI" for the second kind of error. |
| `agents/skills/design-validator/SKILL.md` | What it reads with the engine; the `validate.tailwind` keys; settling theme errors; replace the limit "Utility classes written in markup are not CSS the validator sees". |
| `agents/skills/design-add-components/SKILL.md` | One line: after `shadcn add`, run the validator and fix or exempt the new classes. |
| `test/docs/docs-agree.mjs` | Read the `### Tailwind rules` table; accept `**Theme error.**` as a gate marker. |
| `docs/architecture.md` | "The validator": the class and theme checks, the `--check` handoff, loading Tailwind by path. |
| `package.json` | `tailwindcss` and `@tailwindcss/node` as dev dependencies, pinned, for the tests only. Not `requires`, not a peer dependency. |
| `changes/<version>.json`, `CHANGELOG.md` | `npm run changes` after the last script or skill change; a line for people. |

### Order

1. Config keys, schema, configuration doc. Tests for the loader.
2. `design-tokens --check --json`, with tests in `test/design-tokens/check.test.mjs`
   (up to date; a hand edit; an export not built; primitives and aliases in every mode).
3. Settings: the rule lists and the "is a token" test, with the contract table and
   `docs-agree.mjs` in the same commit, so `npm run test:docs` keeps passing.
4. `lib/tailwind.mjs` and `class-names.mjs`, with unit tests: extraction (each row of the
   table, the `ghost` case, `defaultVariants`, template literals, Svelte and Vue), and class
   attribution against a known list.
5. The class rules, one commit each, each with a fixture that fails without it.
6. `stray-theme-variable`, then `primitive-drift` and `theme-drift`, with `lib/colors.mjs`.
7. The skill and contract text, architecture, the change log.
8. The starter check: a test that builds a project from the shadcn starter (once that
   template exists; until then, a fixture of six of shadcn's components covering every
   conflict above) and asserts `design-validator --strict` exits 0 with the seeded config.

### Tests

New suites in `test/design-validator/`, built on `makeProject` in `helpers.mjs`, with
`tailwindcss` linked into each temp project:

- `tailwind-classes.test.mjs`: per rule, a finding and its detail, a pass, the exemption
  with `classes`, and that a project without the engine gets none of these rules.
- `tailwind-theme.test.mjs`: `primitive-drift` (a changed colour with the three fixes and the
  aliasing list in both modes; a primitive Tailwind lacks; a spacing step); `theme-drift`
  (hand edit, missing, extra, not built); `stray-theme-variable`; exit codes; that theme
  errors cannot be exempted.
- `tailwind-setup.test.mjs`: Tailwind 3 or none exits 2 with the message; a customized
  `design-tokens` without `--check` turns the drift checks off with a line.
- `class-names.test.mjs`, `colors.test.mjs`: unit tests.
- `shadcn-starter.test.mjs`: the starter passes with `--strict`.

### Later ideas

Not in this issue; bullets for the **Later ideas** project if Morgan wants them.

- The token-usage rules on classes: `text-primary` where `--primary` is scoped to fills is
  `token-wrong-property`. The compiler already says which property and variable a class
  uses.
- `style-partial` on classes: `text-sm` without the matching `leading-*`.
- An `--fix` for `arbitrary-value` findings that have a twin class.
- Property namespaces from Figma scopes (question 1).

## How the numbers and claims were checked

All in a scratch folder, not committed:

- Tailwind 4.3.5's `theme.css` was parsed with PostCSS: 419 variables in `@theme` blocks,
  the layout described under `primitive-drift`.
- `compile()` from `@tailwindcss/node` was run on an entry with an `@import` of a theme
  file; it read the import and reported it through `onDependency`. `build()` on one compiler
  with all 1,480 distinct words of shadcn's sources took 79 ms; one class at a time took
  3.2 s.
- The two-compiler test for primitives was run on `bg-primary` (passes), `bg-blue-600`,
  `text-white`, `bg-black/50`, `shadow-md`, `rounded-lg` (flagged), `p-13`, `rounded-md`
  with the theme's radius (passes), and `nope` (unknown).
- Attribution by escaped selector agreed with `candidatesToCss()` on all 1,480 words but the
  18 marker classes.
- `ring-[3px]` and `ring-3` generate identical CSS; `origin-top-center` generates nothing;
  `--background-color-surface` makes `bg-surface` and not `text-surface`.
- `@tailwindcss/oxide`'s scanner returned `import`, `as`, `react`, `from` as candidates for
  `pagination.tsx`.
- The conflict counts came from a script that applies the extraction rules and both
  compilers to every `.tsx` file in shadcn's `new-york-v4` sources, with `tw-animate-css`
  1.4.0 imported. Without that import, 402 classes looked unknown instead of 36.

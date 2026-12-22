# Spec: Tailwind checks in the design validator (UXA-29)

Status: decided by Morgan on 2026-12-17 (see [Decisions](#decisions)), built, and shipped
in 0.1.0-alpha.2. UXA-33 changed the theme after this was written: it holds literal values
under namespaced variables (`--ds-*`) with an `@theme inline` bridge and no bare names,
and the validator gained `bare-theme-variable`. Where this spec and the contract in
`agents/reference/design-in-code.md` differ, the contract is right.

In a project whose styling engine is Tailwind, the validator checks the theme and the class
names, because neither Tailwind nor shadcn does. It compares the theme in code with the Figma
export and with the installed Tailwind, and it reads the classes in product code for
primitives, raw values, off-scale spacing, dark-mode logic, and classes that generate nothing.
Every finding is a deviation in the backlog, like every other finding: theme mismatches
included, so a run fails on them only as it fails on any deviation (a stale backlog, or
`--strict` without a rationale).

This spec builds on what is on main:

- **The token build** (PR #16, UXA-22): `tokens.engine: "tailwind"`, the implicit `Tailwind`
  collection, the namespaced tokens (`--ds-*`), and the bridge that maps Tailwind's and
  shadcn's names onto them. See "When `design-tokens` writes the theme" in
  [`configuration.md`](../configuration.md#when-design-tokens-writes-the-theme).
- **The starters spec** (PR #17, UXA-25/26/28): every prototype in a shadcn workspace gets
  Tailwind, Vue and plain ones included; Tailwind is detected per app from its
  `package.json` and global CSS; the starter ships pinned, unchanged copies of shadcn's
  components. See [`starters.md`](starters.md).
- **The shadcn quickstart Figma file** (`CyjGotTJ6Rzmqu2Xi2GxKg`, UXA-20/21): only two
  collections, `Tailwind` and `Theme`. See
  [`token-contract.md`](../shadcn-quickstart/token-contract.md).

It follows the rules in [`architecture.md`](../architecture.md#changing-the-validator) and
the validator contract,
[`design-in-code.md`](../../agents/reference/design-in-code.md#validator-contract).

Paths below are project paths with the default layout (`design-system/`, an app in `src/`),
unless they start with `scripts/`, `src/config/`, `agents/`, `test/`, or `docs/`, which are
paths in this repo.

### What changed since the first draft (2026-12-12)

- **No primitive export.** The `Tailwind` collection is never exported, so `primitive-drift`
  no longer compares a primitive export with Tailwind. It checks what the build already reads:
  every `Theme` variable that aliases a Tailwind variable, with the value Figma resolves it
  to, exactly against one shipped mapping of Tailwind's variables to their Figma values.
- **No `Spacing`, `Radius` or `Elevation` collection.** Spacing steps come from a default
  list that matches the Figma mirror's 35 steps. Radius is in `Theme` (`radius/xs` to
  `radius/4xl` and `radius/full`), so every `rounded-*` size is semantic. Shadows stay
  semantic, but come from the Figma effect styles, which the token build must learn to
  export ([decision 4](#4-shadows-are-theme-owned)).
- **Namespaced tokens and the bridge.** Token names keep the namespace again
  (`--ds-color-primary`), so the existing prefix test works. The bridge's names
  (`--color-primary` in `@theme inline`, `--primary` under `:root` and `.dark`) count as the
  token they map to, never as stray or unknown variables.
- **`figma-only/`** is left out by the starter's `exclude`, so the drift checks never see it.
- **Few edits to shadcn's copies.** The starter keeps its copies as upstream writes them
  (starters decision 2), except the 7 edits that move the overlay, destructive text and
  slider thumb onto theme colours ([decision 2](#2-the-overlay-and-white-get-theme-colours)).
  The first draft's other edits (`ring-[3px]` to `ring-3`, deleting `origin-top-center`)
  become seeded exemptions.
- **Every Tailwind app, every template.** Class lists are read from Vue templates, HTML and
  Svelte as well as JSX, and Tailwind is detected per app.
- **No `tier`.** The first draft depended on a `tier` setting that #16 dropped.

## Contents

- [How it turns on](#how-it-turns-on)
- [What it reads](#what-it-reads)
- [The checks](#the-checks)
- [Theme findings are deviations](#theme-findings-are-deviations)
- [What happens to the existing rules](#what-happens-to-the-existing-rules)
- [Config](#config)
- [Conflicts with shadcn's components](#conflicts-with-shadcns-components)
- [Decisions](#decisions)
- [Settled in this spec](#settled-in-this-spec)
- [Implementation plan](#implementation-plan)
- [How the numbers and claims were checked](#how-the-numbers-and-claims-were-checked)

## How it turns on

Two switches, one per kind of check:

- **The theme checks** (`primitive-drift`, `theme-drift`, `stray-theme-variable`) run when
  `tokens.engine` in `.uxagent/config.json` is `"tailwind"` and the `tokens` module is on.
  They check the project's one theme, so they run once per project.
- **The class checks** (`primitive-class`, `arbitrary-value`, `off-scale-spacing`,
  `dark-variant-on-semantic`, `unknown-class`) run per app, for every app that uses
  Tailwind. With `tokens.engine` `"tailwind"` they are on. Without it they are an opt-in,
  `validate.tailwind.classes: true` ([decision 5](#5-class-checks-without-the-engine-are-an-opt-in)).
  An app uses Tailwind when both hold, as the starters spec says (decision 5):
  - its `package.json` (the nearest one at or above the app's folder, up to the project
    root) lists `tailwindcss` in `dependencies` or `devDependencies`;
  - one of its global stylesheets imports Tailwind (`@import "tailwindcss"`, or
    `@import "tailwindcss/…"`).

  `apps[].stack.styling` is not read. A project in Production mode can have an app on
  Tailwind and another on CSS modules; the class checks run on the first only.

With no engine and no opt-in, the validator behaves exactly as today, except one line in
the summary when an app uses Tailwind:

```text
  The app `web` uses Tailwind, but its classes aren't checked. To check them, set `validate.tailwind.classes` to true in .uxagent/config.json. The first run lists every class that uses Tailwind's defaults where a design system would use its own theme (colour, radius, shadow): the backlog of what to move into the theme.
```

The setup skill makes the same offer. With the opt-in and no engine, every class rule runs.
`primitive-class` then flags Tailwind's own defaults in the semantic namespaces
(`bg-blue-600`, `rounded-lg`, `shadow-md`), and a project that wraps them in its own theme
(an `@theme` in its global CSS, or the token build with the engine) clears them.

For each Tailwind app, the validator needs Tailwind 4 where the app can resolve it:

- It resolves `tailwindcss/package.json` from the app's folder, so an app in a monorepo
  uses its own Tailwind. It reads the version from there.
- Tailwind 3 exits 2 ("could not run"):
  `` design-validator: the app `web` uses Tailwind 3.4.17. The Tailwind checks need Tailwind 4, whose theme is CSS. ``
  An app whose `package.json` lists `tailwindcss` but has no `node_modules` yet exits 2
  too, and says to install the app's dependencies.
- Tailwind is not added to the validator's `requires`. A project without Tailwind must not
  need it. The validator loads the project's own copy by path (`createRequire` from the app
  folder, then `import()` of the resolved file), the way it reads any project file. Loading a
  package by path is not an import by name, so `test/setup/packages.test.mjs` is unaffected;
  the code says why in a comment.

The two drift checks also need the token export and the `design-tokens` command. When
either is missing, those two checks are off and the summary says so on one line.

## What it reads

| Input | Where | Used by |
| --- | --- | --- |
| The Figma export | Each `*.zip` in `design-system/tokens/` (in the starter, `Theme.zip`; the `Tailwind` collection is never exported), read through `npx uxagent design-tokens --check --json` (see below) | `primitive-drift`, `theme-drift` |
| The theme | The file `tokens.css` names in the config (`design-system/tokens/theme.css` by default with the engine), bridge included | `theme-drift`, `stray-theme-variable`, the class checks |
| The token manifest | `manifest.json` in `design-system/tokens/`, or `validate.manifest` | the class checks and the existing rules (which names are tokens, which are `hidden`, and each token's bridge names) |
| Tailwind's own theme | `tailwindcss/theme.css`, resolved from each Tailwind app's folder | `primitive-drift`, the class checks |
| The global CSS | `validate.globalStylesheets`, plus the file `tailwind.css` names in a `components.json` at the project root or an app's root | detecting Tailwind, `stray-theme-variable`, and the class checks compile from it |
| Product code | Every Tailwind app's folder, skipping `validate.ignore` (details below) | the class checks |

### The Figma export, through the token script

The validator never parses the Figma export itself. The script contract lets a script import
only files in its own folder, and a second reader of the export would drift from the first.
Instead, the token script gets a read-only mode, and the validator runs it as a command, the
way `stack-setup` runs `uxagent setup` (through the bin of the package it imports
`uxagent/config` from):

```bash
npx uxagent design-tokens --check --json --tailwind-dir src
```

It runs the build in memory from the zips (unpacking them in memory too, so an export that
was dropped in but not built still counts), with the project's `tokens` settings, so
`exclude` leaves out `figma-only/` exactly as the build does. It writes nothing, and prints:

```json
{
  "engine": "tailwind",
  "theme": { "file": "design-system/tokens/theme.css", "upToDate": false,
    "differences": [
      { "name": "--ds-color-primary", "where": ".dark", "expected": "var(--color-neutral-200)", "actual": "var(--color-neutral-300)", "line": 41 },
      { "name": "--sidebar", "where": ":root, .dark", "expected": "var(--ds-color-sidebar)", "actual": null, "line": null }
    ] },
  "tailwind": {
    "file": "src/node_modules/tailwindcss/theme.css", "version": "4.3.5",
    "targets": [
      { "figma": "Tailwind/color/blue/600", "variable": "--color-blue-600", "type": "color",
        "figmaValue": "#1d4ed8", "tailwindValue": "oklch(54.6% 0.245 262.881)", "tailwindHex": "#155dfc",
        "differs": true, "missing": false, "nearest": { "figma": "Tailwind/color/blue/700", "hex": "#1447e6" } }
    ]
  },
  "aliases": [
    { "name": "--ds-color-primary", "collection": "Theme", "mode": "Light", "figma": "Tailwind/color/blue/600" },
    { "name": "--ds-color-ring", "collection": "Theme", "mode": "Light", "figma": "Tailwind/color/blue/600" }
  ],
  "problems": []
}
```

- `tailwind.targets` lists every Tailwind variable the export aliases, once each, with the
  value Figma resolves it to (the export carries it next to the alias) and the installed
  Tailwind's. `differs` and `missing` come from the build's own comparison
  (`compareWithTailwind` and the target check in `scripts/design-tokens/build.mjs`), so the
  validator and the build can never disagree. `nearest` is given for colours that differ.
- `aliases` lists every alias to a Tailwind variable in every mode. The manifest keeps only
  the default mode's `aliasOf`, which is not enough to list what points at a primitive in
  Dark.
- `problems` holds what would stop the build (a target Tailwind lacks is already one). With
  problems, `theme` is left out: there is nothing to compare.
- `--tailwind-dir <dir>` reads `tailwindcss` from that folder instead of the project root.
  The validator passes each Tailwind app's folder and runs the command once per distinct
  installed Tailwind (usually one).
- `--check` without `--json` prints the same as a sentence or two and exits 1 when the theme
  is out of date or a target differs, so a person can run it too.

A customized `design-tokens` made before this release has no `--check`. The validator then
says so and turns the two drift checks off; it does not fail.

### Product code: where class names are found

Files: every file in a Tailwind app's folder of these types, skipping `validate.ignore`:
`.jsx`, `.tsx`, `.js`, `.mjs`, `.ts`, `.mts` (class lists often live in a `variants.ts`),
`.html`, `.svelte`, `.vue`, `.astro`, and any `validate.componentExtensions`. A plain
prototype's `index.html` counts. In style files the validator already reads, `@apply` lists
count too.

Class lists are read from:

| Written as | Read |
| --- | --- |
| `className="…"`, `class="…"` (JSX, HTML, Vue and Svelte templates, Astro), `className={'…'}`, `` className={`…`} `` | The string. In a template literal, only the parts outside `${…}`. |
| `className={cn(…)}`, and calls to `cn`, `clsx`, `classnames`, `cx`, `twMerge`, `twJoin`, anywhere | Each string argument, and strings reached through `&&`, `\|\|`, `??`, `? :`, arrays, and the keys of an object argument (`{ 'p-2': active }`). Not the arguments of other calls nested inside (`buttonVariants({ variant: 'ghost' })`), and not a string compared with `===` or `!==`. |
| `cva(base, { variants, compoundVariants })` and `tv(…)` | The base string, every value under `variants.<name>.<value>`, and `class`/`className` in each compound variant. Not `defaultVariants`. |
| Vue `:class="…"` and `v-bind:class="…"` | The expression, as for `cn(…)` above: a string, an array (`['p-2', active && 'ring']`), or an object's keys (`{ 'bg-primary': active }`). |
| Svelte `class:name={…}` and `class:name` | `name`. |
| Astro `class:list={…}` | As for `cn(…)` above. |
| `@apply …;` in CSS | The list. |

A class list is split on whitespace outside brackets, so `[&_svg:not([class*='size-'])]:size-4`
is one class.

The scanner is the one `inline-styles.mjs` already has (strings, template literals,
comments, regular expressions, JSX tags and text), with `blankComments` from
`components.mjs`, moved to `lib/scanner.mjs` so both use one copy. For `.vue`, `.svelte`
and `.astro`, the template part is read as markup (attributes in tags) and the script part
as code; `.html` is markup with `<script>` read as code. No parser package.

What is skipped and counted, never evaluated, as for inline styles: a `${…}` part of a
template literal, a class list held in a variable (`className={styles}`, `:class="styles"`),
and a class list built by a call to a function the validator doesn't know. When there are
any, the summary has one line:

```text
  12 class names in 5 files were not checked, because they are built at run time (a variable, `${…}`). Check them by hand; see "Tailwind projects" in the validator contract (design-in-code.md in uxagent's reference docs).
```

Why not Tailwind's own scanner (`@tailwindcss/oxide`, `Scanner.getCandidatesWithPositions`):
it takes every word in a file as a possible class (`import`, `from`, `react`), which is right
for generating CSS and wrong for telling a typo from prose. It cannot support `unknown-class`.

### How a class is judged: Tailwind's compiler

Every class check asks the project's own Tailwind what a class generates, instead of copying
Tailwind's utility tables into the validator. Per Tailwind app:

1. **Load the compiler from the project.** Prefer `compile()` from `@tailwindcss/node`,
   resolved from the app's folder: it resolves `@import` and `@plugin` the way the project's
   build does. Every Tailwind 4 build tool (`@tailwindcss/vite`, `@tailwindcss/postcss`,
   `@tailwindcss/cli`) depends on it. If it is missing, use `compile()` from `tailwindcss`
   with a `loadStylesheet` the validator writes (resolve the id from the importing file's
   folder; `tailwindcss` and `tailwindcss/*` from the package folder).
2. **Compile the app's entry stylesheet:** the global CSS that imports `tailwindcss` (see
   [Config](#config)). It imports `theme.css`, so the bridge's `@theme inline` names are in
   the compiler's theme and `bg-primary` generates CSS. This matters for imports too:
   shadcn's global CSS imports `tw-animate-css`. Compiled from a bare `@import "tailwindcss"`,
   366 of shadcn's class uses (`animate-in`, `fade-in-0`, `zoom-out-95`) would look unknown.
3. **Build every class at once.** `build(classes)` returns the CSS of all of them. A class
   generated something when a rule's selector contains it, escaped as CSS escapes it
   (`.ring-\[3px\]`), not followed by another name character. Marker classes (`group`,
   `peer`, `group/<name>`, `peer/<name>`) generate no rule of their own and are known by name.
   `build()` adds to what it built before, so one call with every class is both correct and
   fast; one call per class is slow (3.2 s for 1,480 classes, against 79 ms for one call).
4. **A second compiler, without the primitives that must be semantic.** Same entry, but
   Tailwind's default theme loses its variables in the namespaces of
   `validate.tailwind.semantic` (`--color-*` and `--radius-*` by default), and the bridge
   names of tokens the manifest marks `hidden` are left out of `@theme inline`. A class that
   generates CSS in the first compiler and nothing in the second reads a primitive.

Tested on Tailwind 4.3.5 with shadcn's 50 components: this matches
`candidatesToCss()` from Tailwind's `__unstable__loadDesignSystem` on every class except
the marker classes. That API returns `null` per class directly and is just as fast (88 ms),
but it is marked unstable, so the public API is used.

## The checks

Eight rules, each with a new id, all deviations. Ids follow the existing style: lowercase, hyphenated, saying what is wrong, no
engine prefix.

| Rule | Kind | Compares | Catches |
| --- | --- | --- | --- |
| `primitive-drift` | Deviation | The values Figma gives the Tailwind variables the theme aliases vs. the shipped mapping of Tailwind to Figma values | The Figma mirror out of date after a Tailwind upgrade, a primitive edited in Figma |
| `theme-drift` | Deviation | What the token build would write from the export vs. the theme file | Hand edits to the theme, Figma changes not built yet |
| `stray-theme-variable` | Deviation | The global CSS vs. the theme | Variables `shadcn add` wrote into the global CSS |
| `primitive-class` | Deviation | Product code | `bg-blue-600`, `text-white`, where the category must be semantic |
| `arbitrary-value` | Deviation | Product code | `p-[13px]`, `bg-[#ff0000]` |
| `off-scale-spacing` | Deviation | Product code | `p-13`, outside the mirrored spacing steps |
| `dark-variant-on-semantic` | Deviation | Product code | `dark:bg-input/30`: theme logic written around the semantic tier |
| `unknown-class` | Deviation | Product code | Classes that generate nothing |

Detail strings follow the contract's rule for rationale: they name the class or variable
and what is wrong, and nothing that changes when unrelated code or theme values change. A
class is quoted as written, variants included. One entry per class per line.

### `primitive-drift`

**Kind:** deviation.

**The mapping.** uxagent ships one file, `scripts/design-tokens/tailwind-figma.json`, that
gives each Tailwind variable its exact Figma value for one Tailwind version:

```json
{ "tailwind": "4.3.5",
  "values": {
    "--color-neutral-900": { "figma": "#171717", "tailwind": "oklch(20.5% 0 0)" },
    "--spacing": { "figma": 4, "tailwind": "0.25rem" } } }
```

It is written once, from the starter's Figma file, by a tool in `tools/`, so the rounding in
that file is the reference. Every project's Figma file, from the starter or not, must match
it exactly: nobody should change Tailwind's variables in Figma. Code is never flagged for
Tailwind's values. The installed Tailwind is always right; this rule finds errors in the
Figma file only.

**Compares**, exactly, with no tolerance:

1. **Figma against the mapping.** Each entry of `tailwind.targets` from
   `design-tokens --check --json`: the value Figma resolves an alias to (`figmaValue`) with
   the mapping's `figma` for that variable. A colour is compared as 8-bit hex with alpha, a
   number as a number.
2. **Tailwind against the mapping.** The installed Tailwind's value for each variable the
   export aliases with the mapping's `tailwind`, as text. A difference means a Tailwind
   release changed a default: the mapping is updated in a uxagent release, and until then
   the finding says the mapping is for another Tailwind version.

A Tailwind variable the export doesn't alias is not checked, because the `Tailwind`
collection is never exported: only the values the theme uses can show in code. A target
Tailwind doesn't define at all is not this rule's: the build stops on it, so it is a
`theme-drift` finding (the theme can't be built) with the build's own message.

To check when building it: whether the starter's Figma values equal a plain conversion of
Tailwind's OKLCH (the build's `oklchToRgb`). If they do, the mapping is computed from the
installed Tailwind and nothing is shipped; the comparison stays exact. The token build's
own warning (`COLOR_TOLERANCE`, 3) moves to the same comparison, so the build and the
validator agree.

**Findings**, one per Tailwind variable, on the line of the first alias to it in the
unpacked `Theme` mode file:

- `` `Tailwind/color/blue/600` (`--color-blue-600`) is #1d4ed8 in Figma; Tailwind's value is #155dfc (oklch(54.6% 0.245 262.881)). ``
- `` `--color-blue-600` is oklch(55% 0.25 262) in the installed Tailwind 4.4.0; uxagent's mapping is for Tailwind 4.3.5 (oklch(54.6% 0.245 262.881)). ``

**The explanation and the fixes** print once, after the findings, for every changed
primitive together. Simplest first:

```text
design-validator: 1 Tailwind value in Figma differs from Tailwind 4.3.5.
  Tailwind's defaults are the primitive tier, and Tailwind writes them, not the token build.
  So code shows Tailwind's value while Figma shows another. Fix it in Figma, one of three ways:
  1. Restore Tailwind's value. Set `Tailwind/color/blue/600` to #155dfc.
  2. Point the variables that use it at another Tailwind colour instead. Closest to
     #1d4ed8: `Tailwind/color/blue/700` (#1447e6). These use `Tailwind/color/blue/600`:
       `color/primary` (Theme, Light), `color/ring` (Theme, Light)
  3. If no Tailwind colour fits, make your own palette in its own collection, with names
     Tailwind does not use (`color/brand/600`), and point those variables at it. Export that
     collection too; the token build writes it.
  Then export again and run `npx uxagent design-tokens`.
```

The aliasing list comes from `aliases`, shown by their Figma names. The closest Tailwind
colour is the one with the smallest OKLab distance to the Figma value; it is printed only
for colours. After a Tailwind upgrade that changes a default, the advice is instead to
update uxagent, then set the Figma variables it lists.

**Config:** none.

**False positives:** a Figma file in Display P3 holds unclipped values; the export's
`colorSpace` says so, and the comparison then converts to P3 instead of clipping (a change
to `compareWithTailwind`, so the build agrees).

**Contract and backlog:** a deviation, in the backlog. It can be exempted with a reason,
for example while Figma catches up with a Tailwind upgrade.

### `theme-drift`

**Kind:** deviation.

**Compares.** The `theme.differences` from `design-tokens --check --json`: every
declaration the build would write (each mode block, the bridge's plain names under `:root`
and each mode's selector, `@theme inline`, and each `@utility` from `styles.json`) against
what the theme file holds. The token script parses both sides with the reader the alpha
guard already uses (`readDeclarations` in `guard.mjs`), so comments and formatting do not
count. Variables the config excludes (`figma-only/*` in the starter) are in neither side.

**Findings**, on the line in the theme file (or line 1 for something missing):

- `` `--ds-color-primary` under `.dark` is `var(--color-neutral-300)` in theme.css, and the export makes it `var(--color-neutral-200)`. ``
- `` `--sidebar` under `:root, .dark` is missing from theme.css; the export has it. ``
- `` `--ds-color-brand` under `:root` is in theme.css, but not in the export. ``
- When the build would stop, its problems, one per line, on line 1 of the theme file.

One line of advice after them:

```text
  theme.css is generated. If it was edited by hand, make the change in Figma instead. Then run `npx uxagent design-tokens`, which also builds any export not built yet.
```

**Config:** none.

**False positives:** none expected: both sides come from the same code. A project that
customized `design-tokens` gets its own build compared, which is right.

**Contract and backlog:** a deviation. It replaces the contract's line "The validator
never checks it" for the theme file, with the engine: the theme is still never linted by
the style rules, only compared with its source.

### `stray-theme-variable`

**Kind:** deviation.

**Compares.** Every custom property declared in a global stylesheet, in any rule or inside
`@theme` or `@theme inline`, with the theme. Runs as a Stylelint rule in `plugin.mjs` on the
`global` kind of file, so it shows in the editor too. The theme file itself is never read
by this rule, so the bridge's names, which live there, are never stray.

**Findings**, on the declaration:

- A name the theme also declares, the bridge's names included (an override):
  `` `--primary` in the global CSS overrides the design system's theme.css. ``
- A name the theme does not declare:
  `` `--sidebar` is a theme variable in the global CSS, outside the design system's theme.css. ``

The fix, in the contract and in the summary's pointer: add the variables to the `Theme`
collection in Figma, export, run `npx uxagent design-tokens`, then delete them from the
global CSS. The bridge then gives them their plain and Tailwind names. `shadcn add sidebar`
is the common case: its registry item carries 16 variables, 8 per mode, plus their
`@theme inline` lines, written into the file `components.json` names. This is why
`components.json` must name the global CSS, never the theme file: shadcn writes into the
file it names, and an edit to the theme is a `theme-drift` error.

**Config:** `validate.allowedVariables` (existing) skips names a framework sets, such as
`--tw-*`.

**False positives:** none known. The starter's global CSS holds no variables (starters spec,
"The global CSS": "declares no theme variables of its own").

### `primitive-class`

**Kind:** deviation.

**Compares.** A class that generates CSS with the project's full theme and nothing with the
second compiler. See [How a class is judged](#how-a-class-is-judged-tailwinds-compiler).

**Finding:** `` `bg-blue-600` reads a Tailwind primitive; colour comes from the semantic tier. ``
The category word (colour, radius, shadow) is the namespace the class reads; the validator finds it
by building the class against a theme with only that namespace taken out, so the detail
never names a value. For a class that names a primitive with a modifier (`bg-black/50`), the
base colour is what is reported.

**Config:** `validate.tailwind.semantic`, the namespaces that must be semantic. Default:
`["color", "radius", "shadow", "inset-shadow", "drop-shadow", "text-shadow"]`. Everything
else (spacing, type scale, weights, leading, tracking, breakpoints, containers, blur, easing,
animation) may be used straight from Tailwind's defaults, because the Figma file mirrors
them in the `Tailwind` collection. Shadows come from the theme once the token build exports
the Figma effect styles ([decision 4](#4-shadows-are-theme-owned)). Type is semantic in the theme
(`text/*`, `font-weight/*` in `Theme` alias Tailwind's), and the bridge redefines those
names, so `text-sm` reads the theme either way.

**False positives:**

- Keywords that are not theme values (`bg-transparent`, `text-current`, `border-inherit`)
  read no theme variable and pass.
- Every `rounded-*` size the `Theme` collection defines (`xs` to `4xl`, `full`) passes,
  because the bridge maps it. A size it doesn't define falls back to Tailwind's default and
  is flagged.
- A project's own palette: `--ds-color-brand-500` is written by the build, and the
  bridge maps `--color-brand-500` onto it, so `bg-brand-500` generates CSS. It is a
  primitive when the manifest marks it `hidden` (hidden from publishing in Figma, as
  palettes usually are), and passes when it isn't: publishing a variable is how Figma says
  designers may use it directly.

### `arbitrary-value`

**Kind:** deviation.

**Compares.** A class whose value is in square brackets (`p-[13px]`), or an arbitrary
property (`[padding:13px]`), when both hold:

1. **The utility is in a token category**, the same families the existing value rules cover:
   colour (any colour utility), spacing (`p*`, `m*`, `gap*`, `space-*`), radius
   (`rounded*`), shadow (`shadow`, `inset-shadow`, `drop-shadow`), type (`text-` with a size,
   `font`, `leading`, `tracking`), and border, ring, and outline widths. Sizes, positions,
   transforms, grid templates, transitions, and `z-` are not checked, as `raw-spacing` does
   not check `width`.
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
inside an arbitrary value. `<n>` (without its sign) must be one of
`validate.tailwind.spacingSteps`. This catches spacing in sizes and positions too, because
Tailwind uses the same scale there and the Figma file binds widths and heights to the same
variables.

**The steps** default to the 35 the starter's `Tailwind` collection mirrors, which are
Tailwind's named spacing scale: 0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7, 8, 9, 10, 11, 12,
14, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 72, 80, 96 (and `px`, which is not a
multiple). They can't be read from the export, because the `Tailwind` collection is never
exported. They include the 21 steps shadcn uses.

**Finding:** `` `p-13` is spacing step 13, which is not on the design system's spacing scale. ``

**Config:** `validate.tailwind.spacingSteps`, a list of numbers. A design system with its
own scale (8 steps, say) sets it here and in its Figma mirror.

**False positives:** `p-px` (1px) and `p-0` are not multiples of `--spacing` in the
generated CSS and pass. An arbitrary length (`p-[13px]`) is `arbitrary-value`'s, not this
rule's, so it is never reported twice.

### `dark-variant-on-semantic`

**Kind:** deviation.

**Compares.** A class with `dark` anywhere in its variant chain (`dark:hover:bg-input/50`,
`dark:data-[state=checked]:bg-primary`) whose utility sets a colour, a shadow or a radius (the
namespaces of `validate.tailwind.semantic`), read from the CSS the class generates (a
colour property, including Tailwind's `--tw-ring-color`, `--tw-shadow-color` and the like;
`box-shadow`; `border-radius`). The dark variant is found by name: the `dark` variant, and a custom
variant the entry stylesheet declares with `@custom-variant dark` (the starter declares
`@custom-variant dark (&:is(.dark *));`).

**Finding:** `` `dark:bg-input/30` changes a colour for dark mode in the class. Put the dark value in the theme's Dark mode instead. ``

**Why:** the semantic tier already switches by mode (`.dark` in the theme). A `dark:` colour
in a class is a second theme, outside Figma and outside the validator's view of the theme.
The Figma file shows what this costs: it needs ten `figma-only/` helper variables to draw
what shadcn's `dark:` classes do.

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

## Theme findings are deviations

`primitive-drift` and `theme-drift` are deviations like the rest: in the backlog, exempted
only with a reason, and failing a run only as any deviation does. The validator keeps one
kind of error, the scoping error; `GATE_RULES` doesn't change. In the summary, the two
rules' findings come first, under their own heading, because their fix is in Figma or a
rebuild, not in code. A new `THEME_RULES` names them for that.

## What happens to the existing rules

With the namespaced build, every token keeps the prefix (`--ds-`), so
`settings.prefix` still says what a token is. With the engine, `isNamespaceVar` becomes
"is a token" and also accepts:

- **a bridge name**, which counts as the token it maps to. The manifest records them: each
  entry gets `bridge`, the names the build mapped onto it
  (`"--ds-color-primary": { …, "bridge": ["--color-primary", "--primary"] }`). So
  `var(--primary)` in a chart's CSS is the token `--ds-color-primary`, and the
  token-usage rules (`token-wrong-property`, `token-not-for-direct-use`, and the rest) judge
  it by that token's scopes and flags. This is the bridge being expected, as UXA-22 decided.
- a Tailwind theme variable in a namespace that may be primitive (not in
  `validate.tailwind.semantic`): `--spacing`, `--breakpoint-*`, `--shadow-*`, and so on;
- `--tw-*`, which Tailwind sets.

So `non-token-variable` flags a Tailwind primitive in a semantic namespace read with `var()`
in CSS (`var(--color-blue-600)`), with the detail
`` `--color-blue-600` is a Tailwind primitive; use a semantic variable from theme.css. ``
`local-token-override` uses the same test, so a component that sets `--primary` locally is
an override of the token. The token-usage rules, `style-partial`, and the scoping rules
otherwise read CSS as before. None of them reads classes (see [later ideas](#later-ideas)).

The manifest's new `bridge` field is written by `design-tokens` only with the engine. The
manifest check in `build.mjs` (`'type' in v`) still accepts it, and a manifest without it
(built before this release) means no bridge names are known: the validator then says, once,
to run `npx uxagent design-tokens` again.

## Config

New keys, all under `validate.tailwind`.

| Option | Type | Default | What it does |
| --- | --- | --- | --- |
| `validate.tailwind` | object | `{}` | Settings for the Tailwind checks. |
| `validate.tailwind.classes` | true, false, or `null` | `null`: on with `tokens.engine` `"tailwind"`, off without | Whether the class checks run in apps that use Tailwind. Set `true` to check them without the engine. |
| `validate.tailwind.entry` | path, list of paths, or `null` | `null`: for each app, the stylesheet among `validate.globalStylesheets` and `components.json`'s `tailwind.css` that is in its folder and imports `tailwindcss` | The stylesheet Tailwind compiles from, for the class checks. |
| `validate.tailwind.semantic` | list of Tailwind namespaces | `["color", "radius", "shadow", "inset-shadow", "drop-shadow", "text-shadow"]` | Namespaces a class must take from the semantic tier, never from Tailwind's defaults. Read by `primitive-class`, `dark-variant-on-semantic`, and the "is a token" test. |
| `validate.tailwind.spacingSteps` | list of numbers | the 35 steps of Tailwind's named scale (see `off-scale-spacing`) | The on-scale spacing steps. |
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
mapped as the token build writes it, and `tw-animate-css` imported. The counts are from the
first draft.

**The principle for deciding:** the starter ships pinned copies of shadcn's components
(starters decision 2), so re-adding a component or comparing with upstream stays easy. A
copy is edited only where the design system must own a value shadcn hard-codes: the 7
edits of [decision 2](#2-the-overlay-and-white-get-theme-colours). The refresh tool
re-applies them after each refresh, as a small patch, and fails if one no longer applies.
Everything else is solved in the theme, in the rule's defaults, or with an exemption the
starter seeds, narrowed to the folder and, where possible, to the classes.

The folder is the one `components.json` names under `aliases.ui`, as a project path:
`src/components/ui/` in a React prototype or a Production app at `src`. Setup writes the
exemptions with the app's real path.

| Rule | Found | Examples | Decision | Why |
| --- | --- | --- | --- | --- |
| `primitive-class` | 49 uses, 31 files | `shadow-xs` ×15, `shadow-md` ×8, `shadow-lg` ×6, `rounded-xs` ×4, `bg-black/50` ×4, `text-white` ×2, `bg-white` ×1 | **Theme** for shadows (38) and `rounded-xs` (4); **change** the other 7 to three new theme colours | Shadows pass once the token build exports the effect styles. `rounded-xs` is in `Theme`. The 7: [decision 2](#2-the-overlay-and-white-get-theme-colours). |
| `arbitrary-value` | 109 bracketed values, 34 files. In the rule's scope: 38 uses, 22 files | `ring-[3px]` ×22 (19 files), `rounded-[2px]` ×3, `rounded-[calc(var(--radius)-5px)]` ×3, `ml-[-0.45rem]`, `p-[3px]`, `text-[0.8rem]` ×2, `shadow-[0_0_0_1px_var(--sidebar-border)]` ×2 | **Relax** the rule to token categories (done above: drops 71 uses such as `min-w-[8rem]` ×7, `h-[1.15rem]`, `transition-[color,box-shadow]` ×12, `bg-[Canvas]`); **exempt** the 38 by class | shadcn's fine tuning. `ring-[3px]` has a twin, `ring-3`, but the copies stay unchanged. |
| `off-scale-spacing` | 1 use, 1 file | `h-[calc(--spacing(5.5))]` in `combobox.tsx` | **Default steps** cover the other 21 steps shadcn uses; **exempt** the one class | 5.5 is not a step of Tailwind's named scale. |
| `dark-variant-on-semantic` | 51 uses, 20 files | `dark:bg-input/30` ×10, `dark:aria-invalid:ring-destructive/40` ×9, `dark:hover:bg-input/50` ×3, `dark:bg-destructive/60` ×2, `dark:bg-transparent` ×2 | **Exempt** the components folder for this rule | It is systemic (two in five components), and moving it into the theme means new semantic variables shadcn does not have (the Figma file's ten `figma-only/` helpers), then rewriting 51 classes. Product code is still checked. |
| `unknown-class` | 36 uses, 17 files | `group` ×5, `peer` ×3, `group/<name>` and `peer/<name>` ×25, `toaster`, `ghost`, `origin-top-center` | Markers: **by design** (never flagged). `ghost`: **by design** (not read). `toaster`: **known class**. `origin-top-center`: **exempt** by class | `origin-top-center` generates nothing in Tailwind 4.3.5: a bug upstream, worth reporting to shadcn. |
| `stray-theme-variable` | 0 in the starter | `shadcn add sidebar` would add 16 | **Theme:** the starter's `Theme` collection has the sidebar and chart variables, so the theme already holds them | The fix for a later `shadcn add` is the rule's own advice. |
| `primitive-drift`, `theme-drift` | 0 | — | Nothing to decide | They compare files, not component code. A build of Morgan's real `Theme` export found no Figma value that differs from Tailwind's (UXA-22). |

**What the starter seeds** in `.uxagent/config.json`, beside the `validate` settings the
starters spec already gives:

```json
"tailwind": {
  "knownClasses": [{ "class": "toaster", "for": "Sonner's root; Sonner styles it" }]
},
"exemptions": [
  { "files": "src/components/ui/**", "rules": ["dark-variant-on-semantic"],
    "why": "shadcn's own dark-mode adjustments, kept as upstream writes them" },
  { "files": "src/components/ui/**", "rules": ["arbitrary-value"],
    "classes": ["ring-[3px]", "rounded-[2px]", "rounded-[4px]", "rounded-[calc(var(--radius)-5px)]", "text-[0.8rem]", "p-[3px]",
                "ml-[-0.45rem]", "ml-[-0.35rem]", "mr-[-0.45rem]", "mr-[-0.35rem]",
                "shadow-[0_0_0_1px_var(--sidebar-border)]", "shadow-[0_0_0_1px_var(--sidebar-accent)]"],
    "why": "shadcn's fine tuning, kept as upstream writes it" },
  { "files": "src/components/ui/combobox.tsx", "rules": ["off-scale-spacing"],
    "classes": ["h-[calc(--spacing(5.5))]"], "why": "shadcn's chip height, kept as upstream writes it" },
  { "files": "src/components/ui/**", "rules": ["unknown-class"],
    "classes": ["origin-top-center"], "why": "a no-op class in shadcn's source, kept as upstream writes it" }
]
```

The class lists are generated by the refresh tool (starters spec, decision 2) from the
pinned copies, so a refresh that brings a new arbitrary value updates the seed in the same
change, and the starter test below catches one that doesn't.

**What the starter's theme must hold** for the starter to pass with `--strict`, beyond what
the `Theme` collection has today (radius `xs` to `4xl` and `full`, the sidebar and chart
colours):

- three colours, with working names `overlay` (black at 50% in both modes),
  `on-destructive` (white) and `thumb` (white), bound in the Figma file where it now uses
  `color/black` and `color/white` as listed exceptions;
- the shadows `shadow-2xs` to `shadow-2xl`, from the effect styles, through the token build.

A later `shadcn add` brings its own findings. They are deviations, so the run still exits 0;
`arbitrary-value` names the twin class where there is one, so the fix is quick. The
`design-add-components` skill should say this.

## Decisions

Morgan decided these on 2026-12-17. Each is also a comment on UXA-29.

### 1. Theme drift is a deviation

`primitive-drift` and `theme-drift` go in the backlog like other findings. They can be
exempted with a reason, for example during a Tailwind upgrade, and don't fail the run on
their own. See [Theme findings are deviations](#theme-findings-are-deviations).

### 2. The overlay and white get theme colours

shadcn's `bg-black/50` (dialog, sheet, drawer and alert-dialog overlays), `text-white`
(destructive button and badge) and `bg-white` (slider thumb) move onto three new `Theme`
colours, so designers own them in Figma. The starter's copies change in those 7 places, and
the refresh tool re-applies the edits. The exemption `classes` field stays, for the
`arbitrary-value` and `unknown-class` findings.

### 3. Colours match exactly

No tolerance. Figma's values must equal one shipped mapping of Tailwind's variables to
Figma values, and Tailwind's own values are never wrong. See
[`primitive-drift`](#primitive-drift).

### 4. Shadows are theme-owned

`shadow` is a semantic namespace, like colour and radius. This needs new work in the token
build: export the Figma effect styles (`shadow/2xs` to `shadow/2xl`) as
`--<namespace>-shadow-*` and bridge them to Tailwind's `--shadow-*`. Effect styles aren't in
the variables export, so this goes through `styles.json` or a new reader. It is part of
UXA-29 (Morgan, 2026-12-17). Until it ships, shadcn's 38 shadow
uses are findings, so it should land before or with the class checks.

### 5. Class checks without the engine are an opt-in

A big backlog on an existing codebase is fine: it is the list of what to move from generic
Tailwind into the project's own system. So without the engine the class checks are offered
(the summary line and the setup skill) and turned on with `validate.tailwind.classes`. Once
on, every class rule runs, `primitive-class` included. UXA-30 should make this offer part
of onboarding an existing codebase.

### 6. No exemptions for shadcn's fine tuning

Morgan, 2026-12-17: a value that isn't in the theme is flagged, bracketed ones included,
and the fix is a theme token that can be changed in one place. So the starter seeds no
exemptions. The starter's copies move onto theme tokens instead, as in decision 2, through
`THEME_EDITS` in `tools/refresh-shadcn.mjs`, which every refresh re-applies. Added to the
Figma file's `Theme` collection on 2026-12-17 (Claude, with Morgan's go-ahead), with
decision 2's three colours:

| Variable | Value (Light / Dark) | Replaces |
| --- | --- | --- |
| `color/overlay` | black at 50% | `bg-black/50` |
| `color/destructive-foreground` | white | `text-white` on destructive |
| `color/slider-thumb` | white | `bg-white` |
| `color/bubble-primary` | #E8E8E8 / #2E2E2E | `bg-[oklch(from var(--primary) 0.93 …)]` and its `dark:` twin |
| `color/bubble-primary-hover` | #D7D7D7 / #3A3A3A | `bg-[oklch(from var(--primary) 0.88 …)]` and its `dark:` twin |
| `color/bubble-secondary-hover`, `color/bubble-muted-hover` | #E7E7E7 / #2F2F2F | `bg-[color-mix(… 5%)]` |
| `radius/checkbox` | 4 | `rounded-[4px]` |
| `radius/kbd` | 5 | `rounded-[calc(var(--radius)-5px)]` |
| `ring-width/focus` | 3 | `ring-[3px]`, `ring-3` (also the spread of the `ring/focus` and `ring/invalid` effect styles) |
| `border-width/indicator` | 1.5 | `border-[1.5px]` |
| `text/calendar-label` | 12.8 | `text-[0.8rem]` |
| `spacing/tabs-inset`, `spacing/kbd-offset`, `spacing/button-offset` | 3, 5.6, 7.2 | `p-[3px]`, `-0.35rem`, `-0.45rem` margins |
| (none: `radius/xs` is 2px) | | `rounded-[2px]` → `rounded-xs` |

And two effect styles, `shadow/sidebar-outline` and `shadow/sidebar-outline-hover` (0 0 0
1px in `color/sidebar-border` / `color/sidebar-accent`), for the sidebar's outline variant.
The bridge learns Tailwind's `ring-width`, `border-width` and `outline-width` namespaces, so
`ring-focus` and `border-indicator` work. The bubble colours are the neutral theme's results
of shadcn's formulas; a designer now sets them directly.

On the starter with every component, `arbitrary-value` goes from 45 to 0. Left: 2 bare
`shadow` (`primitive-class`), 55 `dark-variant-on-semantic`, 6 `unknown-class`, 2
`off-scale-spacing`, and sonner's 4 `non-token-variable`.

## Settled in this spec

Decided here, with the reason. The first four are the issue's open questions.

- **Property-specific namespaces** (`--background-color-*`, `--text-color-*`): not now, and
  the validator needs nothing for them. They work in Tailwind 4.3.5 (with
  `--background-color-surface`, `bg-surface` exists and `text-surface` does not), but
  shadcn's components use `--color-*` for everything, so the starter can't use them without
  rewriting components. The checks are built on the compiler, so they work either way.
- **Which spacing steps are on-scale:** Tailwind's named scale, the 35 steps the Figma file
  mirrors, which cover the 21 shadcn uses. A system with its own scale sets
  `validate.tailwind.spacingSteps`. The validator doesn't decide the scale; the design system
  does.
- **Utilities or values:** only values, in the token categories, plus classes that generate
  nothing. Layout utilities (`flex`, `skew-*`, `mix-blend-*`) carry no design value, and
  banning some would be a style guide, not a design-system check. This matches the existing
  rules, which check values in properties and never forbid a property.
- **The neutral fallback theme:** the shadcn starter is it. The starters spec ships its
  `Theme.zip` export as a seed, so a project that picks the starter has a theme built by the
  token build from day one, and every check, `theme-drift` included, works the same as with
  the user's own Figma file. A project that picks `none` has no engine; its class checks are
  an opt-in.
- **Rule ids** have no engine prefix (`primitive-class`, not `tw-primitive-class`). No
  existing id has one, and an id is forever.
- **Tailwind API:** `compile()` and one `build()`, the public API.
  `__unstable__loadDesignSystem().candidatesToCss()` answers per class but may change
  without notice, and the issue asks for "whichever Tailwind version is installed".
- **Telling a project's own palette apart:** by `hidden`, which the manifest already records
  and `token-not-for-direct-use` already reads. No new setting; #16 dropped `tier`.
- **Running `design-tokens` from the validator:** yes, as a command (`--check --json`),
  because the script contract forbids importing another script and a second reader of the
  export would drift. The cost is one child process per run.

## Implementation plan

Depends on main as it is (PR #16 and #17 merged). The starter test in step 8 waits for the
starter's files (UXA-26, UXA-28); until then it runs on a fixture.

### Files

| File | Change |
| --- | --- |
| `src/config/defaults.mjs`, `src/config/load.mjs` | `validate.tailwind` defaults and its key check; `exemptions[].classes`. |
| `schema/config.schema.json`, `docs/configuration.md` | The new options. |
| `scripts/design-tokens/build.mjs`, `tailwind.mjs` | `bridge` on manifest entries; a `check()` that runs the build in memory and compares with the theme file; `tailwind.targets` with `nearest`; `--tailwind-dir` for `readTailwindTheme`. |
| `scripts/design-tokens/tailwind-figma.json` (new), `tools/tailwind-figma.mjs` (new) | The mapping of Tailwind's variables to their Figma values, and the tool that writes it from the starter's Figma file and the installed Tailwind. Not needed if the values turn out to be a plain conversion. |
| `scripts/design-tokens/` (effect styles) | Export the Figma effect styles as `--<namespace>-shadow-*` and bridge them to `--shadow-*` (decision 4). |
| `scripts/design-tokens/index.mjs` | `--check`, `--check --json`, `--tailwind-dir`. Writes nothing in check mode. |
| `agents/skills/design-tokens/SKILL.md` | `--check`, in a line. |
| `scripts/design-validator/settings.mjs` | `THEME_RULES`, `CLASS_RULES`, the new deviations, `STYLE_RULES` without the class and theme rules; `engine` and `tailwind.classes`; the "is a token" test with bridge names; `tailwind` settings; exemptions with `classes`. |
| `scripts/design-validator/lib/tailwind.mjs` (new) | Detect Tailwind per app; load `@tailwindcss/node` or `tailwindcss`; the two compilers; build classes and attribute the CSS to each. |
| `scripts/design-validator/lib/scanner.mjs` (new) | The scanner moved out of `inline-styles.mjs`, plus reading markup attributes in templates and HTML. |
| `scripts/design-validator/class-names.mjs` (new) | Find class lists in source files, as the table above says. |
| `scripts/design-validator/classes.mjs` (new) | `primitive-class`, `arbitrary-value`, `off-scale-spacing`, `dark-variant-on-semantic`, `unknown-class`; the "not checked" count. |
| `scripts/design-validator/theme.mjs` (new) | `primitive-drift` and `theme-drift`: run `design-tokens --check --json`, report, write the explanation and fixes. |
| `scripts/design-validator/plugin.mjs` | `stray-theme-variable`; the "is a token" test for `non-token-variable` and `local-token-override`; bridge names resolved to their token for the token-usage rules. |
| `scripts/design-validator/validate.mjs` | Wire the new checks; print the theme findings first, under their own heading; the opt-in line for Tailwind apps without class checks; the "not checked" line; one line for each check that is off and why. |
| `agents/reference/design-in-code.md` | A "Tailwind projects" section: the rules table under `### Tailwind rules`, what is read, what is not checked, and the fixes. Update "Validation and linting" for the theme findings. |
| `agents/skills/design-validator/SKILL.md` | What it reads with the engine; the `validate.tailwind` keys; settling theme findings in Figma; offering the class checks without the engine; replace the limit "Utility classes written in markup are not CSS the validator sees". |
| `agents/skills/design-add-components/SKILL.md` | One line: after `shadcn add`, run the validator and fix or exempt the new classes. |
| `test/docs/docs-agree.mjs` | Read the `### Tailwind rules` table. |
| `docs/architecture.md` | "The validator": the class and theme checks, the `--check` handoff, loading Tailwind by path. |
| The shadcn starter (UXA-26's refresh tool and copies) | The 7 edits of decision 2 as a patch the refresh tool re-applies; the three new colours in the Figma file and its `Theme.zip` seed. |
| `package.json` | `tailwindcss` and `@tailwindcss/node` as dev dependencies, pinned, for the tests only. Not `requires`, not a peer dependency. |
| `changes/<version>.json`, `CHANGELOG.md` | `npm run changes` after the last script or skill change; a line for people. |

### Order

1. Config keys, schema, configuration doc. Tests for the loader.
2. `design-tokens`: `bridge` in the manifest, then `--check --json` and `--tailwind-dir`,
   with tests in `test/design-tokens/check.test.mjs` (up to date; a hand edit; a missing
   bridge line; an export not built; a Tailwind value that differs, with the aliases in
   every mode and the nearest colour; `figma-only/` excluded).
3. Settings: the rule lists and the "is a token" test, with the contract table and
   `docs-agree.mjs` in the same commit, so `npm run test:docs` keeps passing.
4. `lib/tailwind.mjs`, `lib/scanner.mjs` and `class-names.mjs`, with unit tests: Tailwind
   detection per app; extraction (each row of the table, the `ghost` case,
   `defaultVariants`, template literals, Vue `:class` arrays and objects, HTML, Svelte);
   class attribution against a known list.
5. The class rules, one commit each, each with a fixture that fails without it.
6. `stray-theme-variable`, then `primitive-drift` (with the mapping) and `theme-drift`.
   `--check` switches from the tolerance to the mapping in the same step.
7. The skill and contract text, architecture, the change log.
8. The starter check: a test that builds a project from the shadcn starter (once its files
   exist; until then, a fixture of six of shadcn's components covering every conflict above)
   and asserts `design-validator --strict` exits 0 with the seeded config.

### Tests

New suites in `test/design-validator/`, built on `makeProject` in `helpers.mjs`, with
`tailwindcss` linked into each temp project:

- `tailwind-classes.test.mjs`: per rule, a finding and its detail, a pass, the exemption
  with `classes`, a Vue and an HTML app, and that a project without the engine gets none of
  these rules.
- `tailwind-theme.test.mjs`: `primitive-drift` (a changed colour with the three fixes and the
  aliasing list in both modes; a spacing step); `theme-drift` (hand edit, missing bridge
  line, extra, not built, a target Tailwind lacks); `stray-theme-variable` (an override of a
  bridge name, a new name); the bridge names counting as their tokens in CSS; exit codes;
  that theme findings can be exempted with a reason; the opt-in without the engine.
- `tailwind-setup.test.mjs`: Tailwind 3 or not installed exits 2 with the message; an app
  without Tailwind in an engine project is skipped with a line; a customized
  `design-tokens` without `--check` turns the drift checks off with a line.
- `class-names.test.mjs`: unit tests.
- `shadcn-starter.test.mjs`: the starter passes with `--strict`.

### Later ideas

Not in this issue; bullets for the **Later ideas** project if Morgan wants them.

- The token-usage rules on classes: `text-primary` where `--primary` is scoped to fills is
  `token-wrong-property`. The compiler already says which property and variable a class
  uses.
- `style-partial` on classes: `text-sm` without the matching `leading-*`.
- An `--fix` for `arbitrary-value` findings that have a twin class.
- Property namespaces from Figma scopes (`TEXT_FILL` to `--text-color-*`) for projects that
  are not on shadcn.
- Report `origin-top-center` to shadcn.

## How the numbers and claims were checked

All in a scratch folder, not committed, for the first draft (2026-12-12):

- Tailwind 4.3.5's `theme.css` was parsed with PostCSS: 419 variables in `@theme` blocks.
- `compile()` from `@tailwindcss/node` was run on an entry with an `@import` of a theme
  file; it read the import and reported it through `onDependency`. `build()` on one compiler
  with all 1,480 distinct words of shadcn's sources took 79 ms; one class at a time took
  3.2 s.
- The two-compiler test for primitives was run on `bg-primary` (passes), `bg-blue-600`,
  `text-white`, `bg-black/50`, `rounded-lg` without a theme radius (flagged), `p-13`,
  `rounded-md` with the theme's radius (passes), and `nope` (unknown).
- Attribution by escaped selector agreed with `candidatesToCss()` on all 1,480 words but the
  18 marker classes.
- `ring-[3px]` and `ring-3` generate identical CSS; `origin-top-center` generates nothing;
  `--background-color-surface` makes `bg-surface` and not `text-surface`.
- `@tailwindcss/oxide`'s scanner returned `import`, `as`, `react`, `from` as candidates for
  `pagination.tsx`.
- The conflict counts came from a script that applies the extraction rules and both
  compilers to every `.tsx` file in shadcn's `new-york-v4` sources, with `tw-animate-css`
  1.4.0 imported. Without that import, 402 classes looked unknown instead of 36.

Checked against main for this revision (2026-12-16):

- The `Tailwind` collection is implicit with the engine, and the build compares each
  aliased Tailwind variable with the installed `tailwindcss` (`checkTailwind` and
  `compareWithTailwind` in `scripts/design-tokens/`), with `COLOR_TOLERANCE` 3.
- The bridge writes `@theme inline` names and shadcn's plain names only for shadcn's theme
  (`SHADCN_NAMES`), and the manifest doesn't yet record them (`render` in `build.mjs`).
- The quickstart file's `Tailwind` collection mirrors 35 spacing steps, `Theme` holds radius
  `xs` to `4xl` and `full`, and shadows are effect styles
  (`docs/shadcn-quickstart/token-contract.md`, `BUILD-BRIEF.md`).

# Guidelines for implementing the design system in code

The following are general requirements for how the design system should be architected in
code, whatever the stack. These principles are enforced by the design-system validator;
[Validation and linting](#validation-and-linting) says which check owns what.

* There is a global variables file, built directly from the source-of-truth tokens. A Figma
  variables export is the default source; the same file is built when tokens are maintained
  in this project, another repository, or another design tool.
* There is a global CSS file that contains a minimal set of universal styles. For example,
  type settings.
* Component styles should be contained and scoped to the component itself. Every style is
  either global or a component's, and lives only in that one place. See
  [Scoping: global or component](#scoping-global-or-component).
* Raw or hardcoded CSS values should be minimized. Wherever possible, token-based variables
  should be used.
* Each token is used for its intended purpose, as recorded in the token source and the
  token usage map. See [Token usage](#token-usage).
* There is a design-system validation script/mechanism (run either automatically or
  on-demand) that assesses code based on these principles and generates a list of
  identified deviations.
* Code linting runs alongside validation and covers technical correctness only. It does
  not enforce these principles.

## Validation and linting

The one place this split is written down; other files link here.

- **The validator owns every design-system finding**: hardcoded values, tokens used outside
  their purpose, unscoped or leaking styles, and components from packages. It runs as
  `npx uxagent design-validator`, the same command in every project. Most findings are
  deviations: each is written to the backlog, and none fails the validator or CI. The
  exception is a **scoping
  error** (a style in the wrong place, global or component), which fails both (see
  [Scoping: global or component](#scoping-global-or-component) and
  [Exit codes and CI](#exit-codes-and-ci)).
- **`lint` owns technical correctness only**: formatting, code lint, and CSS validity
  (syntax errors, unknown properties, invalid values). `lint` is a role: each app's real
  command for it is in the app's `commands` in `.uxagent/config.json`. Its findings are
  errors, they fail CI, and the agent fixes them. No rule in `lint` requires a token or
  forbids a literal value.

Why one owner: a deviation logged with its rationale is handled. If `lint` flagged the
same value as an error, it would fail CI with no legitimate way through.

The validator uxagent ships runs on Stylelint, so the two share an engine, not a config or
an exit code: `lint`'s config never loads the design-system rules, and the validator
decides its own exit code.

Both always run. The hard failures that protect the design system are the alpha
regression guard, in the token build; scoping errors, in the validator; and the
stale-backlog check in CI.

Which linters a project can use, and why the token-only Stylelint plugin is not one of them:
[`tooling.md`](tooling.md#stylelint).

## Validator contract

Any validator, in any language or on any engine, implements these rules. uxagent ships a
tested implementation, custom Stylelint rules behind `npx uxagent design-validator`, so a project
does not copy or adapt it
([`/design-validator`](../skills/design-validator/SKILL.md) wires it to the project; tool
notes: [`tooling.md`](tooling.md#design-system-validator)). A project that cannot use it
(it has no Node at all) writes its own validator to this contract. In uxagent, a change to
this contract changes the validator and its tests in the same change. Each finding becomes
one backlog entry with a rule id, a line, and a detail string. Rule ids below are suggestions; keep
them stable once chosen, because rationale is matched on them.

| Rule | Flags |
| --- | --- |
| `hardcoded-color` | A literal color (hex, `rgb()`, `hsl()`, named) in a color property **or** a color-bearing shorthand (`border*`, `outline`, `background*`, `box-shadow`, `text-shadow`), including as a `var()` fallback. |
| `raw-spacing` | A raw length in `margin`, `padding`, `gap`, `row-gap`, or `column-gap` (also under their older names `grid-gap`, `grid-row-gap`, and `grid-column-gap`), including one mixed with a token or inside `calc()`. |
| `raw-border-radius` | A raw length in `border-radius` or its longhands. |
| `non-token-font-family` | A `font-family`, or the family in the `font` shorthand, that does not resolve through a token. |
| `raw-font-size` | A raw length in `font-size`, or as the size in the `font` shorthand. |
| `raw-typography` | A literal `font-weight`, `line-height`, or `letter-spacing`, or a literal weight or line height in the `font` shorthand. |
| `non-token-variable` | A CSS variable outside the project's token namespace (`--<prefix>-*`) that no stylesheet in `design-system/supplemental/` defines. |
| `local-token-override` | A component redefining a namespace token with a literal value. |
| `unscoped-style` | **Scoping error.** A style block in a component file that is not scoped, a selector in a CSS module that targets nothing of the module's own, or an escape to global scope (`:global()` and the like) that is not nested under one of the component's own selectors. |
| `global-component-leak` | **Scoping error.** A rule in the global stylesheet whose selector targets a component: a class, an id, or a `data-component` or variant attribute, unless the class is on the allowed global classes list. |
| `third-party-component` | A component a file renders from a package that is not on the components allowlist. Read from imports, not styles: see [Component checks](#component-checks). |

The style rules read CSS: stylesheets, CSS modules, the style blocks of component files,
and `style="…"` attributes in their markup. In `.jsx` and `.tsx` files they also read
inline styles written as `style={{ … }}`; see [Inline styles in JSX](#inline-styles-in-jsx).

In a value, nothing inside `url()` is read: it is an address, and `url(#abc)` names an
element, not a color. The `font` shorthand is read part by part, each part under its own
rule; a system font (`caption`, `menu`), an allowed keyword such as `inherit`, and one
`var()` for the whole shorthand pass.

They read CSS only, so these are not checked:

- **A `<style>` block in another language** (`lang="scss"`, `less`, `sass`, `stylus`).
  The run names each file with a block it could not read in one line. The line is not a finding: it never
  goes to the backlog and never changes the exit code. Check those blocks by hand.
- **`-webkit-text-stroke` and `-webkit-text-stroke-width`.** A color or a width written
  there is not checked; `-webkit-text-stroke-color` is.

Allowed values the rules ignore (`0`, `inherit`, `auto`, `transparent`, `currentcolor`, and
so on), explicit exemptions (a file that defines primitives the export lacks), how the
validator finds component style blocks, which file is the global stylesheet, and where the
allowed global classes list lives are project decisions. They are set under `validate` in
`.uxagent/config.json` (`exemptions`, `globalStylesheets`, `allowedGlobalClasses`, and so on) and
explained in `design-system/README.md`.

The two rules marked **scoping error** are not deviations. The validator reports them
separately, never writes them to the backlog, and exits 1 when any exists.

### Scoping: global or component

Every style is one of two kinds, and each kind has one home.

| Kind | What it is | Where it lives |
| --- | --- | --- |
| **Global** | Meant to apply everywhere: element defaults (`html`, `body`, headings, links, form controls), type settings, resets, `:root` (including a theme switch such as `:root[data-theme="dark"]`), `@font-face`, and the import of the generated token CSS. | Only the global stylesheet. |
| **Component** | Belongs to one component: anything that targets it by class, id, or `data-component` and variant attributes. | Only that component's scoped style block. |

The validator tells them apart by selector, not only by file:

- **In the global stylesheet,** a rule is global when every selector in it targets
  elements, `*`, or `:root` (with pseudo-classes, pseudo-elements, and attributes on
  `html` or `:root`). A class, id, or `data-component` selector is component styling in the
  wrong place: `global-component-leak`.
- **The allowed global classes list** covers the few utility classes that really are meant
  for use anywhere, such as a visually hidden helper for screen-reader text. Each entry
  names the class and what it is for. Adding one is a design-system decision for the
  owner, held to the same standard as the usage map: never add a class to clear an error.
- **In a component file,** every style block is scoped. A block the framework leaves
  global is `unscoped-style`: Svelte's `<style global>` and a `<style>` inside
  `<svelte:head>`, a Vue `<style>` with neither `scoped` nor `module`, and Astro's
  `<style is:global>` and `<style is:inline>`. A framework escape to global scope
  is fine nested under the component's own selector (`.card :global(p)` styles text
  rendered inside the card) and an error on its own (`:global(p)` styles every paragraph):
  `unscoped-style`.
- **In a CSS module,** and in a Vue `<style module>` block, only classes and ids are
  scoped. So every selector needs something of the module's own: a class, an id, or a
  `data-` attribute that is not on `html` or `:root`, also inside `:is()`, `:where()`, or
  `:has()`. A rule nested under such a selector has it too. `h1`, `*`, `:root`, and
  `a:not(.plain)` reach every page that loads the module: `unscoped-style`. Keyframe
  selectors (`from`, `50%`), `:export`, and `:import()` hold no component styles and are
  skipped.

**Fixing a scoping error** means moving the style to its home. A component's style moves
into its scoped block. A style that really should apply everywhere moves into the global
stylesheet, as an element rule, or as an allowed global class once the owner agrees. When
it is unclear which kind a style is, that is a design question: ask the user. Rationale
never excuses a scoping error, because a style in the wrong place changes pages it was not
written for.

The validator also implements the backlog interface below: regenerate, carry rationale
forward, write only on change, and the exit codes under [Exit codes and CI](#exit-codes-and-ci).

## Token usage

The rules above check that code uses tokens. The rules here check that it uses each token
**for what it is meant for**: a spacing token in `font-size`, an `on-primary` text color as
a background, or a hover state layer on a resting element all pass the rules above and
still break the system.

Intended use is checked in three layers, most deterministic first. Each layer handles only
what the one before it cannot.

| Layer | Source of intent | Checked by | Findings go to |
| --- | --- | --- | --- |
| 1. Token source | Figma variable scopes (`$extensions` → `com.figma.scopes`) and `$description` | The validator | The deviations backlog |
| 2. Usage map | `design-system/token-usage.json`, hand-maintained | The validator | The deviations backlog |
| 3. Semantic review | Token names, descriptions, the usage map's `intent` lines, and `design-system/guidelines/` | An agent, with the token use review in the [`design-tokens`](../skills/design-tokens/SKILL.md#review-token-use) skill | `design-system/token-usage-review.md` |

When the agent review keeps finding the same kind of misuse, the fix is to encode it in
layer 1 or 2 so the validator catches it from then on. The review exists for what can't be
expressed as a pattern.

### Layer 1: the token source

A Figma variable records where it may be applied: its scopes (`TEXT_FILL`, `GAP`,
`CORNER_RADIUS`, …) are set by the designer in the variable's settings and exported with it.
`npx uxagent design-tokens` writes a generated **token manifest**, one entry per CSS
variable:

```json
{
  "--<prefix>-color-on-primary": {
    "type": "color",
    "collection": "Color",
    "scopes": ["TEXT_FILL", "STROKE_COLOR"],
    "description": "Text and icons on primary.",
    "aliasOf": "--<prefix>-ref-palette-primary-100",
    "hidden": true
  }
}
```

`scopes` and `description` come straight from the export; omit what the source lacks.
`aliasOf` is set when the token's value references another token. With `tokens.engine`
`"tailwind"`, `bridge` lists the Tailwind name the theme maps onto the token
(`["--color-primary"]`): `bg-primary` reads this token. shadcn's bare names (`--primary`)
are not written: code reads `var(--<prefix>-color-primary)`.
`hidden` is `true` for a
variable the designer hid from publishing in Figma, and left out otherwise. A hidden
variable is still written to the token CSS, because other variables alias it. It is not
for direct use: Figma keeps designers in other files from picking it, and the validator
holds code to the same rule with `token-not-for-direct-use`. Reach it through a published
token that points at it. Tokens from outside Figma can supply the same fields. The manifest is `manifest.json` in
`design-system/tokens/`, unless `validate.manifest` in `.uxagent/config.json` names another
file. It is generated: never hand-edit it.

The usage map's `figmaScopes` table translates each scope into CSS properties. A token
whose scopes are `ALL_SCOPES`, or empty, has no restriction from this layer.

Setting scopes in Figma is the cheapest way to make intent checkable, and it also keeps the
token out of the wrong pickers for designers. Prefer it to a usage-map entry whenever a
scope can express the rule.

### Layer 2: the usage map

`design-system/token-usage.json` records intent that scopes can't: which selectors a
token belongs in, which tokens pair with which, and which tokens are not for direct use. It
is authored by the design-system owner. `npx uxagent setup` seeds it with the property sets
and the Figma scope table and no groups: the groups are the project's to write, from the
tokens it has. Nothing here assumes how a design system names or groups its tokens. The
examples below borrow one system's names (`on-primary`, `surface`); a project's own will
differ.

- **The token prefix is not in the map.** It is `tokens.namespace` in
  `.uxagent/config.json`, the one place it is set. Patterns below are written after
  `--<namespace>-`.
- **`propertySets`**: named property lists, referenced as `@name`. A trailing `*` in a
  property matches any longhand (`padding*` matches `padding-inline-start`), and a `*`
  inside one matches one or more segments (`border-*-radius` matches `border-top-left-radius`).
- **`figmaScopes`**: scope → property list, used by layer 1.
- **`groups`**: ordered; **the first group whose `match` fits a token wins.** Put specific
  groups above general ones. Each group has:

| Field | Meaning |
| --- | --- |
| `id` | Stable name, quoted in findings. Renaming it drops carried-forward rationale. |
| `match` | Name pattern. `*` matches any run of characters. `{name}` captures one or more hyphen-separated segments, as many as still let the pattern match, for use in `pairs` and `intent`. |
| `collection` | Optional. The group only matches tokens from this manifest collection. |
| `intent` | One line saying what the token is for. Read by the agent review; not checked. |
| `properties` | The CSS properties the token may appear in. Omitted means no restriction from this group. |
| `direct` | `false` means the token is never used in component code, only through other tokens. |
| `selectors` | Optional. The token may only appear in a rule whose selector contains one of these strings. |
| `pairs` | Optional. Each entry is `{ properties, tokens }`: when the same rule block sets one of `properties` from a namespace token, that token must match one of the `tokens` patterns. `{name}` is filled in from the token's own match. |

### Usage rules

The validator implements these alongside the rules in the [validator contract](#validator-contract).
They apply to every namespace token referenced in a declaration's value, including inside
`calc()` and as a `var()` fallback, in every file the validator scans except the generated
token files, and in [inline styles in JSX](#inline-styles-in-jsx). A declaration that defines a custom property is skipped, because its target
property is not known there.

| Rule | Flags |
| --- | --- |
| `token-wrong-property` | A token in a property outside its Figma scopes, or outside its usage-map group's `properties`. A token must pass both when both apply. |
| `token-not-for-direct-use` | A token whose group sets `direct: false`, or that the manifest marks `hidden` (hidden from publishing in Figma). The detail says which. |
| `token-wrong-context` | A token whose group sets `selectors`, in a rule whose selector contains none of them. |
| `token-unpaired` | A rule block whose tokens break a group's `pairs`, such as `on-primary` text on a `surface` background. Only declarations in the same block are compared. |
| `token-unclassified` | A token with no restricting scope and no usage-map group: nothing records what it is for. |
| `style-partial` | A rule block that sets one of a compound style's properties from that style's token, but not all of the style's other properties from theirs. See [Compound styles](#compound-styles). |

Detail strings name the token, the property, and the group or scopes, and nothing that
changes when unrelated map entries change, so rationale carries forward. For example:
`` `--<prefix>-spacing-md` in `font-size` is outside group `spacing`. ``

The validator also prints, without adding to the backlog, a warning for each usage-map group
that matches no token in the manifest. After an export renames tokens, that is the sign the
map needs updating.

The usage map is held to the same standard as the validator's rules: **never widen a group** (add a
property, a selector, or a pair) to make a deviation disappear. Widening is a design-system
decision for the owner. Until it is made, the deviation stays in the backlog with its
rationale.

### Compound styles

A Figma variable is one value. A saved style in Figma, such as a type style, fixes several
settings together (size, weight, line height), and nothing in the variables says which of
them belong together. `design-system/tokens/styles.json` records that: each style by name,
with the CSS properties it sets and the token each one takes, written after the prefix.
The [`figma-styles`](../skills/figma-styles/SKILL.md) skill writes it from the Figma file,
and people correct it by hand. It is the one home for compound styles; values that are not
variables at all go in `design-system/supplemental/`.

### Supplemental styles

Some styles don't come through from Figma: an animation, a mask, a scroll effect. They are still
part of the design system, so they go in a CSS file in `design-system/supplemental/`,
which the app's global stylesheet imports. The validator treats that folder as a source,
like the token CSS: nothing in it is a deviation, and code may use the CSS variables its
stylesheets define. That is not an exemption. An exemption lets one file break a rule;
a supplemental style is one the design system has approved.

Keep the folder for what doesn't come from Figma. A colour, size, or radius that could be a Figma
variable becomes a token, and one component's own styles stay with the component. Adding a
supplemental style is a decision for the design system's owner.

`npx uxagent design-tokens` writes a utility class per style into the token CSS,
`.<prefix>-<style>` (`.ds-body-md`), that sets every property of the style through
`var()`. Code applies the class instead of setting those properties one by one.

Shadows are the exception. A Figma effect style holds a whole shadow (offsets, blur,
spread, and colour, in one or more layers), which no variable can hold, so `styles.json`
records each one under `shadows` with its layers, and the build writes it as one token,
`--<prefix>-shadow-<name>`. Code uses it as `box-shadow: var(--ds-shadow-md)`. With
Tailwind the build bridges it to `--shadow-<name>`, so `shadow-md` reads the design
system's shadow, and a shadow class is no longer a Tailwind default.

`style-partial` flags a block that uses a style in part: it sets a property from the
style's own token and leaves out one or more of the style's other properties (or sets
them from other tokens). Only declarations in the same block are compared. A property
whose token is shared by several styles (a font family used by every body style, say)
does not tie the block to any one style; only a property that one style alone sets from
that token does. The fix is to use the class, or the full set of the style's tokens;
when a block really needs one setting on its own, that is a design question and the
deviation keeps its rationale.

`style-partial` and `token-unpaired` check different things. `token-unpaired` reads the
usage map's `pairs` and fires when two properties are **both** set and the second token is
the wrong partner (`on-primary` text on a `surface` background). `style-partial` reads
`styles.json` and fires when properties that belong together are **missing**. Neither
looks at the other's file.

### Layer 3: semantic review

Some misuse depends on meaning no pattern captures: the primary color on a decorative
element, a `display` type role on body copy, `on-surface` text inside a child of a
`primary` container, a spacing token named for one relationship used for another. An agent
reviews this with the
token use review in the [`design-tokens`](../skills/design-tokens/SKILL.md#review-token-use) skill.

By default the review covers only **recently changed tokens**. That means token uses in
rule blocks or markup the change touches, and every use of a token whose value, scopes,
description, usage-map group, or guideline changed. A `full` option reviews every token
reference in the codebase, for first adoption, after an overhaul of the guidelines or usage
map, and before a promotion to production. Layers 1 and 2 always scan everything: they are
cheap, and the validator rewrites the backlog on each run, so a partial scan would drop
entries and fail the CI check for a stale backlog.

Its findings are advisory and never gate CI. They live in
`design-system/token-usage-review.md`, which the agent maintains by hand (it is not
generated). Each entry is keyed by file, token, and property, with a `Rationale:` line in
the same form as the backlog.

What has been reviewed is recorded apart from the findings, in
`.uxagent/token-review-log.json`, which `npx uxagent design-tokens review --mark` writes.
A file is owed a review when it has never had one, when it changed since its last one, or
when a token it uses has another value, scope, description, alias, or usage-map group
now. `npx uxagent design-tokens review --status` shows where each file stands.

## Inline styles in JSX

In a `.jsx` or `.tsx` file an inline style is a JavaScript object,
`style={{ padding: 8, color: '#fff' }}`, which is not CSS. The validator reads those
objects itself, writes the entries it can read as CSS declarations, and runs the style
rules on them. Each finding is an ordinary deviation under the same rule id, with the
JSX file's path and the line of the entry. So the backlog, its rationale, exemptions, and
the exit codes work as they do for a stylesheet.

This does not make inline styles the way to style a component. Component styles belong
in the component's scoped styles
([Styling rules](../context/design-system.md#styling-rules)); this check covers the
inline styles a codebase has anyway.

### What is read

Every `.jsx` and `.tsx` file in an app's folder, skipping `validate.ignore`: the same
folders the [component checks](#component-checks) read. `validate.include` names style
files and does not change which JSX files are read.

In those files, every attribute named `style` whose value is an object literal written
in place. An entry of the object is checked when its key is a name or a quoted string,
and its value is a string or a number written out:

| Written in the object | Checked as |
| --- | --- |
| `color: '#fff'`, or a template literal with no `${…}` | `color: #fff`. A string is used as it is. |
| `padding: 8`, `marginTop: -4`, `gap: 0.5` | `padding: 8px`. A number gets `px`, as React adds it. |
| `opacity: 0.5`, `zIndex: 2`, `fontWeight: 600`, `lineHeight: 1.4`, `flex: 1` | `opacity: 0.5`. No `px` for the properties React treats as unitless, for `0`, or for a custom property. |
| `backgroundColor`, `WebkitLineClamp`, `msTransform` | `background-color`, `-webkit-line-clamp`, `-ms-transform`. |
| `'--<prefix>-gap'`, `'background-color'` | The key as written. |

A TypeScript `as` or `satisfies` after a value is ignored
(`position: 'absolute' as const`). A value of `undefined`, `null`, `true`, `false`, or an
empty string sets no style and is skipped. A finding's detail quotes the declaration as
CSS: `` `padding: 8px` uses a raw length. ``

### Which rules apply

One style object is one rule block.

| Rules | On an inline style |
| --- | --- |
| `hardcoded-color`, `raw-spacing`, `raw-border-radius`, `non-token-font-family`, `raw-font-size`, `raw-typography`, `non-token-variable`, `local-token-override` | Apply as written. |
| `token-wrong-property`, `token-not-for-direct-use`, `token-unclassified` | Apply as written. |
| `token-wrong-context` | Applies. An inline style has no selector, so a token whose group sets `selectors` is always flagged in one. |
| `token-unpaired` | Applies. It compares the entries of one style object. |
| `style-partial` | Applies. It compares the entries of one style object, and skips an object with an entry that was not checked (see below), because the properties that look missing may be among them. |
| `unscoped-style`, `global-component-leak` | Do not apply. An inline style reaches only the element it is written on, and it has no selector. |
| `third-party-component` | Does not apply. It reads imports, not styles. |

### What is not checked

The validator never runs or evaluates JavaScript. In a style object it skips these
entries and counts them:

- **A computed value:** a variable, a property of an object, a function call, a
  conditional (`active ? '#fff' : brand`), arithmetic, or a template literal with `${…}`.
- **A spread** (`...base`), a computed key (`[name]: 4`), and a shorthand property
  (`{ color }`).
- **A string that is not one CSS value**, such as one with an unclosed bracket, and a key
  that is not a property name.

When there are any, the summary has one line with the count and the number of files:

```text
  3 inline style values in 2 files were not checked, because they are computed (a variable, an expression, a spread). Check them by hand; see "Inline styles in JSX" in the validator contract (design-in-code.md in uxagent's reference docs).
```

The count is not a finding. It never goes to the backlog and never changes the exit
code. A hardcoded color held in a variable is still a hardcoded color: whoever works in
the file checks those values by hand.

These are not read at all, and not counted:

- **A `style` that is not an object literal written in place:** `style={styles}`,
  `style={active ? { … } : { … }}`, `style={merge(a, b)}`. The validator does not follow
  a variable to where its object is defined.
- **Other CSS-in-JS:** styled-components, Emotion (`styled` and the `css` prop), an `sx`
  prop, and style objects passed to a helper or a hook.
- **Other files:** JSX in a `.js` or `.ts` file, and an object passed to `style` in a
  component file such as `.astro`.
- **In the editor.** An editor that shows the validator's rules through its Stylelint
  extension does not show these findings, because the extension does not read JSX. They
  appear when the validator runs.
- **Unusual source text.** The files are read with a scanner, not a parser. It knows
  strings, template literals, comments, regular expressions, and JSX tags and text. A
  file that is not valid JSX, or a regular expression right after a closing bracket, can
  be misread, and a style object in it missed. A file with brackets nested thousands
  deep is not read; the validator names it in a warning.

## Component checks

The rules above read styles. The component checks read **imports**: which components a
file renders and where they come from. They never read styles, and the style rules do not
change because of them.

They read every app's folder (the `path` of each app under `apps` in
`.uxagent/config.json`): JavaScript and TypeScript files (`.js`, `.jsx`, `.mjs`, `.cjs`, `.ts`, `.tsx`, `.mts`, `.cts`; not
`.d.ts`) and component files (`.svelte`, `.vue`, `.astro`, and any `componentExtensions`),
skipping `validate.ignore`. There are two checks.

### Components from packages

`third-party-component` flags a component that comes from a package instead of from this
codebase, unless the package is on the allowlist. An import is flagged only when all
three of these hold.

1. **It names a package.** These are this codebase, never a package:
   - a relative or absolute path (`./Card.svelte`, `../ui`);
   - a path alias: one starting `$` (`$lib/`), `@/`, `~/`, or `#`, or one listed under
     `compilerOptions.paths` in a `tsconfig*.json` or `jsconfig*.json` file
     (`tsconfig.app.json` counts) in the app's folder or a folder above it, up to the
     project root, or in a config one of those files lists under `references`;
   - a package that a `package.json` in the app's folder or a folder above it, up to the
     project root, declares with a `workspace:`, `file:`, `link:`, or `portal:` version,
     and the `name` of each of those `package.json` files.

   The framework is not a design-system choice, so these are never flagged either:
   `react`, `react-dom`, `preact`, `solid-js`, `vue`, `svelte`, `astro`, `next`, `nuxt`,
   `@sveltejs/kit` and their subpaths (`next/link`), and specifiers with a scheme
   (`astro:assets`, `node:fs`).
2. **The file renders it as an element.** A capitalized binding used as a tag
   (`<Button>`, `<Dialog.Root>`), any binding used as a member tag (`<motion.div>`), or, in
   a Vue file, the kebab-case form of a two-word name (`<date-picker>` for `DatePicker`).
   Frameworks treat a lowercase tag as an HTML element, so this is what tells rendered UI
   apart from a function, a hook, a class, or a constant. Type-only imports never count,
   and neither does a name ending in `Provider`, which supplies context and renders no UI.
3. **The package is not on `validate.components.allow`** in `.uxagent/config.json`.

| Import and use | Flagged? |
| --- | --- |
| `import { Button } from '@mui/material'`, then `<Button>` | Yes |
| `import * as Dialog from '@radix-ui/react-dialog'`, then `<Dialog.Root>` | Yes, as `Dialog` |
| `import { ChevronDown } from 'lucide-react'`, then `<ChevronDown />` | Yes: an icon set is part of the design system |
| `import { motion } from 'framer-motion'`, then `<motion.div>` | Yes: it renders and animates UI |
| `import { Button } from '@mui/material'`, with `@mui/material` on the allowlist | No |
| `import Card from '$lib/Card.svelte'` or `from './Card'` | No: this codebase |
| `import { debounce } from 'lodash'`, `import clsx from 'clsx'` | No: not rendered |
| `import { useForm } from 'react-hook-form'` | No: a hook, not rendered |
| `import { DateTime } from 'luxon'`, used as `DateTime.now()` | No: capitalized, but not rendered |
| `import type { ButtonProps } from '@mui/material'` | No: type only |
| `<QueryClientProvider>` from `@tanstack/react-query` | No: a provider |
| `<Suspense>` from `react`, `<Link>` from `next/link` | No: the framework |

**The allowlist** is a list of package names. A name covers the package and every subpath
import of it: `@mui/material` covers `@mui/material/Button`. A name ending in `/*` covers a
family: `@radix-ui/*` covers every package in the scope. There are no other wildcards.
Putting a package on the list is a design-system decision for the owner, held to the same
standard as the usage map: never add one to make a deviation disappear.

**Each finding is an ordinary deviation**, not a scoping error. A package component is a
choice to record and review; unlike a style in the wrong place, it changes no page it was
not written for. So it goes to the backlog, the validator exits 0, and only `--strict` fails
on it. Exemptions cover it like any other deviation rule. There is one entry per component
per file, on the line of its import, and the detail names the binding and the import, so
its rationale carries forward:

```markdown
- **L3 · third-party-component** — `DatePicker` from `@mui/x-date-pickers` is a component from a package that is not on `validate.components.allow`.
  - Rationale: Our design system has no date picker yet; the registry lists none.
```

The rationale records a judgment the script cannot make: whether a component already in
this codebase could have been used. See [Working a deviation](#working-a-deviation).

### Local components not in the registry

A local component is a file in an app's folder of a component file type, or a `.jsx` or
`.tsx` file, named in PascalCase (`Card.svelte`, `PrimaryButton.tsx`). A file named
`index` takes its folder's name (`Modal/index.tsx` is `Modal`). Route files such as
`+page.svelte` or `index.astro`, and stories and tests (`Card.stories.tsx`), are not
components by this rule.

A local component is registered when the registry, `design-system/guidelines/components.md`,
has a row whose Component cell is its name (any case) or whose Code cell is its path from
the project root. The validator prints every unregistered component after its summary. This
is input for whoever maintains the registry, not a finding: it never goes to the backlog
and never changes the exit code.

### What the component checks cannot see

They read source text with patterns, not a parser, so they see only static imports and
tags written out in the same file. They do not see:

- **Dynamic and indirect imports:** `import()`, `require()`, `React.lazy`,
  `defineAsyncComponent`.
- **Re-exports through a barrel file.** If a file in this codebase does
  `export { Button } from 'some-ui'`, every file that imports `Button` from it sees a local
  import, and the barrel renders nothing, so nothing is flagged.
- **A component used as a value instead of a tag:** `component={Button}`,
  `<svelte:component this={Button}>`, `h(Button)`, `createElement(Button)`, or wrapped
  first (`styled(Button)`).
- **Components with no import in the file:** Vue components registered globally or by an
  auto-import plugin, and web components a side-effect import defines
  (`import 'some-ui/button.js'`, then `<some-button>`).
- **Aliases set only in the bundler** (`resolve.alias` in a Vite config) or inherited
  through `extends` in a `tsconfig.json`, and imports that resolve through `baseUrl`
  (`components/Card`). Imports through them look like packages; list the alias under
  `compilerOptions.paths` in a `tsconfig.json` or `jsconfig.json` in the app's folder or
  at the project root.
- **Files outside every app's folder**, and file types it does not read, such as MDX.
- **Unusual source text:** an import written inside a string, or code just after a regular
  expression that contains a quote, can be misread.

## Tailwind projects

With `tokens.engine` set to `"tailwind"` in `.uxagent/config.json`, the validator also
checks the theme, and the class names in every app that uses Tailwind. Without the engine,
the class checks are an opt-in: `validate.tailwind.classes: true`. An app uses Tailwind when
its `package.json` lists `tailwindcss` and one of its global stylesheets imports it. The
checks need Tailwind 4, which the validator loads from the app's own `node_modules`.

Classes are read from `class` and `className` attributes, from `cn()`, `cva()` and the
like, and from `@apply` in stylesheets and in components' `<style>` blocks. In a component
file's markup, a `{…}` inside a quoted class value is an expression, and the strings
written out in it are read: `class="p-4 {active ? 'bg-primary' : ''}"`. A class built
at run time (`"bg-" + color`, `` `bg-${color}` ``, `text-{size}`) is counted, never
guessed at. Two things are not counted: the parameters where a class function is defined
(`function cn(...inputs) { … }`), and a class read from a CSS module (`styles.card`).

### Tailwind rules

Every one is a deviation: in the backlog, exempted only with a `why`.

| Rule | Flags |
| --- | --- |
| `primitive-drift` | A Tailwind variable the theme points to whose value in Figma differs from uxagent's mapping of Tailwind's values to Figma values. The theme is written with the mapping's value, so code and Figma disagree. Fix it in Figma. (An installed Tailwind that differs from the mapping is only noted: the theme holds literal values and doesn't change.) |
| `theme-drift` | The theme file differs from what the token build would write from the Figma export: a hand edit, or an export not built yet. Fix it in Figma, then run `npx uxagent design-tokens`. |
| `stray-theme-variable` | A CSS variable declared in the global stylesheet, outside the design system's theme file, such as the variables `shadcn add` writes. Add them to the `Theme` collection in Figma instead. The declaration is this one finding, never `non-token-variable` as well; what its value reads is still checked. |
| `primitive-class` | A class that reads one of Tailwind's own defaults in a namespace that must come from the theme (`validate.tailwind.semantic`: colour, radius, and shadows by default), such as `bg-blue-600` or `text-white`. |
| `arbitrary-value` | A class with a raw value in square brackets in a token category (colour, spacing, radius, shadow, type, border, ring and outline widths), such as `p-[13px]` or `bg-[#ff0000]`. |
| `off-scale-spacing` | A class on a spacing step outside the design system's scale (`validate.tailwind.spacingSteps`), such as `p-13`. |
| `dark-variant-on-semantic` | A `dark:` class that changes a colour, a shadow, or a radius. The theme's Dark mode holds those. |
| `unknown-class` | A class that generates no CSS, unless it is a marker (`group`, `peer`), listed in `validate.tailwind.knownClasses`, or defined in a `<style>` block of the same file. |
| `bare-theme-variable` | A read of one of shadcn's bare names (`var(--primary)`, `var(--radius)`, `bg-(--chart-1)`), in CSS, an inline style, or a class. The theme doesn't define them: read the theme's name instead, `--<prefix>-color-primary` or `--<prefix>-radius`. Code copied from shadcn's docs or added with `shadcn add` uses them. |

## Handling deviations

Design-system validation creates and updates a running backlog of deviations,
`design-system/deviations-backlog.md`. The list serves as a to-do list for future
agents and clean-up efforts, and as a transparent record of legitimate exceptions. It is
not a place to hide violations.

### The backlog and its rationale contract

- **Regenerated on every run.** `npx uxagent design-validator` rewrites the backlog from
  scratch: grouped by file (paths relative to the project root), one entry per deviation
  giving its line, rule, and detail, with a `Rationale:` line under it. A short header
  says it is generated and gives counts by rule.
- **One app at a time, when asked.** The validator checks every app in the config.
  `--app <name>` checks one: it rewrites the entries for files in that app's folder and
  keeps every other entry as it was, so the backlog stays whole. CI runs it without
  `--app`.
- **`Rationale:` lines are the one editable part.** Everything else is generated. Before
  rewriting, the validator parses the previous backlog and carries each rationale forward
  by matching **file + rule + detail**. Line numbers are not part of the match, so they
  drift freely. Nobody copies a key by hand. A rationale can run over several lines:
  indent each further line by two or more spaces, with no blank line before it.
- **Entries that share file, rule, and detail keep their own rationale.** Their
  rationales are handed out in order, each to the entry nearest its old line, and each
  once. An entry left over gets the sentinel.
- **New deviations get a sentinel.** A deviation with nothing carried forward gets
  `Unknown — needs review`. Agents write their best guess of why instead; the sentinel
  stays only when the reason is genuinely unclear, which flags it for the owner.
- **Fixed or reworded deviations drop their rationale.** When a deviation disappears or its
  detail text changes, its rationale is dropped on the next run. Because the backlog is
  tracked in git, the loss shows in `git diff`.
- **Written only when its content changes.** A run that finds the same deviations and
  rationale leaves the file untouched, so it never shows up as a spurious diff. Line
  endings do not matter: a backlog saved with Windows line endings reads the same, and
  that difference alone is not a change.

Example entry:

```markdown
### `<path/to/component>`

- **L86 · local-token-override** — `--<prefix>-color-surface` redefines a namespace token with a literal value: `#221f17`.
  - Rationale: This overlay always sits on a dark scrim, so the color is pinned to the dark
    theme's value. No token expresses "always dark".
- **L87 · raw-spacing** — `padding: 20px` uses a raw length.
  - Rationale: Unknown — needs review
```

### Exit codes and CI

- `npx uxagent design-validator` prints a summary and **exits 0 with deviations present**.
  Deviations are a warning, not a failure.
- It **exits 1 when any scoping error exists**, with or without `--strict`, and lists each
  one with its file, line, and rule.
- `npx uxagent design-validator --strict` also exits 1 when any deviation exists, on count
  alone. It is a local-only flag; CI does not use it. With `--app <name>`, only that
  app's deviations and scoping errors count.
- It **exits 2 when it could not run**, and says which file and what is wrong: no config,
  a setting it cannot use (a value of the wrong kind under `validate`, an exemption that
  names a rule that does not exist, a usage map that is not in its format), an app name
  that is not in the config, or styles it cannot parse (a stylesheet, or one selector).
- **Rationale never gates.** A deviation with no rationale is reported the same way as one
  with a full explanation, in both modes.
- CI runs `npx uxagent design-validator`, then `git diff --exit-code`. Validation fails CI in two ways only: a
  **scoping error**, or a **stale backlog** (code changed, the backlog it produces
  changed, and the committed copy was not updated).

### Working a deviation

The one place these steps are written down; other files link here.

1. Check whether a suitable token exists (search the generated token CSS; never guess a
   name).
2. If one does, use it.
3. If none does, leave the deviation in the backlog and write your best guess of why on
   its `Rationale:` line. Leave the sentinel `Unknown — needs review` only if the reason
   is genuinely unclear; that flags it for the owner.
4. If it is technical debt, log it the same way and add a TODO comment in the code.

For a `third-party-component` deviation, the same steps apply with a component in place of
a token: check the component registry and the apps' folders for a component in this
codebase that does the job. If one does, use it (extend it with a variant if needed). If
none does, the rationale says so and why, naming the closest local component if there is
one.

The backlog is a transparent record of legitimate exceptions and work in progress, not a
place to hide violations.

Never disable or loosen a rule, add an ignore comment, or delete a backlog entry to make a
deviation disappear.

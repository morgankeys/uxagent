---
name: design-validator
description: Set up the design-system validator in the project. The validator ships with uxagent and runs as `npx uxagent design-validator`; this skill checks what it needs, fills in the `validate` settings in .uxagent/config.json (global stylesheet, component file types, allowed packages), runs it, settles the first findings, adds it to the project's scripts and CI, and records the setup in design-system/README.md. Use when the user invokes /design-validator, when /uxagent-setup reaches the ds-validator item, when the validator has not been run in this project yet, when it needs settings for a new framework or file type, or when it reports components from packages or components missing from the registry.
---

# /design-validator

Sets up the design-system validator in a project: the check that writes the deviations
backlog and fails on scoping errors. The rules it implements are the contract in
[`design-in-code.md`](../../reference/design-in-code.md#validator-contract); this skill
holds the setup steps only.

The validator is part of uxagent. Its script runs from the installed package as
`npx uxagent design-validator`, the same command in every project. It is configured by the `validate` key of
`.uxagent/config.json`. It checks every app in the config; `--app <name>` checks one. Safe
to rerun.

**Read [`guiding-users.md`](../../context/guiding-users.md) before you start.** All of
this is agent work. The user's part is two decisions at most, both in step 3: which styles
are meant to be global, and any exemption. Ask them in design terms.

## What it reads

- **Settings:** `validate` in `.uxagent/config.json`. Every path is relative to the project root.
- **The token prefix:** `tokens.namespace` in `.uxagent/config.json` (`ds` until the project
  sets it). Every token variable is `--<namespace>-…`.
- **The apps:** `apps` in `.uxagent/config.json`. Each app's `path` is a folder it checks.
- **The token usage map:** `design-system/token-usage.json`.
- **The token manifest** that `npx uxagent design-tokens` writes: `manifest.json` in
  `design-system/tokens/`, or the file `validate.manifest` names. Optional.
- **Imports in each app's folder**, for the component checks, and the component registry
  `design-system/guidelines/components.md`. To tell this codebase from a package, it reads
  each app's path aliases and local packages: the `tsconfig*.json`, `jsconfig*.json`, and
  `package.json` files in the app's folder and every folder above it, up to the project
  root.
- **Inline styles in each app's `.jsx` and `.tsx` files**, written as `style={{ … }}`.
- **Writes:** `design-system/deviations-backlog.md`.

It handles Svelte, Vue, and Astro components, CSS modules, and plain stylesheets that
scope with `@scope`. In `.jsx` and `.tsx` files it also checks inline styles written as
`style={{ … }}`
([Inline styles in JSX](../../reference/design-in-code.md#inline-styles-in-jsx)). It runs
on Node 22.22 or later as a dev tool, whatever the stack.

## Steps

### 1. Check what it needs

- **Its packages.** The script runs on Stylelint and three PostCSS packages, which the
  project owns as dev dependencies. When they are missing, the command names them and
  stops. Adding them is the user's decision: ask, then run
  `npx uxagent setup --packages add`.
- **An app.** `apps` in `.uxagent/config.json` has an entry for each app, and its `path` is
  the folder that holds the app's styles and components. If an app's `stack` is still
  `null`, finish the `stack-choice` item in the
  [setup checklist](../uxagent-setup/checklist.md) first.
- **The token prefix.** `tokens.namespace` in `.uxagent/config.json` must be the prefix the
  project's token variables carry. Left unset it is `ds`; if the token CSS uses another
  prefix, every token reads as a variable outside the namespace. Settle it with the
  `tokens-namespace` item first.
- **The token pipeline** (`tokens-pipeline`), so the generated token CSS and the token
  manifest exist. Without the manifest the validator still runs, with Figma scope checks
  off, and says so.
- **Existing settings.** If `validate` in `.uxagent/config.json` already has values, keep them
  and fill in only what is missing.

### 2. Fill in `validate`

Edit the `validate` key in `.uxagent/config.json`:

| Key | Set it to |
| --- | --- |
| `include` | Where styles live: component files and stylesheets. Leave it out to check the `.css`, `.svelte`, `.vue`, and `.astro` files in every app's folder. Inline styles in `.jsx` and `.tsx` files are read from every app's folder whatever this says. In this and every other path or glob here, a leading `./` is accepted. |
| `ignore` | Build output and anything generated besides tokens. Defaults to `**/node_modules/**`. |
| `tokenFiles` | Generated token CSS other than the stylesheet `tokens.css` names, which is never scanned anyway. Neither is `design-system/supplemental/`. Usually left out. |
| `manifest` | The token manifest, when it is not `manifest.json` in `design-system/tokens/`. |
| `globalStylesheets` | The one global stylesheet. If the project has none yet, create a minimal one (element defaults and type settings only) and load it once at the root. |
| `allowedVariables` | CSS variables a framework or tool sets itself, such as `--tw-*`. Ones that a stylesheet in `design-system/supplemental/` defines are allowed without being listed. |
| `componentExtensions` | Component file types beyond `.svelte`, `.vue`, and `.astro`: map an extension to the framework whose `<style>` rules it follows, for example `{ ".mdx": "vue" }`. Add the extension to `include` too. |
| `components.allow` | Packages whose components are part of the design system, such as the component library it is built on. Empty until the owner names them; see [Components from packages](#components-from-packages). |
| `tailwind.classes` | Only in an app that uses Tailwind 4. On by default with the Tailwind engine (`tokens.engine`), off otherwise. Off, the validator says so in one line; see [Tailwind](#tailwind). |

Leave `allowedGlobalClasses`, `allowedValues`, and `exemptions` empty unless step 3 fills
them.

### 3. Run it and settle the first findings

Run `npx uxagent design-validator`.

- **Scoping errors** fail the run. Fix each by moving the style to its home ("Fixing a
  scoping error" in
  [Scoping: global or component](../../reference/design-in-code.md#scoping-global-or-component)).
  When it is unclear whether a style should apply everywhere, ask the user, in their
  terms: "Should this heading style apply on every page, or only in the card?" A utility
  class that really is for use anywhere goes in `allowedGlobalClasses` only once the
  design-system owner agrees.
- **Deviations** go to the backlog. Work through it as
  ["Working a deviation"](../../reference/design-in-code.md#working-a-deviation)
  says: use a token where one fits, otherwise write your best guess on each `Rationale:`
  line.
- **Exemptions** are for files that must break a deviation rule on purpose, such as one
  that defines primitives the export lacks. Each needs `why`, and the owner agrees first.
  `rules` holds rule ids as the backlog writes them (`raw-spacing`); one that is not a
  rule stops the run. Scoping errors can't be exempted.
- **A warning about a usage-map group** that matches no token means the map is out of
  date; tell the owner, don't edit the map to silence it.
- **`third-party-component` deviations** need a judgment the script can't make. Work them
  as [Components from packages](#components-from-packages) says.
- **Local components not in the registry** are listed after the summary. They don't fail
  the run; handle them as [Unregistered components](#unregistered-components) says.
- **Theme findings** (`theme-drift`, `primitive-drift`) come first, under their own
  heading, with the Tailwind engine. Their fix is in Figma or a rebuild, never in code:
  see [Tailwind](#tailwind).
- **A line that says inline style values were not checked** means some `style={{ … }}`
  entries are computed in JavaScript, so no rule could read them. It is not a finding and
  does not fail the run. When you work in such a file, check those values by hand: a color
  or a size held in a variable is still hardcoded.
- **A line that says a file's `<style>` block was not checked** means the block is written
  in SCSS, Less, Sass, or Stylus. It is not a finding either; see [Limits](#limits).

### 4. Put it where people will run it

There is no command to record in the config: `npx uxagent design-validator` is the same in
every project.

- If the project has a manifest with scripts (`package.json` or the stack's equivalent),
  add a script that runs `npx uxagent design-validator`, so it sits beside the project's
  other checks; `--strict` and `--app <name>` pass through.
- CI: if the project uses uxagent's CI skeleton, its `design-validator` step already runs
  the command; check that it does. If the project has its own CI, add a step that runs
  `npx uxagent design-validator` without `--strict` or `--app`, then `git diff --exit-code`
  so a stale backlog fails.
- Commit `design-system/deviations-backlog.md`.

### 5. Record it

In `design-system/README.md`:

- **Validation:** that the validator runs from uxagent and is configured by `validate` in
  `.uxagent/config.json`; which component file types it reads; any exemptions and why.
- **Styling Rules:** which file is the global stylesheet, and that the allowed global
  classes list is `allowedGlobalClasses` in `validate`.
- **Components:** which packages are on `validate.components.allow` and why the owner
  chose each.

Done when the `ds-validator` item in the [setup checklist](../uxagent-setup/checklist.md) says so.

## Tailwind

In an app that uses Tailwind 4, the validator also checks class names
([Tailwind projects](../../reference/design-in-code.md#tailwind-projects)): a class that
reads a Tailwind default where the design system has its own (`bg-blue-600`,
`rounded-lg`), a bracketed value in a token category, spacing off the scale, a `dark:`
colour, and a class that generates no CSS. It compiles the classes with the app's own
Tailwind, so it needs `tailwindcss` installed in the app.

- **When the checks are off**, the run ends with a line saying the app's classes aren't
  checked. Offer it to the user once, in design terms: "Your components use Tailwind's
  default colours and sizes in places. Want me to list them, so you can decide which
  belong in your design system?" On a yes, set `validate.tailwind.classes` to `true`. The
  first run in an existing codebase can list hundreds; that list is the backlog of what to
  move into the theme, not a failure. Say so before running it.
- **`primitive-class`** is fixed in the theme or the class: use the semantic class
  (`bg-primary`), or ask the owner whether the value belongs in the design system.
- **`unknown-class`** is usually a typo, a class from a stylesheet the app doesn't import,
  or a name used as a hook by JavaScript. List hooks in `validate.tailwind.knownClasses`.
- **`theme-drift`** means `theme.css` isn't what the token export builds: run
  `npx uxagent design-tokens`, never edit the file. **`primitive-drift`** means a
  Tailwind value in Figma isn't Tailwind's: tell the designer which variable, and that
  the fix is in the Figma file (or a new token, when the value was meant).

## Components from packages

The script finds; you judge. For each `third-party-component` entry in the backlog (the
rule is in [Component checks](../../reference/design-in-code.md#component-checks)):

1. **Look for a component in this codebase that does the job.** Read the registry,
   `design-system/guidelines/components.md`, and search the apps' folders; the registry
   can lag behind the code. Compare what the package component does (its role, variants,
   and behaviour) with each candidate, not just its name.
2. **If one does, use it**, extending it with a variant if that is all it lacks, and run
   `npx uxagent design-validator` again so the entry drops.
3. **If none does, write that judgment on the `Rationale:` line**: that no local component
   fits, the closest one and what it lacks, and why the package component is used
   instead. For example: "No local date picker; `Calendar` shows a month but can't pick a
   range." Leave `Unknown — needs review` only when you genuinely can't tell.
4. **When the package itself looks like a design-system choice** (the project is built
   on it, or the same package keeps coming up for one kind of component), ask the owner
   whether it belongs on `validate.components.allow`. Ask in design terms: "Your buttons
   and dialogs all come from Radix. Is Radix part of the design system, so I stop
   flagging it?" Add it only on a yes, never to clear the backlog.

Imports the check can't see (dynamic imports, re-exports through a barrel file, and the
rest of the list in [the contract](../../reference/design-in-code.md#what-the-component-checks-cannot-see))
are not checked. When you notice one while working, treat it the same way.

## Unregistered components

`npx uxagent design-validator` lists local components with no row in the registry. For
each, add the row in the same change as you notice it, following
[the registry rules](../../context/design-catalog.md#the-registry): fill in only what you
can confirm, and leave the rest empty. If a listed file is not really a component (a page
or a layout the naming rule caught), leave it out and move on; the list is a prompt, not a
finding.

## Editor hints (optional)

The same rules can show in the editor while the user types. In a Stylelint config at the
project root that the editor's extension reads, import the validator's config from the
script's folder in the installed package:

```js
import { designSystemConfig } from './node_modules/uxagent/scripts/design-validator/editor-config.mjs';
export default designSystemConfig({ extends: ['./stylelint.config.mjs'] });
```

Set `extends` to the project's own Stylelint config so the editor keeps showing `lint`'s
errors too. The project root is found from the current folder; pass `root` to name it.
`npx uxagent editor-setup` writes this file and points the editor at it; see
[`/uxagent-editor-setup`](../uxagent-editor-setup/SKILL.md). When the project has customized
the validator's script, the import comes from
`./.uxagent/customizations/scripts/design-validator/editor-config.mjs` instead; running
`npx uxagent editor-setup` again corrects it either way.
`lint` never loads it.

The editor shows findings in stylesheets and style blocks only. Findings in JSX inline
styles (`style={{ … }}`) do not show there, because the extension does not read JSX. They
appear when the validator runs.

## Limits

- **Other frameworks.** A component file type that is not Svelte, Vue, or Astro is read
  only if its `<style>` blocks follow one of those three frameworks' scoping rules; map it
  with `componentExtensions`. A framework with different rules is not supported yet; open
  an issue on uxagent and note it in `design-system/README.md`.
- **Style blocks in another language.** The rules read CSS only. A `<style lang="scss">`
  block (or `less`, `sass`, `stylus`) in a component file is not checked, and the run
  names each such file in one line. Check those blocks by hand, and say so in
  `design-system/README.md`. The details are in
  [the contract](../../reference/design-in-code.md#validator-contract).
- **CSS-in-JS.** The validator checks one kind: inline styles written as `style={{ … }}`
  in `.jsx` and `.tsx` files, and in them only the values written out as strings or
  numbers. Computed values and spreads are counted and not checked. styled-components,
  Emotion, an `sx` prop, and a `style` passed through a variable are not read at all. The
  full list is in
  [the contract](../../reference/design-in-code.md#what-is-not-checked); record what
  matters for this stack in `design-system/README.md`.
- **Utility classes written in markup** are checked only in an app that uses Tailwind 4,
  with the class checks on (see [Tailwind](#tailwind)). Classes from another utility
  library, and Tailwind classes while the checks are off, are not CSS the validator sees.
  Say so in `design-system/README.md` rather than implying they are checked.
- **The component checks** read static imports only. What they miss is listed in
  [the contract](../../reference/design-in-code.md#what-the-component-checks-cannot-see);
  record any that matter for this stack in `design-system/README.md`.

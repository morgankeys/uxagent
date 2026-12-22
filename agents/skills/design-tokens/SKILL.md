---
name: design-tokens
description: Turn a Figma token export into the project's token CSS and token manifest with `npx uxagent design-tokens`, fix what stops the build, place modes, change the token prefix, and review whether tokens are used for their intended purpose. Use when a new token export arrives, when tokens were added, removed, or renamed in Figma, when the build stops on names or modes, when the token prefix changes, when the user invokes /design-tokens or /design-tokens review, before opening a pull request that changes styles or components, or when asked to check that tokens are used appropriately.
---

# /design-tokens

The one skill for the project's tokens, in two parts:

- **[Regenerate tokens](#regenerate-tokens):** turn a token export into the project's
  token CSS and manifest, and check the result.
- **[Review token use](#review-token-use):** check that each token is used for what it
  means, beyond what the validator can check.

| Invocation | Does |
| --- | --- |
| `/design-tokens` | Regenerate tokens from a new export. |
| `/design-tokens review` | Review token use in the uncommitted changes, or in the last commit when there are none. |
| `/design-tokens review <files>` | The same, kept to those files or folders. |
| `/design-tokens review since <ref>` | Review token use in changes since `<ref>`. |
| `/design-tokens review unchecked` | Review what the review log says is owed a check. |
| `/design-tokens review full` | Review every token reference in the project, or in the files named. |

## Regenerate tokens

`npx uxagent design-tokens` does the whole job: it unpacks the export, writes the token
CSS and the token manifest, and checks that no translucent colour lost its alpha. No
converter is installed in the project and nothing is written by hand. Run
`npx uxagent design-tokens --help` for the options.

The steps below are for a Figma variables export. Tokens kept in this project or another
design tool follow the same steps once they are stored as the same kind of export under
`design-system/tokens/`. How this project is set up is in "In this codebase" in
`design-system/README.md`.

### When

- A new Figma token export (`.zip`) is in `design-system/tokens/`.
- Tokens were added, removed, or renamed in the Figma library file.
- The settings under `tokens` in `.uxagent/config.json` changed.

### 1. Place the export

Export each variable collection from the **library file** as a `.zip`, one per collection
([how](../../reference/tooling.md#figma-variables-export)). Name each zip after its
collection, because that name is what the settings call it. Put the zips in
`design-system/tokens/`, replacing the ones with the same names.

### 2. Run it with no settings

Run `npx uxagent design-tokens`. Most exports build as they are, so add settings only when
the build asks for them. Where the files go comes from `.uxagent/config.json`:
`design-system/tokens/` for the export, the stylesheet from `tokens.css`, and the manifest
from `validate.manifest`. Without a setting, the stylesheet and manifest are in
`design-system/tokens/`. The prefix is `tokens.namespace`, which is `ds` until it is set.

### 3. Read the summary

The command prints what it did. Check these lines:

- **Per collection:** which mode is under `:root` and where each other mode went. A mode
  that landed on the wrong default or in a data attribute you did not want is fixed in
  step 5.
- **Names:** how many variables took the name Figma gives them for code, and how many were
  named from their path. If the prefix Figma uses was swapped for yours, the line says so.
- **Aliases:** an alias to a collection that is not in the export is written as its value,
  and the line names the collection. Export that collection too to keep the link.
- **Hidden, left out, skipped:** variables Figma hides from publishing are written and
  marked hidden in the manifest, and the validator flags code that uses one directly
  (`token-not-for-direct-use`): use the published token that points at it. Variables the
  settings exclude are not written; types CSS does not use (booleans) are skipped.
- **Alpha check:** it must say it passed. See [the alpha gotcha](#critical-the-alpha-gotcha).

Exit code 0 means done. 1 means the export has a problem, or the alpha check failed. 2
means the command could not run: a bad option or setting, or no export to read.

### 4. When the build stops on names

The build lists the problems and writes nothing: the stylesheet, the manifest, and
`unpacked/` stay as they were. Two variables ending in the same name is
the usual one. Fix it with settings, in this order, under `tokens` in
`.uxagent/config.json`:

1. **`prefix`:** a collection's own prefix, put after the namespace in names made from the
   path, so the same name in two collections stops clashing.
2. **`dropGroups`:** leading groups to leave out of the name, so `Schemes/On Primary`
   becomes `on-primary`.
3. **`exclude`:** variables not to write at all, when two variables claim one name and one
   of them is not needed. `*` stands for any one group or name.

```json
{
  "tokens": {
    "namespace": "ds",
    "collections": {
      "Color": { "prefix": "sys-color", "dropGroups": ["Schemes"], "exclude": ["Old/*"] }
    }
  }
}
```

A collection is named by its zip, without `.zip`. Rerun after each change. An unknown
setting, collection, or mode stops the run with exit code 2 and names what it did not
find. Naming a variable in Figma is the cleaner fix when the designer can make it; ask
before working around a name that looks wrong.

**A folder left behind.** When a collection is renamed or removed in Figma, its old folder
under `unpacked/` stays, and is still built. The build notes every folder that has no
zip, and when one clashes with a collection that has a zip, the problem names the folder.
Delete the folder to remove the collection; the build never deletes one.

**A name with no Latin letters or digits.** A CSS name keeps only unaccented Latin letters
and digits, so a variable, mode, or collection named without any (`色`) has no name to
write, and the build stops. Give the variable a web name (code syntax) in Figma or
`exclude` it; give the mode a `modes` entry, or rename it.

If a project does not want the names Figma declares for code, `webNames: false` ignores
them. `webNamePrefix` says which prefix those names carry when the script guesses wrong.

**Two variables with one web name.** When more than one variable declares the same web
name, the build does not stop and does not pick one. Each of them is named from its path,
and a note names them. No token is lost, but the declared name is not written, so code
that uses it finds no variable. Tell the user, and settle it one of two ways: the designer
gives each variable its own web name in Figma, or `exclude` leaves out the one the code
does not need, and the other then gets the declared name.

### 5. Place the modes

A collection's default mode goes under `:root`. Every other mode goes in a data attribute
(`[data-ds-color="dark"]`) unless the settings place it. Use `defaultMode` and `modes` for
a collection:

```json
{
  "tokens": {
    "collections": {
      "Color": {
        "defaultMode": "Light",
        "modes": { "Dark": ["@media (prefers-color-scheme: dark)", "[data-theme=\"dark\"]"] }
      },
      "Spacing": {
        "defaultMode": "Compact",
        "modes": { "Medium": "@media (min-width: 37.5em)", "Wide": "@media (min-width: 60em)", "Print": null }
      }
    }
  }
}
```

- A mode maps to a selector, `"@media <query>"`, or a list of those.
- **Window-size modes need media queries listed from narrow to wide.** The blocks are
  written in the order `modes` lists them, so a later query wins.
- `null` skips a mode that is used only in Figma.
- The default mode is the one under `:root`; naming a different mode there stops the run.
  Without `defaultMode`, the script picks `Default`, `Mode 1`, `Light`, `Baseline`, or
  `Base`, else the first mode alphabetically. `--default-mode <collection>=<mode>` tries
  one without editing the config.

### 6. Check the result

1. Read the token changes:

   ```bash
   git diff -- design-system/tokens/unpacked/
   ```

   The unpacked JSON is **tracked in git** on purpose, so a token change shows up as a
   readable diff. Look for tokens added, removed, or renamed, changed values, and any token
   with `alpha < 1`. A removed or renamed token breaks every component that used it. Also
   look at `com.figma.scopes` and `$description`: they change what the validator allows. A
   token whose scopes went from specific to `ALL_SCOPES` has lost its restriction.
2. **After the first build in a prototype workspace**, load the tokens. Each prototype's
   global stylesheet (the file under `validate.globalStylesheets` in
   `.uxagent/config.json`) has the token `@import` line commented out, because
   `npx uxagent stack-setup` wrote it before the token stylesheet existed, and an import of
   a missing file stops the build. Once the build has written the token stylesheet, remove
   the comment marks around that line in each of those files. Until then the prototypes
   build without the tokens.
3. Run the project's `build` for each app, then `npx uxagent design-validator`. It rewrites
   `design-system/deviations-backlog.md`; write a `Rationale:` line for each new entry.
   After a new export, also read the warnings for usage-map groups that match no token and
   the new `token-unclassified` entries. Both mean `design-system/token-usage.json` is
   behind the tokens: propose the update to the design-system owner rather than guessing
   intent. The backlog contract is in
   [`design-in-code.md`](../../reference/design-in-code.md).
4. Commit the regeneration on a `tokens/<slug>` branch (or as the project's own branch
   rules say, where the `workflow` module is off), separately from component fixes.
5. When the diff changed what tokens mean (values, scopes, descriptions, aliases),
   [review token use](#review-token-use) for those tokens next.

### Style classes

When `design-system/tokens/styles.json` exists (the
[`figma-styles`](../figma-styles/SKILL.md) skill writes it), the build also writes one
utility class per compound style at the end of the token CSS, `.<namespace>-<style>`,
setting each of the style's properties from its token. Components use the class rather
than setting those properties one by one; the validator's `style-partial` rule flags a
style used in part.

- A style that names a token the export no longer has stops the build: after a token
  rename, correct the style (or rerun `/figma-styles`).
- A setting Figma fixes without a variable is listed under `unbound` in the file, left out
  of the class, and noted in the summary. Ask the designer to bind it to a variable.
- The file's `shadows` (Figma's shadow effect styles) become tokens, not classes:
  `--<namespace>-shadow-<name>`, listed in the manifest with type `shadow`, and with the
  Tailwind engine bridged to `--shadow-<name>`. A shadow whose colour names a token the
  export lacks stops the build.

### With Tailwind (`tokens.engine`)

When `tokens.engine` is `"tailwind"` in `.uxagent/config.json` (the shadcn starter), the
build writes `theme.css` instead of `tokens.css`:

- The collection named `Tailwind` mirrors Tailwind's default theme, as a picker for
  designers. It is not written, and every value that comes from it is written out as a
  literal, so updating Tailwind never changes the theme. (A variable that aliases another
  of the design system's own is still written as `var(--ds-…)`.) A variable that is one of shadcn's and still has
  shadcn's value is written as shadcn writes it (`--ds-color-primary: oklch(0.205 0 0)`,
  from `shadcn-theme.json` in the script's folder). Any other variable that aliases
  `Tailwind` gets Tailwind's value from uxagent's mapping (`tailwind-figma.json`, for one
  Tailwind version): `Tailwind/color/blue/600` is `oklch(54.6% 0.245 262.881)`,
  `spacing/4` is `1rem`, `radius/full` is `calc(infinity * 1px)`. Everything else is the
  export's value.
- A Figma value in the `Tailwind` collection that isn't exactly the mapping's is
  reported, and the mapping's wins: tell the designer which, since either Figma's mirror
  was edited by mistake, or the variable needs its own value. `--check` exits 1 on it, and
  the validator reports it as `primitive-drift`. When the installed `tailwindcss` has
  another value than the mapping's, the build only notes it: the theme keeps its values,
  but Tailwind's own utilities for that value (`bg-neutral-900`) no longer match it.
- Every other variable is written under the namespace, as without an engine. A custom
  palette collection is written too.
- A bridge maps Tailwind's names onto the tokens in `@theme inline`: `--color-primary`,
  `--color-brand-500`, `--radius-md`, `--text-sm`. Components use the Tailwind utilities
  (`bg-primary`, `bg-brand-500`). Where CSS needs a variable, use the namespaced one
  (`var(--<namespace>-color-primary)`, `var(--<namespace>-radius)`). There are no bare
  names: not shadcn's (`--primary`, `--radius`), and not the design system's
  (`--brand-500`). Code from shadcn's docs or `shadcn add` that reads a bare name is
  flagged by the validator (`bare-theme-variable`), with the name to use.
- Compound styles become Tailwind utilities (`@utility <namespace>-<style>`), and
  shadows join the bridge (`--shadow-md`), so `shadow-md` is the design system's.

The engine doesn't guess what the Figma file contains: `modes` still places Dark under
`.dark`, and `exclude` leaves out helpers that exist only in Figma (`figma-only/*`).

uxagent builds the theme only when the components live in the project. When they come
from a package in `node_modules` that ships its own theme, the project uses that theme,
and the token pipeline is off (`modules.tokens` is `false`).

### Change the prefix later

The prefix is `tokens.namespace` in `.uxagent/config.json`, the only place it is set. To
change it, rewrite the code first, so nothing is left pointing at the old name:

1. `npx uxagent design-tokens rename-namespace --from <old> --to <new> --dry-run` lists
   what would change. With no folders named, it covers each app's folder and the
   `design-system/` and `ux/` folders, so the guidelines, the deviations backlog, and the
   review findings follow the code. Name folders to keep it to those.
2. Run it again without `--dry-run`.
3. Change the mode attributes and style classes the command listed, by hand.
4. Set `tokens.namespace` to the new prefix.
5. Run `npx uxagent design-tokens` to rebuild with it, then the validator.

It rewrites whole `--<old>-` names only. The rebuild also renames the attribute a mode
goes under (`data-<old>-<collection>`) and each style's class (`<old>-<style>`). The
command does not rewrite those: it lists the files that use them, and they are changed by
hand before the rebuild. It skips the token folder (rebuild it) and the
export folder (export again), `node_modules`, and folders that start with a dot. The rebuild after a prefix change prints this same
command and tells you to run it.

### When to change the script instead

The script is a reference for a Node project styled with CSS, CSS modules, or style
blocks. It runs from the uxagent package, and is not edited there. Try settings first.
For what settings cannot say, make the script this project's own with
`npx uxagent customize scripts/design-tokens`
([`/uxagent-customize`](../uxagent-customize/SKILL.md)), then change the project's version
in `.uxagent/customizations/scripts/design-tokens/`:

- **A unit that depends on another variable**, such as `em`, or a ratio of the font size.
- **`rem`** for sizes: change one row of the unit table (below), not the script.
- **Extra checks for this project**, run after the build.
- **Several output files**, such as one stylesheet per collection.

**The unit table** is `UNIT_RULES` in `units.mjs`, in the script's folder. Figma
exports every size as a plain number, and the table says what each becomes. The first row
that matches wins. A row matches on the variable's Figma scopes, its Figma path (not its
CSS name, so settings never change a unit; `not` is a pattern the path must not match),
or its value, and gives a `unit` and, when
wanted, a `factor` that multiplies the number first. For `rem`, change the last row to
`{ unit: 'rem', factor: 1 / 16 }`. The file also maps font-weight names such as
`SemiBold` to numbers.

uxagent's later changes to the script do not reach the project's version: after an
update, setup says when uxagent changed its own, and `/uxagent-customize` shows how.
Never change `guard.mjs`, and keep the alpha handling in `formatColor`.

## Critical: the alpha gotcha

**This is the most important thing to understand about a Figma-fed token pipeline.** The
script handles it, and the failure is silent when something else does the conversion.

A Figma color token looks like this:

```json
{
  "$type": "color",
  "$value": {
    "colorSpace": "srgb",
    "components": { "red": 0.168, "green": 0.388, "blue": 0.545 },
    "alpha": 0.08,
    "hex": "#2B638B"
  }
}
```

**The `hex` field is 6-digit RGB only.** Opacity lives in the separate `alpha` field.

### What breaks

A conversion that reads only `hex` emits a fully opaque color for every translucent token.
In a system that keeps its hover, focus, and pressed overlays and its tints as translucent
colors, that can be well over a hundred tokens. Hover states, focus rings, scrims, and
tints vanish or turn solid. Nothing errors.

### Where the rule lives

- `formatColor` in `tokens.mjs`, in the script's folder (`scripts/design-tokens/` in the
  uxagent package, or `.uxagent/customizations/scripts/design-tokens/` when the project
  has customized the script), writes `alpha === 1` as the hex, and
  `alpha < 1` as `rgb(r g b / a)`, with the channels from `components` and the raw alpha
  after the slash: `rgb(43 99 139 / 0.08)`.
- The guard, `guard.mjs` in the same folder, runs after every build. It reads the written
  CSS back and checks that every source token with `alpha < 1` carries alpha, under `:root`,
  in a media query, or through a `var()` alias. If one does not, the command exits 1 and
  lists the tokens.

**Never simplify, remove, or bypass the guard.** If it fails, the conversion is wrong:
restore it in `formatColor`. Do not commit the CSS it refused.

## Other gotchas

- **Only `color`, `number`, and `string` `$type`s come out of Figma.** Sizes arrive as
  unitless numbers; the unit table decides which become `px` and which stay unitless
  (font weights, ratios, opacity). A stroke or border weight is a width, so it gets `px`.
- **Names come from Figma first.** A variable's code syntax name for the web is its CSS
  name, with the export's own prefix swapped for `tokens.namespace`. Other names are made
  from the variable's path, kebab-cased: `On Primary` becomes `--<namespace>-color-on-primary`.
- **Never hand-edit the generated CSS or the manifest.** Change the export or the settings,
  then run `npx uxagent design-tokens` again. The script will not overwrite a CSS file or
  manifest it did not write.

## Troubleshooting

- **The build stops with a list of problems.** See "When the build stops on names", or fix
  the variable in Figma and export again.
- **The alpha check failed.** See [the alpha gotcha](#critical-the-alpha-gotcha).
- **A new token does not appear in the CSS.** Check that its zip is in
  `design-system/tokens/`, that the summary lists its collection, and that the settings do
  not `exclude` it. Booleans are skipped.
- **A mode is missing or in the wrong place.** The summary lists each mode and where it
  went. See "Place the modes".
- **Components broke after regeneration.** Run `npx uxagent design-validator` and search
  for the removed or renamed names; update components to the new tokens and validate again.
- **Is the theme up to date?** `npx uxagent design-tokens --check` builds in memory, writes
  nothing, and says whether the CSS file is what the export makes and, with the Tailwind
  engine, whether each Tailwind value the design system uses is the same in Figma as in
  uxagent's mapping of Tailwind. It exits 1 when not. An installed `tailwindcss` whose
  values differ from the mapping's is noted, and passes. `--json` gives the details; the design
  validator reads them.
- **The validator does not see the tokens.** It reads `tokens.namespace` and
  `validate.manifest` from the config; a build run with `--namespace` or `--manifest` by
  hand puts them somewhere else.
- **Validation flags a value that has no token.** Leave the deviation, write its
  `Rationale:` line, and ask the design-system owner for a token. Never weaken the rule.

## Review token use

The validator checks that code uses tokens and, through the token usage rules, that each token
sits in a property, selector, and pairing its source and the usage map allow. This review
covers the rest: whether the token's **meaning** fits the element. It is the third layer
of the token usage checks in
[`design-in-code.md`](../../reference/design-in-code.md#token-usage);
read that section first.

The review is advisory. It never gates CI, and it never edits the deviations backlog
except to write `Rationale:` lines.

### Scope

Reviewing a token use costs model time, so a review covers what could have gone wrong,
not everything. A log records what has been checked, so nothing is lost by starting
small. Extra words after `/design-tokens review` pick the scope:

| Invocation | Reviews | Command |
| --- | --- | --- |
| `/design-tokens review` | The uncommitted changes, or the last commit when there are none. | `npx uxagent design-tokens review` |
| `/design-tokens review <files or folders>` | The same, kept to those files. | `npx uxagent design-tokens review <files or folders>` |
| `/design-tokens review since <ref>` | Changes since a branch, tag, or commit, plus uncommitted changes. | `npx uxagent design-tokens review --since <ref>` |
| `/design-tokens review unchecked` | What the log says is owed a check. | `npx uxagent design-tokens review --unchecked` |
| `/design-tokens review full` | Every token reference, in the files named or in the project. | `npx uxagent design-tokens review --full [files or folders]` |

Choose the scope from what the work was. After editing in this session, the default is
right. When the session was about particular files, name them, with `--full` if their
token uses as a whole were in question. Before a pull request, use
`--since <the branch this one was cut from>`, as named in
[`git-workflow.md`](../../context/git-workflow.md).

The command lists what to check and judges nothing. Add `--json` to read the list as
data. If you already know which references to check, because you just wrote them, check
them without running the listing, and record the check afterwards (step 7).

A run that compares (the default and `--since`) lists two sets of references:

- **Changed uses.** Every token reference inside a rule block the change touches, not only
  on changed lines, because pairing depends on the whole block. Also the token references
  in components whose markup changed, since a moved element can land on a different
  background.
- **Changed tokens.** Every reference anywhere in the project's source, changed or not, to
  a token whose intent changed:
  - its value, scopes, description, or alias changed in `design-system/tokens/unpacked/`;
  - the usage-map group it matches changed in `design-system/token-usage.json`;
  - a changed file in `design-system/guidelines/` names it or its group.

It also prints the changed tokens with the reason each changed, and the removed tokens
that are still in use. It does not read `design-system/supplemental/`, so check that
folder by hand.

Also re-check the review file's entries for files in scope, and drop the ones that are
fixed. Leave the other entries alone.

If a run says there is nothing to review, say so and stop.

#### The review log

`.uxagent/token-review-log.json` has one line per source file that uses tokens: the
content the file had when it was last checked, the day, and a fingerprint of what each
token it used meant then. The command writes it; never edit it by hand. Commit it with
the work it covers, so everyone shares it.

```bash
npx uxagent design-tokens review --status
```

shows where every file stands:

| State | Means |
| --- | --- |
| Checked | Checked, and neither the file nor the meaning of a token it uses has changed since. |
| Changed since its last check | The file was edited after its last check. |
| Uses a token whose meaning changed | The file is the same, but a token it uses has another value, scope, description, alias, or usage-map group now. |
| Never checked | The file has no entry. |

The log changes what a run lists. For a file the log knows, a run lists everything that
changed since that file's last check, not only what the scope's commits changed. So one
spot check catches up on commits nobody reviewed. A file the log does not know is listed
only where the scope's change touched it, and is marked "in part".

A changed guideline is not in the fingerprint. Run `full` on the files that use the
tokens a guideline is about after that guideline changes what they mean.

#### Before a large review

The command prints how many references and files a run covers, and says when a run is
large (over 200 references or 25 files). Before a large one, tell the user its size and
that it will take a while and use a lot of model time, and offer a smaller scope: the
default, or the files that matter most. Start only when they agree.

Run `full` when the project first adopts this review, after a guidelines or usage-map
overhaul, and before a promotion to production. A project can also take its current code
as the starting point without reviewing it: that is the owner's decision, and it is
recorded with `npx uxagent design-tokens review --full --mark`.

In the reply, name the scope used and how many references it covered.

### Steps

#### 1. Run the validator first

Fix or give a rationale for every new `token-*` deviation in the backlog before reviewing
meaning. Don't re-report what the backlog already lists. Run it without `--app`: it then
scans every app whatever this review's scope is, which is cheap, and rewrites the full
backlog.

#### 2. Load the intent

- The token manifest (`manifest.json` in `design-system/tokens/`, or the file
  `validate.manifest` in `.uxagent/config.json` names): each token's `description`,
  `collection`, and `aliasOf`.
- `design-system/token-usage.json`: the `intent` line of each group a token in scope
  matches.
- The `design-system/guidelines/` files for the token kinds in scope: `color.md` for colors and state
  layers, `typography.md`, `layout.md`, `shape.md`, `elevation.md`, `motion.md`. Their role
  tables ("Use for" / "Not for") and Do / Don't lists are the main source.
- `design-system/token-usage-review.md`, if it exists, so accepted entries are not
  reported again.

Where these say nothing, the token's name is the intent. Read it literally: an `error`
token is for errors, `body-to-subsection` spacing is for the gap between body text and a
subsection.

#### 3. Review each token reference in scope

Check each one against the element it styles, as rendered, not only the rule block it is
in. Design systems differ: one has paired foreground colors, state overlays, or surface
levels, and another has none of them. Ask a question below only where this project's
guidelines, usage map, or token names define the idea, and never hold the code to a
convention from another system. Questions to ask:

- **Role.** Does the color role match the element's meaning, as the color guideline gives
  it? A role for the main action is not decoration; error, warning, and success roles are
  only for those states.
- **Emphasis.** Does the region keep the system's hierarchy: one primary action, quieter
  roles for the rest?
- **Pairing across elements.** The validator compares only one rule block. Is the foreground
  token the one the system pairs with the background the element actually sits on,
  including a background set on an ancestor?
- **Contrast.** Does the pair hold up in every theme the tokens define, not only the
  default?
- **State.** Where the system has overlay tokens for hover, focus, and pressed states, is
  this the one for the color it overlays, at the opacity the guideline gives for that state?
- **Type role.** Does the type role match the content, by the roles the typography
  guideline names, and do family, size, weight, line-height, and tracking come from the
  same role?
- **Relationship tokens.** Is a spacing, elevation, or shape token named for a relationship
  (`card-to-card`, `container-high`) used for that relationship?
- **Surface order.** Do nested containers step through surface or elevation levels in the
  order the guideline gives?
- **Component tokens.** Is a token scoped to one component (`--<prefix>-button-*`) used
  only in that component?
- **Primitives.** Is a primitive reached through a semantic token, even where the validator
  can't tell (for example, a primitive's value copied into a semantic token's slot)?

#### 4. Act on each finding

- **Clear misuse with a better token available:** fix it. Confirm the replacement exists
  in the generated token CSS; never guess a name.
- **Accepted, or no suitable token:** record it in
  `design-system/token-usage-review.md` (format below) with your best guess of why on
  its `Rationale:` line.
- **Genuinely unclear:** record it with `Rationale: Unknown — needs review`, which flags it
  for the design-system owner.

Remove entries from the review file whose code is gone or fixed.

#### 5. Promote recurring findings

If a finding can be stated as a pattern (a token name, a property, a selector, or a
pairing), it belongs in the validator, not in this review:

- A property restriction that Figma scopes can express: suggest the scope change for the
  library file.
- Otherwise: propose a narrowing edit to `design-system/token-usage.json` (a new
  group above a broader one, fewer `properties`, a `selectors` or `pairs` entry).

Make a map change as its own commit and name it in the reply, since it is a design-system
decision the owner reviews. Never widen a group to clear a finding.

#### 6. Report

Reply with what you fixed, what you recorded, and any usage-map or scope changes you made or
suggest. If this runs before a pull request, list recorded findings under the PR's design
system deviations section.

#### 7. Record the check

Run the same command again with `--mark`, after the fixes:

```bash
npx uxagent design-tokens review <the same options> --mark
```

It records the files the run covered as checked, as they stand now. If you checked files
without the listing, name them: `npx uxagent design-tokens review --full <files> --mark`.
Record a file only when you looked at every token reference the run listed for it, or
every reference in it when you used `--full`.

A file the run listed only in part, and that was never checked in full, is not recorded.
The command names those.

#### 8. Offer what is still owed

After `--mark` the command says how many files are still owed a check, and why. If there
are any, tell the user how many, and offer to check them now
(`npx uxagent design-tokens review --unchecked`). Say how large that run is first when it
is large. Offer once; if they say no, leave it.

### The review file

`design-system/token-usage-review.md` is written by hand by agents, not generated.
Create it on the first finding. Group entries by file; key each by token and property, not
line number:

```markdown
# Token usage review

Findings from the agent token usage review that the validator cannot detect. Maintained by
hand; see "Review token use" in the `design-tokens` skill.

## Open

### `<path/to/component>`

- **`--<prefix>-color-primary` in `background-color`** (`.card__badge`) — Primary fills a
  decorative badge beside the card's primary action, so the action loses emphasis.
  - Rationale: Unknown — needs review

## Accepted

### `<path/to/component>`

- **`--<prefix>-typescale-display-small-size` in `font-size`** (`.stat__value`) — A display
  role on a number inside a card.
  - Rationale: The stat is the card's headline content; the design uses display small
    here on purpose.
```

**Open** is the to-do list. **Accepted** is the record of legitimate exceptions; move an
entry there once its rationale explains why it stays.

## References

- [`design-system.md`](../../context/design-system.md) — styling rules,
  Figma sources, deviation handling
- [`design-in-code.md`](../../reference/design-in-code.md)
  — validator contract and the deviations backlog
- [`tooling.md`](../../reference/tooling.md) — the Figma variables export and linters
- [W3C Design Tokens format](https://tr.designtokens.org/format/)

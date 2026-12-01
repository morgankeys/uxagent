---
name: design-tokens
description: Regenerate design tokens from a token export, run design-system validation, and review whether tokens are used for their intended purpose. Figma variables are the default source. Use when a new token export arrives, when the token transform changes, when validating design-system compliance, when the user invokes /design-tokens or /design-tokens review, before opening a pull request that changes styles or components, or when asked to check that tokens are used appropriately.
---

# /design-tokens

The one skill for the project's tokens, in two parts:

- **[Regenerate tokens](#regenerate-tokens):** turn a token export into the project's
  token CSS, and check the result.
- **[Review token use](#review-token-use):** check that each token is used for what it
  means, beyond what the validator can check.

| Invocation | Does |
| --- | --- |
| `/design-tokens` | Regenerate tokens from a new export. |
| `/design-tokens review` | Review token use in changes since `main`, plus uncommitted changes. |
| `/design-tokens review since <ref>` | Review token use in changes since `<ref>`. |
| `/design-tokens review full` | Review every token reference in the project. |

## Regenerate tokens

Workflow for turning a token export into the project's token CSS, and checking the
result. Figma variables are the default source. Tokens maintained in this project, another
repository, or another design tool follow the same pipeline once they are stored under
`design-system/`.

Two commands are the same in every project: `npx uxagent design-tokens` builds the token
CSS, and `npx uxagent design-validator` checks the code against the design system. `build`
is a role: each app's real command for it is in the app's `commands`, under `apps` in
`.uxagent/config.json`. How the pipeline is set up in this project is described in "In this
codebase" in `design-system/README.md`.

The steps below are the Figma variables export.

### When

- A new Figma token export (`.zip`) has been added to `design-system/tokens/`.
- Tokens were added, removed, or renamed in the Figma library file.
- The token transform or converter config in the project changed.
- You need to validate design-system compliance before committing styling changes.

### 1. Export from Figma

Export each variable collection from the **library file** (see
[`design-system.md`](../../context/design-system.md#figma-sources)) as a
`.zip`. One zip per collection.

### 2. Place the export

Drop the zips in `design-system/tokens/`, replacing the previous ones with the
same names.

### 3. Run the token command

`npx uxagent design-tokens` does two things in order:

1. **Unpack.** Each zip expands into its own folder under
   `design-system/tokens/unpacked/<collection>/`. They must not share a folder:
   several Figma collections export a file with the same name, `Baseline.tokens.json`, and
   would overwrite each other.
2. **Build.** The converter reads the unpacked JSON and writes the generated token CSS,
   whose header marks it as generated, plus the token manifest (`manifest.json` in
   `design-system/tokens/`, unless `validate.manifest` in `.uxagent/config.json` names
   another file): each variable's type, collection, Figma scopes, description, and alias
   target. Every variable is named `--<namespace>-…`, where the namespace is
   `tokens.namespace` in `.uxagent/config.json`. The validator reads the manifest
   to check intended use (see "Token usage" in
   [`design-in-code.md`](../../reference/design-in-code.md#token-usage)).

The unpacked JSON is **tracked in git** on purpose, so a token change shows up as a
readable diff in the pull request. The generated CSS can be ignored or tracked.
`tokens.css` in `.uxagent/config.json` says where it is written (`tokens.css` in
`design-system/tokens/` when it is not set), and the validator never checks that file.

### 4. Review the diff

```bash
git diff -- design-system/tokens/unpacked/
```

Look for tokens added, removed, or renamed, values that changed, and any change to a
token with `alpha < 1`. A removed or renamed token breaks every component that used it.

Also look for changes to `com.figma.scopes` and `$description`: they change what
the validator allows. A token whose scopes went from specific to `ALL_SCOPES` has lost its
restriction.

### 5. Run `build`

Each app's `build` fails if the alpha regression guard finds a token that lost its alpha (see below)
or the stack cannot compile the generated CSS.

### 6. Run the validator

`npx uxagent design-validator` scans the code for design-system deviations and rewrites
`design-system/deviations-backlog.md`. Write a `Rationale:` line for each new entry.

After a new export, also read the warnings the validator prints for usage-map groups that
match no token, and the new `token-unclassified` entries. Both mean
`design-system/token-usage.json` is behind the tokens: propose the update to the
design-system owner rather than guessing intent.
The backlog contract and the rules a validator checks are in
[`design-in-code.md`](../../reference/design-in-code.md).

Commit the regeneration on a `tokens/<slug>` branch, separately from any component fixes.

When the diff in step 4 changed what tokens mean (values, scopes, descriptions, aliases),
[review token use](#review-token-use) for those tokens next.

## Critical: the alpha gotcha

**This is the most important thing to understand about a Figma-fed token pipeline.** It
holds for every stack, and the failure is silent.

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

A transform that reads only `hex` emits a fully opaque color for every translucent token.
In a typical Material-style export that is around 150 tokens:

- every **state layer** (each color role × each hover, focus, and pressed opacity), used
  for hover, focus, and pressed overlays;
- every **surface tint** step, used for elevation.

Hover states, focus rings, scrims, and surface tints vanish or turn solid. Nothing errors.

### The fix

The color transform must branch on `alpha`:

1. `alpha === 1`: emit `hex` (e.g. `#2B638B`).
2. `alpha < 1`: emit `rgb(r g b / a)`:
   - take RGB from `components` (each float 0–1, × 255, rounded);
   - use the raw `alpha` after the slash;
   - e.g. `rgb(43 99 139 / 0.08)`.

### The regression guard

The build must include an assertion that, for every source token with `alpha < 1`, the
emitted value carries an alpha channel (`rgb(… / a)`, or an 8-digit hex). On failure it
exits non-zero and lists the offending tokens. It protects against:

- a future export changing shape and reintroducing the bug;
- a converter upgrade replacing the custom transform;
- a refactor that "simplifies" the transform.

**Never simplify, remove, or bypass the guard.** If it fails, fix the transform.

## Other gotchas

- **Only `color`, `number`, and `string` `$type`s come out of Figma.** Dimensions arrive
  as unitless `number`s; the converter decides which become `px` (spacing, radius, font
  size) and which stay unitless (font weight, line-height ratios). Typography families
  arrive as `string`s.
- **Names need normalizing.** Figma names have spaces and casing (`On Primary`). Map them to
  kebab-case under the project's prefix (`--<prefix>-color-on-primary`). The prefix is
  `tokens.namespace` in `.uxagent/config.json`, the only place it is set.
- **Never hand-edit the generated CSS.** Change the transform, then run
  `npx uxagent design-tokens` again.

## Troubleshooting

- **Build fails on the alpha guard.** The transform emitted a translucent token as opaque.
  Fix the color transform as above.
- **A new token does not appear in the CSS.** Check the zip is in
  `design-system/tokens/`, that it unpacked into its own folder, and that the
  converter's filters (by `$type` or collection) include it.
- **Components broke after regeneration.** Run `npx uxagent design-validator` and search for the removed or
  renamed names; update components to the new tokens and validate again.
- **Validation flags a value that has no token.** Leave the deviation, write its
  `Rationale:` line, and ask the design-system owner for a token. Never weaken the
  rule.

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

By default the review looks only at **recently changed tokens**: token uses that changed,
and tokens whose meaning changed. Extra words after `/design-tokens review` pick another
scope:

| Invocation | Reviews |
| --- | --- |
| `/design-tokens review` | Changes since `main`, plus uncommitted changes. Use another base when this branch was cut from one, as named in [`git-workflow.md`](../../context/git-workflow.md). |
| `/design-tokens review since <ref>` | Changes since `<ref>`, such as a tag or the last full review's commit. |
| `/design-tokens review full` | Every token reference in the project's source and every entry in the review file. |

A change scope (the default or `since`) collects two sets of references from
`git diff <base>...HEAD` plus the working tree:

- **Changed uses.** Every token reference inside a rule block the diff touches, not only on
  changed lines, because pairing depends on the whole block. Add the token references in
  components whose markup changed, since a moved element can land on a different
  background.
- **Changed tokens.** Every reference anywhere in the project's source, changed or not, to a token whose
  intent changed:
  - its value, scopes, description, or alias changed in `design-system/tokens/unpacked/`
    or `design-system/supplemental/`;
  - the usage-map group it matches changed in `design-system/token-usage.json`;
  - a changed file in `design-system/guidelines/` names it or its group.

Also re-check the review file's entries for files in scope, and drop the ones that are
fixed. Leave the other entries alone.

If the diff has no style, component, token, usage-map, or guideline changes, say so and
stop.

Run `full` when the project first adopts this review, after a guidelines or usage-map
overhaul, and before a promotion to production. In the reply, name the scope used and
how many references it covered.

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
in. Questions to ask:

- **Role.** Does the color role match the element's meaning? Primary for the main action,
  not decoration; error, warning, and success only for those states.
- **Emphasis.** Does the region keep the system's hierarchy: one primary action, quieter
  roles for the rest?
- **Pairing across elements.** The validator compares only one rule block. Is the foreground
  token the `on-*` match for the background the element actually sits on, including a
  background set on an ancestor?
- **Contrast.** Does the pair hold up in every theme the tokens define, not only the
  default?
- **State.** Is the state layer the one for the content color it overlays, at the opacity
  the guideline gives for that state?
- **Type role.** Does the type-scale role match the content (display, headline, title,
  body, label), and do family, size, weight, line-height, and tracking come from the same
  role?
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
- [`tooling.md`](../../reference/tooling.md) — token converters and linters
- [W3C Design Tokens format](https://tr.designtokens.org/format/)

---
name: figma-styles
description: Record the Figma file's saved styles (type styles above all) as compound styles in design-system/tokens/styles.json, so the token build writes a utility class per style and the validator flags a style used in part. Use when the user invokes /figma-styles, when type styles were added or changed in Figma, when the token export has variables but code keeps mixing a style's size, weight, and line height, or when the token build stops on a style.
---

# /figma-styles

Figma variables each hold one value. A saved style in Figma, such as a type style, fixes
several settings together (a font size, weight, and line height), and the variables
export does not say which variables belong together. This skill reads the styles from
the Figma file and writes them down in `design-system/tokens/styles.json`. From then on
the token build writes one utility class per style, and the validator flags code that
uses part of a style.

Read first:

- **What the file means and how the rule works:**
  [Compound styles](../../reference/design-in-code.md#compound-styles).
- **Reading Figma:** the [Figma MCP server](../../reference/tooling.md#figma-mcp-server)
  entry, for which tool reads styles and variables.
- **The token build:** "Style classes" in [`design-tokens`](../design-tokens/SKILL.md#style-classes).

Reading the styles needs the Figma MCP server, so this part has no script. Everything
after it is scripted: `npx uxagent design-tokens` checks the file and writes the classes,
and `npx uxagent design-validator` finds the code that splits a style.

## Steps

### 1. Check the inputs

- `figma` in `.uxagent/config.json` is not `false`, and `figma.library` is a link. The
  styles live where the variables do, normally the library file; ask the user if the
  type styles are kept somewhere else.
- A Figma MCP tool answers in this session. If not, the `figma-mcp` setup item comes
  first.
- The tokens are built: `design-system/tokens/unpacked/` holds the export and the token
  manifest exists. A style is written in terms of token names, so they must exist first.
  If not, run [`/design-tokens`](../design-tokens/SKILL.md) first.

Tell the user in a sentence what this gives them: one name per type style in code, so a
heading or body text can't drift from its Figma style one setting at a time.

### 2. Read the styles

List the file's local text styles, with the value of each setting and, for each setting
bound to a variable, which variable. The most direct way is `use_figma` with a read-only
script (load Figma's `figma-use` skill first): `figma.getLocalTextStylesAsync()` gives
each style's name, settings, and `boundVariables`. Without it, select a specimen frame
that uses every style and call `get_variable_defs`, or search the library with
`search_design_system`. Change nothing in the Figma file.

Shadow effect styles (drop and inner shadows) go under `shadows`, step 4: list them with
`figma.getLocalEffectStylesAsync()`, and for each layer read its offset, blur, spread,
colour, and whether the colour is bound to a variable. Blur effects (layer and background
blur) don't fit; leave them out and say so. Other kinds of style (color, grid) go under
`styles` only when each CSS property they set takes exactly one variable.

### 3. Match each setting to a token

For each setting bound to a variable, find the token the build wrote for it: look up the
variable's id as `com.figma.variableId` in `design-system/tokens/unpacked/`, then the
name the token manifest has for that variable. Never match by a similar-looking name.

| Figma setting | CSS property |
| --- | --- |
| Font family | `font-family` |
| Font size | `font-size` |
| Font weight (or a style such as Bold) | `font-weight` |
| Line height | `line-height` |
| Letter spacing | `letter-spacing` |

A setting with a fixed value and no variable goes under `unbound`, with the value Figma
shows. A variable that is not in the export (from another library, say) goes under
`unbound` too, with a note to the user that its collection is not exported.

### 4. Write the file

Write `design-system/tokens/styles.json`, or update it: keep what a person wrote, change
only styles whose Figma settings changed, and add new ones. The shape:

```json
{
  "styles": {
    "body-md": {
      "figma": "Body/Medium",
      "kind": "text",
      "description": "Default body copy.",
      "properties": {
        "font-family": "type-body-family",
        "font-size": "type-body-md-size",
        "font-weight": "type-body-md-weight",
        "line-height": "type-body-md-line-height"
      },
      "unbound": { "letter-spacing": "0.2px" }
    }
  }
}
```

- The key is the style's name in code, lowercase words joined by dashes, made from the
  Figma name (`Body/Medium` → `body-md` or `body-medium`). It becomes the class
  `.<namespace>-<key>`. Keep the names a designer would recognize, and keep a key once
  code uses its class.
- Tokens are written after the prefix, as in the token usage map: `type-body-md-size` for
  `--<namespace>-type-body-md-size`.
- `figma` is the style's name in Figma, so a person can find it again. `description` is
  the style's description from Figma, when it has one.
- A style that was deleted in Figma: ask the user before removing it, since code may use
  its class.

Shadow effect styles go under `shadows`, keyed by the shadow's name in code (`shadow/md`
→ `md`; lowercase words or numbers joined by dashes, so `2xl` is fine). With Tailwind,
use Tailwind's names (`2xs` to `2xl`) so `shadow-md` picks them up.

```json
{
  "shadows": {
    "md": {
      "figma": "shadow/md",
      "layers": [
        { "x": 0, "y": 4, "blur": 6, "spread": -1, "color": "#0000001A" },
        { "x": 0, "y": 2, "blur": 4, "spread": -2, "color": "#0000001A" }
      ]
    }
  }
}
```

- One layer per shadow in the effect style, in Figma's order, top first. `x`, `y`,
  `blur`, and `spread` are pixels; `inset: true` for an inner shadow.
- A colour is `color`, as 8-digit hex with its alpha, or `token` when Figma binds it to a
  variable: the token after the prefix, found as in step 3.

Show the user the list in plain words (each style, and anything left unbound) and let
them correct names before going on.

### 5. Build

Run `npx uxagent design-tokens`. The summary lists the style classes it wrote and every
unbound setting. If it stops on a style, the message names the style and the token: fix
the file, never the generated CSS. Ask the designer to bind any unbound setting to a
variable in Figma, then export and rerun.

### 6. Find the code that splits a style

Run `npx uxagent design-validator`. Each `style-partial` entry in
`design-system/deviations-backlog.md` is a block that sets part of a style. That is a
design finding: tell the user what was found in design terms and ask whether to fix it
now. The fix is to apply the style's class in the markup and remove the separate
declarations; when a place really needs one setting on its own, write a `Rationale:` line
instead.

Mention the classes in `design-system/guidelines/typography.md` (one line saying the type
styles are classes and where they come from), if that guideline does not say so already.

### 7. Report

Say how many styles were recorded, which settings are unbound and what the designer can
do about them, and how many places in the code split a style. Commit the styles file
with the rebuilt token CSS on a `tokens/<slug>` branch, per
[`git-workflow.md`](../../context/git-workflow.md) or the project's own conventions.

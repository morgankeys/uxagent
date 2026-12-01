---
name: figma-import
description: Build code components from a link to a Figma component or frame, matching the Figma component's structure, variants, and properties, in the app's recorded stack, with design tokens and existing components, then connect them to Figma. Use when the user invokes /figma-import, shares a Figma component link and asks for it in code, or asks to build a component "like the one in Figma".
---

# /figma-import

Turns a Figma component into a code component that closely matches it: the same parts,
the same variants, the same properties, styled with the project's tokens. It builds only
the components it was asked for, then links those to Figma with
[`/figma-connect`](../figma-connect/SKILL.md).

Read first and follow throughout:

- **How components are built here:** [`design-system.md`](../../context/design-system.md)
  (tokens, scoping, variants as `data-*` attributes) and "In this codebase" in
  `design-system/README.md`.
- **The registry and stories:** [`design-catalog.md`](../../context/design-catalog.md).
- **Reading Figma:** the [Figma MCP server](../../reference/tooling.md#figma-mcp-server)
  entry.

This skill needs the Figma MCP server, so it has no script of its own. It uses the
scripts that exist: `npx uxagent design-catalog` (what is built already),
`npx uxagent design-validator` (what it wrote follows the design system), and
`npx uxagent figma-connect <Name>` (the link back to Figma).

## Steps

### 1. Check the inputs

- **The link** points at a node in a Figma file (it has a `node-id`). If it points at a
  whole file or page, ask which component or frame. A frame is fine: build the
  components it is made of that the user asks for, not the whole screen.
- **A Figma MCP tool answers** in this session. If not, the `figma-mcp` setup item comes
  first.
- **The app.** Read `apps` in `.uxagent/config.json`. With more than one app, ask which
  one the component is for.
- **The stack.** The app's `stack` names the `framework`, `language`, and `styling`, and
  its `path` is where the code goes. When the framework is not recorded, ask the user
  what the app is built with (offer what you see in the app's package manifest, if
  anything), record the answer in the app's `stack`, and go on. Never guess a framework.
- **Where components go.** Use the folder the registry's code paths and the existing
  components already use. With no component yet, ask, and suggest a `components` folder
  inside the app's folder.

### 2. See what exists

Run `npx uxagent design-catalog` and read the registry
(`design-system/guidelines/components.md`):

- A row with this Figma node link, or a component of the same name, means it is built
  already. Ask whether to update it to match Figma instead of building a second one.
- Note the existing components this one is made of (a button inside a card, say). Reuse
  them; never rebuild a component that exists.

### 3. Read the Figma component

Load Figma's own design-to-code skill if one is available; Figma requires it before
`get_design_context`. Then read:

- the structure and reference code (`get_design_context`), and a screenshot
  (`get_screenshot`) to compare against later;
- for a component set, every variant property and its values, and every boolean, text,
  and instance-swap property (`get_context_for_code_connect` where it is available, or
  the component set's metadata);
- the variables and styles it uses (`get_variable_defs`);
- the Code Connect mappings of its nested instances (`get_code_connect_map`), which say
  which project components those are.

The reference code is a starting point written for another stack (React and Tailwind by
default). Adapt it to this app's stack; never paste it in.

Nested instances that have no code component yet: list them for the user, and build them
only if they say so. Otherwise leave a clear placeholder and say what is missing.

### 4. Record the mapping first

In the registry, following its rules, add the component's row (Figma node link, the code
path it will have) and its property mapping: one line per Figma property, with the
`data-*` attribute and values the code will use. This is what the code, the story, and
the Code Connect file all follow, so get it right before writing code. Ask the user when
a Figma property has no obvious code counterpart.

### 5. Build it

Write the component in the app's stack, in the components folder:

- **Structure:** the same parts in the same order as the Figma layers that matter (drop
  wrapper frames that exist only for layout in Figma when the stack lays out without
  them).
- **Variants and properties:** each variant property as its `data-*` attribute; booleans,
  text, and instance swaps as props, slots, or children, as the stack does them.
- **Styles:** only the project's tokens (`var(--<namespace>-…)`). Find the token for a
  Figma variable by its id in `design-system/tokens/unpacked/` (`com.figma.variableId`)
  and the name the token manifest gives it, never by eye. Use a style class from
  `design-system/tokens/styles.json` for a type style instead of setting its parts. A
  value with no token: ask whether it should become one; until then it is a deviation
  with a `Rationale:` line.
- **Scoping:** the component's styles live in its own scoped style block.
- **Existing components** for the nested parts, and no component from a package that is
  not on `validate.components.allow`.

If the workbench is on (see the inventory), write the component's story in the same
change, as the catalog rules say.

### 6. Check it

1. Run `npx uxagent design-validator`. The new files should add no deviations. Fix what
   is technical; bring a design question to the user in design terms.
2. Run the app's `lint`, `check`, and `build`.
3. Render the component (its story, or the dev server) and compare it with the Figma
   screenshot, variant by variant. Fix what differs, or tell the user why it differs.

### 7. Connect it

Run [`/figma-connect`](../figma-connect/SKILL.md) for each component built here, by name,
and for nothing else. If Code Connect is not set up yet, that skill says so; offer to set
it up and continue only if the user agrees. Publishing stays the user's step.

### 8. Report

Say what was built and where, which variants and properties it has, which existing
components it reuses, what was left out and why (nested components not built, values
with no token), and whether it is connected to Figma. Commit per
[`git-workflow.md`](../../context/git-workflow.md) or the project's own conventions
(`feat`).

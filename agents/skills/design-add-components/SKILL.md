---
name: design-add-components
description: Bring a project's existing coded components into the design-system workflow with `npx uxagent design-add-components`. Adds a row to the component registry for each component the project already has, and puts the packages the project means to keep using on the allowlist (`validate.components.allow`). Use when the user invokes /design-add-components, when a project already has coded components or prefers not to build them from Figma, when the validator lists components that are not in the registry or flags components from packages, or after setup on an existing codebase.
---

# /design-add-components

Registers the components a project already has, so the registry, the validator, and the
agents all know about them. It does two things:

- a **registry row** for each component of the project's own, in
  `design-system/guidelines/components.md`;
- an **allowlist entry** (`validate.components.allow` in `.uxagent/config.json`) for each
  package whose components the project means to keep using.

The script finds what is missing, proposes it, and writes only what is accepted. This
skill does the judging a script can't: which found files are really components, what to
call them, and which package components are deliberate choices. The rules for the
registry are in [`design-catalog.md`](../../context/design-catalog.md#the-registry); what
the validator can and can't see is in
[Component checks](../../reference/design-in-code.md#component-checks).

Safe to rerun. A component that already has a row, and a package already on the list, are
left alone.

**Read [`guiding-users.md`](../../context/guiding-users.md) before you start.** The
choices below are design decisions the user owns. Recommend, say why in a sentence, and
never decide for them.

## Steps

### 1. See what was found

Run `npx uxagent design-add-components` with no flags. With no terminal it prints the
proposals and stops with exit code 3, having written nothing.

If it says there is nothing to add, tell the user so and stop. If it can't run, the cause
is in its message (usually that setup has not run, or the validator's packages are
missing: `npx uxagent setup --packages add` adds them).

### 2. Judge the components

Open the files it lists and decide, one by one, with the user where it is not obvious:

- **A component or a page?** A reusable piece of interface is a component. A screen, a
  route, a layout, or a one-off composition of other components is not: leave it out. A
  file in a `routes/` or `pages/` folder is usually a page, but check.
- **Is it meant to be reused?** A small piece used once, inside one other component, is
  usually part of that component. Leave it out unless it stands on its own.
- **The name.** The name is what designers see in the registry and in Figma, so it should be
  the name they use. If the file name is not it, say so to the user and rename the
  row afterwards, in the registry.
- **Several files with one name.** Pick the one that is the real component; the other is
  a copy or a wrapper. Name the file with the flag, not the name. When both are written
  anyway, one row is added and the command says which file got it: ask the user whether
  they are one component (add the other path to the row's Code cell) or two (rename one).

Prefer to register a component the user will build from or point a designer at. A short,
accurate registry is more useful than a complete one.

### 3. Judge the packages

For each package, ask the user whether it is a deliberate choice. Say what it renders in
terms they know ("these are the dialog and menu pieces from Radix"), and offer two ways
forward:

- **Keep it.** The package is part of this project's design system. It goes on the
  allowlist, and the validator stops reporting it. Recommend this for a package the
  project is built on, and for icon sets.
- **Replace it.** A component in this codebase could do the job, or should. Leave the
  package off the list: the validator keeps it in the backlog, where the rationale says
  what to replace it with. Do not add a package just to make a finding disappear.

A package family such as `@radix-ui/*` is added as one entry. If the user wants only some
of its packages, name those.

### 4. Write what they accepted

Say what you are about to add, in a sentence, and get a yes. Then run the script with the
accepted set: `--components` with the names (or file paths), `--packages` with the
entries, or `--all` when they accepted everything. `--dry-run` shows the change without
writing it.

The script never overwrites a row or a note in the registry. It adds one row per
component, with the name and the code path, and leaves the Figma column as the registry's
placeholder.

### 5. Fill in what the code can't say

For each new row, add what you can confirm and leave the rest empty (never invent a Figma
node link, a story id, or a variant):

- **Notes.** What the component is for and its variants, read from the code.
- **Story** and **Code Connect.** Empty until they exist.
- **Figma.** A node link when the user gives one. When the project does not use Figma,
  remove the placeholder text.

A component with variants also gets a property mapping under "Property mappings" in the
registry.

### 6. Check

Run `npx uxagent design-validator`. The components that now have a row are no longer
listed after its summary, and the packages on the allowlist are no longer in the
backlog. Report to the user what changed in terms they can check ("`Button` and `Card`
are in the registry; Radix is on the list; two `@mui` components are still in the
backlog for you to decide on"), and what is left. Offer to start on the next step: a
story for each registered component, in [`/design-catalog`](../design-catalog/SKILL.md).

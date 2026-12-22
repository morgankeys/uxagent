---
name: design-catalog
description: Turn on the component workbench (Storybook by default) for the project's stack, then fill in the component registry and a story for every component. Use when the user invokes /design-catalog, after a stack is chosen and the first components exist, or when components were added without registry rows or stories.
---

# /design-catalog

Turns uxagent's stack-neutral component catalog into a working workbench for the
project's stack, then fills in whatever is missing: registry rows and stories.

This file holds the steps only. Read these first and follow them throughout:

- **Rules:** [`design-catalog.md`](../../context/design-catalog.md), the contract every
  story and registry entry must meet.
- **Tool facts:** the Storybook entry in
  [`tooling.md`](../../reference/tooling.md#storybook): installer gotchas and add-ons.

The script, `npx uxagent design-catalog`, does the part that needs no judgment: the
inventory. It reads the registry and the app's folder and lists which components are
registered, which have a story, which do not, and which are not registered at all, and
whether the workbench commands are wired. A registered component is any registry row whose
code path exists, whatever its file is called (`button.tsx`); only files that are not in
the registry need a PascalCase name to be taken for components. It changes nothing. Its
`--help` lists the
options.

Safe to rerun. Each run only fills gaps: a workbench that is already set up is left alone,
and a component that already has a story is skipped.

The catalog belongs to one app. Its commands are named by role (`dev`, `build`, `stories`,
`stories-build`), and the app's `commands`, under `apps` in `.uxagent/config.json`, maps
each role to the real command, run from the project root. When the config has more than
one app, ask which one the catalog is for, and pass `--app <name>` to the script.

## Steps

### 1. Take the inventory

Run `npx uxagent design-catalog`. Then check the inputs, and tell the user what will turn
on before changing anything:

- **Stack:** the app has a package manifest (or equivalent), its `stack` is recorded, and
  its `commands` has real commands for `dev` and `build`. Without those, stop: there is
  nothing to turn on yet.
- **Components:** the inventory lists at least one component, registered or not. Without
  one, stop.

Work on a `chore/design-catalog` branch per
[`git-workflow.md`](../../context/git-workflow.md) if the project uses uxagent's git
workflow, unless this chat is already on a branch for this work.

### 2. Reconcile the registry

In `design-system/guidelines/components.md`, following the contract's registry rules:

- Add a row for each component under "Not in the registry", with its code path. Fill in
  its code attributes in the property mappings from the component's `data-*` attributes.
- Fix each row under "the code path does not exist": find where the component moved, or
  ask the user whether it was removed.
- If a Figma library is recorded and the Figma tools are available, add the node link and
  Figma properties for components that match a row: core components from the library
  file, project-specific ones from the site file.
- Remove the placeholder `<Name>` row once a real row exists.

### 3. Set up the workbench

Skip if the inventory says the workbench is set up.

1. Run Storybook's installer from the project (`npx storybook@latest init`), then pin the
   installed version. If it can't detect the framework, or Storybook doesn't support the
   stack, follow "Without Storybook" in the contract instead and adapt the rest of this
   step.
2. Configure the preview as the contract's workbench rules require. If the tokens have
   modes (light and dark, for example), add a toolbar control that switches them the same
   way the project does (the same attribute or class).
3. Delete the example stories and assets the installer adds.
4. Point the stories glob at the component folders.
5. Add the workbench's static output folder to `.gitignore` and to every linter's ignore
   list, next to the generated token CSS.
6. Make `stories-build` build the workbench and check every story renders (Storybook's
   test runner or its Vitest integration).
7. Optional, ask first: the add-ons listed under Storybook in
   [`tooling.md`](../../reference/tooling.md#storybook).

### 4. Write the stories

For each component under "Registered, no story yet", write its story as the contract's
story rules describe, titled with the registry name: a story per meaningful variant, or
one story that shows every combination. Fill in the row's Story column with the story id,
and do the same for any component the inventory marks "no story id in the registry yet".

### 5. Fill in the docs and CI

- `.uxagent/config.json`: real commands for `stories` and `stories-build` in the app's
  `commands`.
- `design-system/README.md`: the workbench part of "Component catalog" under "In this
  codebase": how the workbench is set up here.
- CI: if the project has a workflow that runs checks (uxagent's is
  `.github/workflows/ci.yml`), replace the `stories-build` placeholder with the real
  command.

### 6. Verify

Run the app's `lint`, `check`, and `build`, then `npx uxagent design-validator`, then
`stories-build`, then `npx uxagent design-catalog --check`. Then:

- The `build` output contains no stories and no workbench files.
- `stories` starts, and each new story renders with the project's tokens.
- The validator added no deviations from story files.
- The inventory lists nothing as unregistered or without a story.

Commit per [`git-workflow.md`](../../context/git-workflow.md), or the project's own
conventions (type `chore` for the setup, `feat` for stories added later) and push the
branch. Report what turned on, what was skipped and why, and what is left.

### 7. Next step

When the project uses Figma and registry rows have Figma node links, offer
[`/figma-connect`](../figma-connect/SKILL.md) in one line: it links those components to
their Figma counterparts so Dev Mode shows this project's code. Run it only if the user
says yes.

## Notes

- Stories for components added later come from rerunning this skill, or from writing them
  by hand in the same change as the component.

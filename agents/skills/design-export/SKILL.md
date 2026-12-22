---
name: design-export
description: >-
  Export the project's design system for other AI tools: a portable DESIGN.md,
  and packages for Lovable, Replit, Bolt.new, v0, and Figma Make. Asks which
  targets, runs `npx uxagent design-export`, and ports components into the
  platform packages. Use when the user invokes
  /design-export, asks to export or share the design system, asks for a
  DESIGN.md to drop into another AI tool (AI Studio, Stitch, Lovable, Figma
  Make, v0), wants the project's components packaged for those platforms, or
  after a change to the design-system guidelines or tokens when an export
  already exists.
---

# /design-export

Hands the design system in `design-system/` to other AI tools, for fast, exploratory
prototyping outside this project. The project stays the source of truth: every export is
generated from `design-system/` and the content guideline, never edited by hand to change
what the system says. The project's code is not a source of tokens or guidelines. It is read
only for the components the registry lists.

The script does the export. `npx uxagent design-export --help` lists the targets, the
options, and the exit codes. It writes every target with no agent involved, so the same
sources give the same files. This skill covers the two things the script cannot do:

- choosing the targets with the user,
- porting components so the platform packages can include them.

**An export is the end of the pipeline.** Every run replaces what is in the export folder,
and an edit made to an exported file is not kept. Never edit DESIGN.md or a package to
change what it says. If a sentence reads badly or a value is wrong, change the guideline in
`design-system/guidelines/` (or the content guideline in `ux/content/`) or the tokens, and
export again.

How each platform takes in a design system, and what the export hands it:
[`design-system-platforms.md`](../../context/design-system-platforms.md) and
[`design-system-platform-packages.md`](../../context/design-system-platform-packages.md).

Commands below run from the project root (Node 22.22 or later).

## Steps

### 1. Choose the targets

If the user named the tools, use those. "Everything" means all six targets, which is also
what running the script with none does. Otherwise ask once which tools they want to use the
design system in, and map the answer to targets: AI Studio, Stitch, or any agent that reads
a DESIGN.md is `design-md`; the others are named for their tool. Recommend `design-md` alone
when they only want to try the system somewhere.

### 2. Run the script

```bash
npx uxagent design-export design-md lovable
```

Read what it prints, and act on it:

- **Exit 2, nothing to export.** Every guideline is a stub and there are no tokens. Stop and
  name the files to fill in. Do not invent a sample system.
- **Platform warnings.** A port that failed its checks is named; step 3 covers fixing it.
- **Exit 1, a package not written.** Lovable's instructions and Bolt's project prompt take
  10,000 characters at most. Over that, that package is not written and the others still
  are; a folder for it from an earlier export is left as it was. The run lists what the
  prompt holds, largest first: shorten the guidelines it names, then run again. If it says
  shortening them cannot make it fit, tell the user; do not remove tokens to force it.

The platform packages are generated and git-ignored. Do not hand-edit them.

### 3. Port components

Only when the output says components are ready to port, and a platform target was chosen.
The packages are complete without ports.

The run lists each registry row whose code exists. Rows with no code path or a missing file
cannot be ported; leave them out, and leave out any project file the registry does not list.

For each ready row:

1. Read the source. List the contract:

   ```bash
   npx uxagent design-export port-report path/from/the/registry
   ```

   It lists the classes written in `class` attributes and the ones handed to `cn`, `clsx`,
   `cva`, `tv` and the like. A class built when the code runs is not listed and not
   checked.

2. Write a React port at `design-system/platform-components/<Name>.tsx`.
   Match the source class names and `data-*` attributes exactly. Use a default export.
   Put lifted styles in a sibling `.css` file if the source has a style block, and import
   it from the port. Do not restyle. Do not rename tokens. Do not add colors, sizes, or
   radii as raw values. Do not use inline styles.

3. Add the row to `design-system/platform-components/manifest.json`:

   ```json
   {
     "components": [
       {
         "name": "Button",
         "source": "path/from/the/registry",
         "file": "Button.tsx",
         "css": "Button.css",
         "summary": "One line from the registry notes."
       }
     ]
   }
   ```

   `source` must be a path from the row's Code cell, relative to the project root: the
   file the port was written from, when the cell lists several. `css` is
   optional.

4. Run the script again for the platform targets. It checks each port: the name is in the
   registry, the source exists, class names and data attributes match, there is a default
   export, and there is no inline style or hardcoded color. A port that fails is skipped and
   named, and the rest of the package is still written. Fix the port and run again.

Commit the manifest and the ports with the export change, so a later run can package them
without porting again. Re-port when the source markup or its props change. A styles-only
change in the project is picked up on the next port; the script does not read component
source on its own.

A package gains component source only when a port validates. Lovable then gets a project zip,
Replit gets source under the skill's `assets/`, and Bolt, v0, and Figma Make get a source
package. v0's registry lists those components and does not invent a shadcn theme.

### Checking DESIGN.md with Google's linter (optional)

The script builds DESIGN.md in the format's own structure, so an export needs no linter.
When the user wants a second opinion on what the file contains, run:

```bash
npx uxagent design-export --lint
```

It fetches Google's linter with `npx`, so it needs a network connection, and it writes
nothing. A finding points at the sources, not at the file: a missing `primary` color or no
typography tokens is a gap in the design system. Report it; never invent tokens or edit the
export to quiet it. An error (exit 1) means a guideline or token needs fixing, or the
script's mapping does: say which.

### 4. Report

Tell the user, for each target, where its output is and how to use it in that tool (the
platform docs above have the import steps). For DESIGN.md, also say which sections were
included and which guidelines were left out as stubs. Name any component port that was
skipped, and why.

The exports themselves are not committed: git ignores everything in the export folder but
its README. Commit any ports and manifest change, which are sources, with the change that
prompted the export, on a feature branch per
[`git-workflow.md`](../../context/git-workflow.md) if the project uses uxagent's git
workflow.

## Keeping the exports current

An export is a snapshot, and each exported file says when it was made. It goes stale
whenever guidelines or tokens change. When a change touches `design-system/` or the content
guideline and the user is still using an export in another tool, run the script again,
which needs no agent, and tell them to take the new copy across.

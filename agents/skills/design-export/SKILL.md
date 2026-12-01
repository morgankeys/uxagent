---
name: design-export
description: >-
  Export the project's design system for other AI tools: a portable DESIGN.md,
  and packages for Lovable, Replit, Bolt.new, v0, and Figma Make. Asks which
  targets, runs `npx uxagent design-export`, ports components into the platform
  packages, and offers to polish DESIGN.md. Use when the user invokes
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
sources give the same files. This skill covers the three things the script cannot do:

- choosing the targets with the user,
- porting components so the platform packages can include them,
- polishing the prose of DESIGN.md, when the user wants that.

How each platform takes in a design system, and what the export hands it:
[`design-system-platforms.md`](../../context/design-system-platforms.md) and
[`design-system-platform-packages.md`](../../context/design-system-platform-packages.md).

Commands below run from the project root (Node 22 or newer).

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

- **Exit 3, nothing to export.** Every guideline is a stub and there are no tokens. Stop and
  name the files to fill in. Do not invent a sample system.
- **Lint errors (exit 1).** The cause is in the sources or in the script's mapping, not in the
  file. Fix the guideline or token it points at and run again. Do not hand-edit the output to
  make the linter pass.
- **Lint warnings.** Fix those that come from the sources. A warning that reflects a gap, like
  a missing `primary` color or no typography tokens, stays: report it instead of inventing
  tokens.
- **"Lint did not run".** The file is written and valid by construction, but unchecked. Say so
  to the user and offer `npx uxagent design-export --lint` for later. Do not call the export
  linted.
- **DESIGN.md not written (exit 2).** The file was edited since the script wrote it, or the
  script did not write it. Go to step 4.
- **Platform warnings.** A port that failed its checks is named; step 3 covers fixing it. A
  prompt over its length limit fails the run: shorten the guideline it names, then run again.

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

   `source` must match the registry's code path, relative to the project root. `css` is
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

### 4. Offer to polish DESIGN.md

Only when `design-md` was a target and the user cares how the file reads. The script's file
is complete and valid as it is: the guidelines with the project's own parts removed, and the
tokens in tables. Polishing is a rewrite of the prose for flow, and it has a cost the user
should hear before saying yes:

**The next export replaces a polished DESIGN.md.** The script regenerates the whole file from
the sources. It notices a hand-edited file and stops rather than overwrite it, and replaces
it only with `--force`. So a polish lasts until the sources change, and keeping it means
doing it again after each export.

Say that, and suggest the two ways to avoid the cost:

- **Fix the wording at its source.** If a sentence reads badly, change the guideline in
  `design-system/guidelines/` (or the content guideline in `ux/content/`) and export again.
  That fix survives every run. Prefer it.
- **Polish last, once.** Run the export, polish, and treat the file as a snapshot. When the
  sources change later, run the export with `--force` and polish again, or accept the
  unpolished file. Ask the user which; never decide for them.

When the user wants the polish:

- Edit prose only. Leave the front matter, the token tables, the section headings and their
  order, and the marker comment alone. The marker is what lets the script and the lint check
  recognize the file.
- Add nothing the sources do not say, and do not add components, file paths, commands, or
  project names. The file must make sense to a tool that has never seen this project.
- Lint when done:

  ```bash
  npx uxagent design-export --lint
  ```

### 5. Report

Tell the user, for each target, where its output is and how to use it in that tool (the
platform docs above have the import steps). For DESIGN.md, also say which sections were
included and which guidelines were left out as stubs, and the lint result, or that it did not
run. Name any component port that was skipped, and why. If DESIGN.md was polished, say that
the next export will replace it.

Commit DESIGN.md, and any ports and manifest change, with the change that prompted the
export, on a feature branch per [`git-workflow.md`](../../context/git-workflow.md) if the
project uses uxagent's git workflow.

## Keeping the exports current

The exports go stale whenever guidelines or tokens change. When a change touches
`design-system/` or the content guideline and an export exists, run the script again in the
same change, which needs no agent, or say that the export is now out of date. If the script
stops on a polished DESIGN.md, tell the user the polish would be lost, and ask whether to
replace it and polish again.

---
name: design-export
description: >-
  Export the project's design system for other AI tools: a portable DESIGN.md,
  and packages for Lovable, Replit, Bolt.new, v0, and Figma Make. Asks which
  targets, then runs `npx uxagent design-export`. Use when the user invokes
  /design-export, asks to export or share the design system, asks for a
  DESIGN.md to drop into another AI tool (AI Studio, Stitch, Lovable, Figma
  Make, v0), wants the project's components packaged for those platforms, or
  after a change to the design-system guidelines or tokens when
  design-system/export/DESIGN.md already exists.
---

# /design-export

Hands the design system in `design-system/` to other AI tools, for fast, exploratory
prototyping outside this project. The project stays the source of truth: every export is
generated from `design-system/`, never edited by hand. The project's code is not a source
of tokens or guidelines. It is read only for component implementations the inventory
already lists.

There are six targets:

| Target | What it is | Written to |
| --- | --- | --- |
| `design-md` | A portable, single-file summary in Google's [DESIGN.md](https://github.com/google-labs-code/design.md) format, for AI Studio, Stitch, or any agent that reads one | `design-system/export/DESIGN.md` (tracked) |
| `lovable` | Instructions, guidelines, and token CSS for Lovable | `design-system/export/platforms/lovable/` |
| `replit` | An agent skill for Replit | `design-system/export/platforms/replit/` |
| `bolt` | A project prompt for Bolt.new | `design-system/export/platforms/bolt/` |
| `v0` | Import notes for v0 | `design-system/export/platforms/v0/` |
| `figma-make` | Guidelines and token CSS for a Figma Make kit | `design-system/export/platforms/figma-make/` |

Who writes what:

- **The command** is deterministic. `npx uxagent design-export platforms [targets...]`
  reads `design-system/` and writes `design-system/export/platforms/<target>/` with no
  agent in the loop. It is the only writer of that folder. For `design-md` it writes only
  a pointer to the DESIGN.md file, not a second copy.
- **This skill** is the front door. It asks which targets, writes DESIGN.md itself from a
  bundle the command collects, runs the command for the rest, and ports components the
  inventory points at so the platform packages can include them.

Both read `design-system/` through the same code. How each platform takes in a design
system, and what the export hands it:
[`design-system-platforms.md`](../../context/design-system-platforms.md) and
[`design-system-platform-packages.md`](../../context/design-system-platform-packages.md).

Commands below run from the project root (Node 22 or newer).

## Steps

### 1. Choose the targets

If the user named the tools or targets, use those; "everything" means all six. Otherwise
ask once which tools they want to use the design system in, and map their answer to
targets. Recommend `design-md` alone when they just want to try the system in a tool that
reads a DESIGN.md. The command lists the targets:

```bash
npx uxagent design-export --list
```

When `design-md` is a target, do step 2. When any other target is, do steps 3 and 4.
Then verify and report (steps 5 and 6).

### 2. Write DESIGN.md (`design-md`)

Builds `design-system/export/DESIGN.md`. The helpers are `npx uxagent design-export
design-md collect` and `npx uxagent design-export design-md lint [file]`; the linter is
fetched with `npx` at a pinned version.

**What goes in, what stays out:**

- **In:** brand and principles, color, typography, layout and spacing, elevation, shape,
  motion, accessibility, and voice — whatever in `design-system/guidelines/` and the
  content guideline (`ux/content/guidelines.md`) is actually filled in — plus token values
  from `design-system/tokens/` and
  `design-system/supplemental/`.
- **Out:** components, and everything specific to this project: file paths, commands, lint
  rules, validation, git workflow, the deviations backlog. The export must make sense to a
  tool that has never seen this project.

#### Collect the sources

```bash
npx uxagent design-export design-md collect
```

Prints one bundle: each filled guideline (stub placeholders, comments, and project-only
sections already stripped), every token flattened to `path | type | value` with alpha kept
as 8-digit hex, and the marker line to use. This bundle is the **only** input; don't pull
in anything else.

Exit code 3 means every guideline is a stub and there are no tokens. Stop and tell the
user there is nothing to export yet, and which files to fill in first. Do not invent a
sample system.

#### Write the file

Overwrite `design-system/export/DESIGN.md` each time; never patch the previous export.

**Front matter (tokens).** Normative values, taken only from the token digest:

- `version: alpha`, `name` (the product or system name from the overview), and a
  one-line `description`.
- `colors`: map the color roles in the color guideline to their token values. Name them by
  role in kebab-case (`primary`, `on-primary`, `surface`, `primary-hover`); include
  `primary`. Keep translucent tokens' alpha (8-digit hex); never flatten them to 6 digits.
- `typography`: one entry per style in the type scale (`fontFamily`, `fontSize` in px or
  rem, `fontWeight`, `lineHeight`, `letterSpacing`).
- `rounded` and `spacing`: the radius and spacing scales, with units (`8px`).
- `omitted`: always `components` (reason: portable export), plus any token group with no
  source, each with a short reason.
- No `components` key.

Leave a group out (and list it in `omitted`) rather than inventing values for it.

**Marker.** The marker line from the bundle, directly after the closing `---`.

**Body (prose).** An optional `# <name>` title, then `##` sections in this order, each
only if its source has content:

| Section | From |
| --- | --- |
| Overview | `overview.md`, plus a short voice-and-tone paragraph from `ux/content/guidelines.md` |
| Colors | `color.md` |
| Typography | `typography.md` |
| Layout | `layout.md` |
| Elevation & Depth | `elevation.md` |
| Shapes | `shape.md` |
| Motion | `motion.md` |
| Accessibility | `accessibility.md` |
| Do's and Don'ts | The Do / Don't lists from every guideline, merged and deduplicated |

Any other topic file in the bundle gets its own section before Do's and Don'ts. Write
tight prose: describe each role or style and when to use it, citing values the way the
DESIGN.md spec does (`**Primary (#2B638B):** main actions only`). Summarize; don't paste
tables of token names. Don't add guidance the sources don't contain.

#### Lint

```bash
npx uxagent design-export design-md lint
```

Runs Google's linter, then uxagent's own checks (marker present, no Components section, no
project paths). Fix every error and repo-check failure and lint again. Fix warnings that come
from your mapping (a broken reference, a missing `primary`, sections out of order). A
warning that reflects a gap in the sources, like `missing-typography` while
`typography.md` is a stub, stays: report it rather than inventing tokens. Infos need no
action.

### 3. Run the platform export

Pass every chosen target, `design-md` included (its package is the pointer to DESIGN.md).
With no targets, `platforms` writes all six.

```bash
npx uxagent design-export platforms lovable v0
```

```bash
npx uxagent design-export platforms
```

Exit code 3 means every guideline is still a stub and there are no tokens. Stop and name
the files to fill in. Do not invent a sample system.

The command writes token CSS from the token JSON. Opaque colors stay hex. A Figma color
with `alpha` below 1 is emitted as `rgb(r g b / a)`, because `hex` is RGB only. Modes
found in the token JSON use `:root` for the default mode and
`:root[data-mode="<id>"]` for the others. The id is the mode's name, not a selector
copied from the project's own CSS.

shadcn and Tailwind name mappings are not guessed. Exports speak in the system's own
token names.

Output goes to `design-system/export/platforms/` (`--out <dir>` writes elsewhere). It is
generated and git-ignored. Do not hand-edit it.

### 4. Port components, when they exist

Skip this whole step when the inventory has nothing to port. The platform packages are
complete without it.

```bash
npx uxagent design-export inventory
```

That prints each real row of the component registry
(`design-system/guidelines/components.md`). Placeholder rows are omitted.

- **present** — the code path exists. You may port it.
- **missing** or **no code path** — skip it.
- A project file that is not in the inventory — leave it out.

For each present row:

1. Read the source. List the contract:

   ```bash
   npx uxagent design-export port-report path/from/the/inventory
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
         "source": "path/from/the/inventory",
         "file": "Button.tsx",
         "css": "Button.css",
         "summary": "One line from the inventory notes."
       }
     ]
   }
   ```

   `source` must match the inventory's code path (relative to the project root). `css` is
   optional.

4. Run the platform export again. The command checks each port: the name is in the
   inventory, the source exists, class names and data attributes match, there is a
   default export, and the port has no inline style or hardcoded color. A port that fails
   is skipped and named. The rest of the package is still written. Fix the port and run
   again.

Commit the manifest and the ports with the export change so a later
`npx uxagent design-export platforms` can package them without porting again. Re-port
when the source markup or its props change. A styles-only change in the project is picked
up on the next port; the command does not read component source on its own.

When a manifest validates, Lovable gains a project zip, Replit gains component source
under the skill's `assets/`, and Bolt, v0, and Figma Make gain a source package. v0's
registry lists those components and does not invent a shadcn theme.

### 5. Verify

Read the warnings the command printed. `design-system/export/platforms/design-md/README.md`
points at `design-system/export/DESIGN.md`; it does not contain a second copy. Lovable's
`instructions.md` and Bolt's `project-prompt.md` must stay at or under 10,000 characters.
The command exits 1 when they do not.

To check the exporter itself, without touching this project's `design-system/`:

```bash
npx uxagent design-export platforms --self-test
```

### 6. Report

Tell the user, for each target, where its output is and how to use it in that tool (the
platform docs above have the import steps). For DESIGN.md, also list the sections
included and the ones omitted (with the stub or missing source behind each), and any
remaining lint warnings. Name any component port that was skipped, and why.

Commit DESIGN.md, and any ports and manifest change, with the change that prompted the
export, on a feature branch per [`git-workflow.md`](../../context/git-workflow.md) if the
project uses uxagent's git workflow. The platform packages are git-ignored.

## Keeping DESIGN.md current

`design-system/export/DESIGN.md` goes stale whenever guidelines or tokens change. When a
change touches `design-system/` and the export exists, redo step 2 in the same change, or
say that the export is now out of date.

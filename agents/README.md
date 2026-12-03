# Agents

The agent material that ships with uxagent. `npx uxagent setup` copies the four folders
below into a project's `.uxagent/` folder, and agents there reach the copies through the
uxagent section of the project's `AGENTS.md`, which routes each kind of task to the right
file. The list of everything shipped, with the module each item belongs to, is
[`manifest.json`](manifest.json).

The files here are the reference copies. A project changes its own copy by editing it;
setup never replaces a file the project changed without asking: an update offers to merge
into it, keep it, or overwrite it. See
[`context/repo-structure.md`](context/repo-structure.md). What a project learns for
itself goes in its own `.uxagent/context/learned/`.

## What is here

- **[`skills/`](skills/)**: a repeatable capability with clear trigger conditions, one
  folder per skill with a `SKILL.md`. Load a skill when the user invokes it or the
  task matches its description. They are `uxagent-setup` (checks the project against the
  setup checklist and walks through what is left), `uxagent-update` (update uxagent: install the new
  package, run setup, and go through what changed), `uxagent-customize` (make a skill or
  a script the project's own, and look after the ones it has), `uxagent-create-prototype` (make a
  new prototype workspace in a new folder), `uxagent-stack-setup` (create a prototype in
  a workspace: choose what to build it with, scaffold its code, and record it),
  `design-tokens` (regenerate tokens
  from an export and validate, and check that tokens are used for their intended
  purpose), `design-validator` (wire and tune the validator),
  `design-add-components` (bring a project's existing components into the registry and
  the allowlist), `design-catalog` (turn on the workbench, and fill in the registry and stories), `design-export`
  (export the design system as a portable `DESIGN.md`, or as packages for Lovable,
  Replit, Bolt.new, v0, and Figma Make), `uxagent-editor-setup` (make the editor
  highlight every file type and show lint problems), and `uxagent-pr` (commit, push, and
  open a pull request). The `figma-` skills work with the Figma MCP server:
  `figma-connect` (link code components to Figma with Code Connect, one component or
  all), `figma-import` (build code components from a Figma link), `figma-styles` (record Figma's saved styles as compound styles, so each gets a
  utility class).
- **[`context/`](context/)**: durable conventions and background. Load the files that
  match your task before changing anything.
  - [`repo-structure.md`](context/repo-structure.md): how uxagent is laid out in a project
    and what an agent may edit. Load before changes that span folders.
  - [`guiding-users.md`](context/guiding-users.md): how to work with designers who may be
    new to codebases. Load before `/uxagent-setup` and before any task where the user has to do
    something themselves.
  - [`design-system.md`](context/design-system.md): styling and component conventions.
    Load before editing components or styles.
  - [`design-catalog.md`](context/design-catalog.md): the component registry,
    workbench, and Code Connect rules. Load before adding a component, story, or mapping.
  - [`git-workflow.md`](context/git-workflow.md): branches, commits, and pull requests,
    for projects that use uxagent's git workflow. Load before creating a branch or
    committing.
  - [`design-system-platforms.md`](context/design-system-platforms.md) and
    [`design-system-platform-packages.md`](context/design-system-platform-packages.md):
    how each AI platform ingests a design system, and what the export hands it. Load when
    exporting.
  - [`troubleshooting/`](context/troubleshooting/README.md): gotchas indexed by symptom.
    Load only the entry that matches.
- **[`prompts/`](prompts/)**: ready-to-run task templates, parameterized and short:
  [`review-drift`](prompts/review-drift.md) (review the project's docs against its code)
  and [`regenerate-tokens`](prompts/regenerate-tokens.md) (bring in a new token export).
- **[`reference/`](reference/)**: facts that change slowly, read when a task needs them.
  [`design-in-code.md`](reference/design-in-code.md) is the validator contract and the
  principles behind it; [`tooling.md`](reference/tooling.md) covers third-party tools;
  [`github.md`](reference/github.md) covers repository settings, for projects that use
  uxagent's git workflow.

# AGENTS.md

This repo is **uxagent**, an npm package that installs design-system guardrails and agent
skills into any repo, in Production mode (around an existing codebase) or Prototype mode
(a new prototype workspace). `npx uxagent setup` copies the skills, docs, and scripts into
a project's `.uxagent/`, and those copies are what run there. You are working on the
package itself, not in a project that uses it.

Read [`docs/architecture.md`](docs/architecture.md) before changing anything. It covers
the copy model, the package layout, what a project looks like after setup in each mode,
the kinds of file setup writes, the lock and updates, the script contract, and the rules
for writing the docs that ship. The config's options are in
[`docs/configuration.md`](docs/configuration.md).

## Where things are

| Folder | What |
| --- | --- |
| `src/cli/` | The launcher, the update notice, and the asking helper (`uxagent/ask`). |
| `src/config/` | The defaults and the config loader (`uxagent/config`), the only reader of `.uxagent/config.json`. |
| `src/registry/` | The component registry reader (`uxagent/registry`), the only parser of a project's `components.md`. |
| `src/setup/` | The setup command, the only installer: install, update, check, reset, status. |
| `scripts/<skill name>/` | One script per skill that has one, with an `index.mjs` that exports `cli`. Setup copies them into a project's `.uxagent/scripts/`. |
| `agents/` | What agents in a project read: skills, context, reference, prompts. Setup copies them into a project's `.uxagent/`. Listed in `agents/manifest.json`. |
| `templates/` | What setup seeds into a project, including the Prototype mode workspace, and the templates it renders. |
| `schema/` | The JSON schema for `.uxagent/config.json`. |
| `test/` | `node --test` suites, and the doc checks in `test/docs/`. |
| `docs/` | For people working on the package. Not shipped. |

## Rules

1. **`agents/` and `templates/` describe a project, not this repo.** Their paths
   (`ux/users/`, `design-system/guidelines/`) are paths in a project. Follow
   "Writing the docs" in `docs/architecture.md`.
2. **No project paths in code.** Ask `loadConfig()` (`src/config/load.mjs`).
3. **Every script has a skill.** A command is the script of the skill it is named after,
   in `scripts/<skill name>/`, run as `npx uxagent <skill name>` without `uxagent-`.
4. **Skills use scripts.** Anything deterministic goes in the script; the skill adds
   judgment and conversation, runs the script, and never re-implements what it does.
5. **A new skill or script means a manifest entry in the same change**
   (`agents/manifest.json`: `module`, `command`, `summary`, `requires`). So does adding,
   renaming, or removing any file under `agents/`.
6. **A new placeholder in a seeded file** gets a stub row in
   `agents/skills/uxagent-setup/checklist.md` in the same change.
7. **The validator and its contract change together** (see "Changing the validator" in
   `docs/architecture.md`). Never rename a validator rule id or a checklist item or stub
   id.
8. **Setup is the only installer, and projects trust it with their repo.** Never make it
   write outside the project, overwrite a file it did not write, replace a copied file the
   project changed (an update merges into it through git, or leaves it alone), or rewrite
   a seeded file.

## Checks

Run both before committing:

```bash
npm test
```

```bash
npm run test:docs
```

To try the package in a real project, see "Trying the package in a real project" in
`docs/architecture.md`.

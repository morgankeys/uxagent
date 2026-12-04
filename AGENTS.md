# AGENTS.md

This repo is **uxagent**, an npm package that installs design-system guardrails and agent
skills into any repo, in Production mode (around an existing codebase) or Prototype mode
(a new prototype workspace). `npx uxagent setup` writes the skills and docs into a
project's `.uxagent/.library/`, where agents read them; the scripts run from the installed
package. A project changes a skill or a script by making it its own in
`.uxagent/customizations/` (`npx uxagent customize`). You are working on the package
itself, not in a project that uses it.

Read [`docs/architecture.md`](docs/architecture.md) before changing anything. It covers
the two zones of a project, the package layout, what a project looks like after setup in
each mode, the kinds of file setup writes, the lock, updates, and the change log, the
script contract, and the rules for writing the docs that ship. The config's options are in
[`docs/configuration.md`](docs/configuration.md).

## Where things are

| Folder | What |
| --- | --- |
| `src/cli/` | The launcher, the notice that an update is half done, and the asking helper (`uxagent/ask`). |
| `src/config/` | The defaults and the config loader (`uxagent/config`), the only reader of `.uxagent/config.json`. |
| `src/registry/` | The component registry reader (`uxagent/registry`), the only parser of a project's `components.md`. |
| `src/setup/` | The three commands that are part of the package: `setup` (the only installer: install, bring up to date, check, reset, status), `update`, and `customize`. Also the change log. |
| `scripts/<skill name>/` | One script per skill that has one, with an `index.mjs` that exports `cli`. They run from the installed package; a project can make one its own with `npx uxagent customize`. |
| `agents/` | What agents in a project read: skills, context, reference, prompts. Setup writes them into a project's `.uxagent/.library/`. Listed in `agents/manifest.json`. |
| `changes/` | The change log: one file per release, saying what changed in each skill and script. Shipped. Written by `npm run changes`. |
| `templates/` | What setup seeds into a project, including the Prototype mode workspace, and the templates it renders. |
| `schema/` | The JSON schema for `.uxagent/config.json`. |
| `tools/` | Scripts for releasing the package. Not shipped. |
| `test/` | `node --test` suites, and the doc checks in `test/docs/`. |
| `docs/` | For people working on the package. Not shipped. |

## Rules

1. **`agents/` and `templates/` describe a project, not this repo.** Their paths
   (`ux/users/`, `design-system/guidelines/`) are paths in a project. Follow
   "Writing the docs" in `docs/architecture.md`.
2. **No project paths in code.** Ask `loadConfig()` (`src/config/load.mjs`).
3. **Every script has a skill.** A command is the script of the skill it is named after,
   in `scripts/<skill name>/`, run as `npx uxagent <skill name>` without `uxagent-`.
   `setup`, `update`, and `customize` are the exception: their code is in `src/setup/`,
   and a project cannot customize them.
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
   write outside the project, overwrite a file it did not write, overwrite a library file
   that was edited (it stops and says how to keep or drop the edit), write anything in
   `.uxagent/customizations/`, or rewrite a seeded file.
9. **A change to a skill or a script means a new change-log entry.** Run
   `npm run changes` after the last such change and commit `changes/<version>.json`;
   `npm test` fails while it is out of date. Nothing is ever merged into a project's
   customization: the change log is how a project learns what changed. Tag every release
   `v<version>`, because the next release's entry is written by comparing with that tag.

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

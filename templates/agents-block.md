## uxagent

This repo uses [uxagent](https://github.com/morgankeys/uxagent): design-system guardrails
and skills for building UI with AI agents. This section is written by `npx uxagent setup`;
don't edit it by hand. Settings are in `.uxagent/config.json`.

- `.uxagent/` holds what uxagent reads and records here: the config, setup progress, and
  two folders.
  - `.uxagent/.library/` is uxagent's: its skills (`skills/`) and docs (`context/`,
    `reference/`, `prompts/`). `npx uxagent setup` writes it and rewrites it on every
    update. Never edit a file there. If one is missing, run `npx uxagent setup`.
  - `.uxagent/customizations/` is this project's: its own versions of uxagent's skills
    and scripts, and the docs it adds, such as the conventions it has learned
    (`context/`). uxagent never writes there. To change what a skill or a script does
    here, make it this project's own with `npx uxagent customize` (`/uxagent-customize`),
    then edit that version.
- uxagent's scripts run from the installed package, as `npx uxagent <command>`. Updating
  uxagent takes two steps: install the new version, then run `npx uxagent setup` to bring
  the skills and docs along. `npx uxagent update` (`/uxagent-update`) does both.
- `{{ux}}/` holds example users and organizations, flows, patterns, and the content
  guidelines.
- `{{designSystem}}/` holds the design system: token sources, guidelines, the component
  registry, the token usage map, and the deviations backlog. "In this codebase" in its
  `README.md` says how this codebase implements it.
<!-- if:hasApps -->
- The code that uses the design system is under {{sourceFolders}}.
<!-- endif -->
<!-- if:prototype -->
- This is a prototype workspace. `{{prototypes}}/` holds the code, one folder per
  prototype, each recorded as an app under `apps` in `.uxagent/config.json`.
  `npx uxagent stack-setup` adds one. Nothing there is a source of truth, so a prototype
  can be deleted and built again. `ARCHITECTURE.md` describes the workspace.
<!-- endif -->
<!-- if:noPrototype -->
- There is no prototype yet. Before any work in code, create one with
  `/uxagent-stack-setup`, which helps the user choose what to build it with.
<!-- endif -->
<!-- if:customDesignSystem -->
- uxagent's docs write `design-system/` for the design-system folder. In this repo it is
  `{{designSystem}}/`.
<!-- endif -->
<!-- if:customUx -->
- uxagent's docs write `ux/` for the UX folder (users, flows, patterns, content). In this
  repo it is `{{ux}}/`.
<!-- endif -->

Two commands are the same in every project: `npx uxagent design-tokens` regenerates the
token CSS, and `npx uxagent design-validator` checks the code against the design system
(the docs call it the validator). Every other command belongs to an app and is named by
role (`dev`, `build`, `lint`, `check`, `stories`, …): each app under `apps` in
`.uxagent/config.json` maps the roles to its real commands in `commands`, and records what
it is built with in `stack`.

### Read before acting

Load these on demand. If your task involves the left column, read the right column first.

| If your task involves... | Read this first |
| --- | --- |
{{routes}}

### Non-negotiable rules

These apply to every task.

- **Never hand-edit generated files.** If a file's header says `GENERATED` or `do not edit
  by hand`, regenerate it with the documented command. The one carve-out: where a
  generated file reserves fields for human and agent notes, those fields are meant to be
  edited and are read back on the next run (for example, the `Rationale:` lines in the
  deviations backlog). What uxagent writes outside `.uxagent/` (this section, its skill
  stubs, its Cursor rules) changes through `.uxagent/config.json` and `npx uxagent setup`.
<!-- if:validator -->
- **Never weaken lint or validation rules to suppress design-system deviations.**
  The validator reports them. Fix the root cause or log the deviation in the backlog. Do not
  disable or loosen a rule, add an ignore comment, or widen the token usage map, in the
  validator or in any linter. When you log one, write your best guess of why on its
  rationale line; leave the "needs review" sentinel only when the reason is genuinely
  unclear.
- **Component styles are scoped and token-driven.** No inline styles, no hardcoded color,
  spacing, or radius. A style is either global (in the global stylesheet) or a
  component's (in its scoped block), never in the other's place; the validator fails when
  one is. Never weaken that check or add to the allowed global classes list to clear it.
  In a project styled with Tailwind, a class from the design system's theme takes the
  place of a scoped style: see "In a Tailwind project" in `{{doc:context/design-system.md}}`.
<!-- endif -->
<!-- if:workflow -->
- **Keep tracks of work organized.** A new thread starts a new branch from an up-to-date
  `main`. Use another base only when the user specifies one, and stay on the current
  branch only when the user says to keep working on it. If the repo is already dirty with
  work this chat did not create, ask what to do and leave that work untouched. Once the
  branch for this chat is clear, commit and push without a separate ask. Never commit
  directly to `main` or `staging` unless this chat was told to work on that branch.
  Opening a pull request still waits for an ask.
<!-- endif -->
<!-- if:tokens -->
- **The token pipeline must preserve alpha.** A translucent token must come out of the
  pipeline translucent, and the build includes a regression guard that fails when one
  doesn't. Never simplify, remove, or bypass that guard; fix the transform. Why and how:
  "the alpha gotcha" in `{{doc:skills/design-tokens/SKILL.md}}`.
<!-- endif -->

### Operating notes

- The person you are working with may be a designer who has not set up a codebase before.
  Lead them through anything they have to do themselves, in plain words, one step at a
  time, and do the technical work for them. See `{{doc:context/guiding-users.md}}`.
<!-- if:validator -->
- The validator and the token usage review are never skipped or switched off. What happens
  to a finding depends on its kind:
  - **Technical problems** (formatting, code lint, invalid CSS, type errors, a failing
    build): fix them yourself and carry on. Tell the user only when the fix is risky: it
    could change how the product looks or behaves, removes or rewrites their work, or
    needs a decision.
  - **Design problems** (design-system deviations, token misuse) come only from the
    validator and the token usage review, never from `lint`, and never fail CI once recorded. Fix
    the clear ones. For the rest, tell the user what was found and ask whether to fix them
    now or carry on. Either way they stay recorded in the deviations backlog or the token
    usage review file, never dropped.
  - **Scoping errors** (a style outside its global or component home) are the one design
    finding that fails the validator and CI. Fix them before carrying on; ask the user only
    when it is unclear whether a style should apply everywhere.
<!-- endif -->
- Keep the code, `{{ux}}/`, and `{{designSystem}}/` in sync when a change spans them.
- When you learn a durable convention, record it in `.uxagent/customizations/context/`,
  in the folder for its subject, and add a row for it to this file, outside this section.

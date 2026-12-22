---
name: figma-connect
description: Set up Figma Code Connect and write its mapping files, for one component or all of them, and troubleshoot it when it fails. Use when the user invokes /figma-connect, asks to link code components to Figma, when another skill has built a component that has a Figma counterpart, or when `connect` fails or Dev Mode shows generic code instead of the project's components.
---

# /figma-connect

Links the project's code components to their Figma components, so Dev Mode and the Figma
tools show this project's code instead of generic markup. This is the one place Code
Connect is set up, extended, and fixed.

It works **for one component or for all of them**. Another skill that has just built a
component (such as [`figma-import`](../figma-import/SKILL.md)) runs it for that component
only; nothing else is set up or connected unless the user asks.

Read first and follow throughout:

- **Rules:** the Code Connect rules in
  [`design-catalog.md`](../../context/design-catalog.md#rules-once-the-tools-are-on) and
  [the registry rules](../../context/design-catalog.md#the-registry). The registry and its
  property mappings are the record every mapping file follows.
- **Tool facts:** [Figma Code Connect](../../reference/tooling.md#figma-code-connect)
  (template files, commands, tokens, plans) and the
  [Figma MCP server](../../reference/tooling.md#figma-mcp-server).

The script, `npx uxagent figma-connect [component]`, does the parts that need no
judgment: it checks the setup, lists which components are connected and which are ready,
writes a starting file for one component from its registry row, and with `--connect` runs
the app's `connect` command. It never installs, publishes, or overwrites anything. Its
`--help` lists the options.

Safe to rerun.

## Steps

### 1. See where things stand

Run `npx uxagent figma-connect`, adding the component's registry name when the job is one
component, and `--app <name>` when the config has more than one app and no component is
named.

- `figma` is `false` in `.uxagent/config.json`: stop. The project does not use Figma.
- The component is not in the registry, has no code path or Figma node link, or its code
  path points outside the project: fix the row first, following the registry rules (for a
  component built from Figma, the node
  link is the one the user gave). Never invent a link or a path.
- Every setup line is `ok`: go to step 3.

### 2. Finish the setup

Only the lines marked `todo`, in the app's folder (or the project root for a one-app
project). Tell the user in a sentence what this gives them before you start.

1. Add `@figma/code-connect` as a dev dependency, pinned to an exact version.
2. Create `figma.config.json` with `codeConnect.include` matching the mapping files next
   to the components (`<app folder>/**/*.figma.ts`, or `.figma.js` when the app has no
   TypeScript), and the `label` and `language` for the app's `stack` (see the setup table
   in [`tooling.md`](../../reference/tooling.md#figma-code-connect)). Check the
   [config file docs](https://developers.figma.com/docs/code-connect/api/config-file/)
   for the current keys. For TypeScript, add `@figma/code-connect/figma-types` to
   `compilerOptions.types` in the app's `tsconfig.json`.
3. Point the app's `connect` role, under `apps` in `.uxagent/config.json`, at Code
   Connect's local check, `npx figma connect parse --exit-on-unreadable-files`. Run it
   once: if it asks for a token here, say so under "Component catalog" in
   `design-system/README.md`, and add `FIGMA_ACCESS_TOKEN` as a CI secret only if the
   project's CI runs `connect`.
4. Add `FIGMA_ACCESS_TOKEN=` to `.env.example` at the project root, and check that `.env`
   is ignored by git.
5. In CI (uxagent's is `.github/workflows/ci.yml`), replace the `connect` placeholder with
   the real command, if the project has that workflow.

Run the script again: every setup line should be `ok`.

### 3. Write the mapping

For the component asked for, or, when connecting all, for each one the script lists as
ready:

1. Run `npx uxagent figma-connect <Name>`. It writes the file next to the component's
   code, named after the code file (`Button.figma.ts` beside `Button.tsx`,
   `alert-dialog.figma.ts` beside `alert-dialog.tsx`; `.js` when the app has no
   TypeScript), with the Figma URL, the source, and one property per row of the registry's
   property mapping. Put a registry name that holds a space in quotes. An existing file is
   left alone: read it instead.
2. Read the Figma component with the Figma MCP server. Load Figma's own Code Connect
   skill if one is available; it knows the template API. Compare the component's
   properties and variants with the file, and with the code component's real props:
   - Fix each property's name and values so they match both sides. Map instance-swap,
     boolean, and text properties too, not only variants.
   - Fix the import line to the path this project imports the component from.
   - When Figma has a property the registry's property mapping lacks, add it to the
     registry in the same change. When the two disagree, ask the user which is right.
3. Run `npx uxagent figma-connect <Name> --connect` and fix what `connect` reports until
   it passes.
4. Put `✓` under Code Connect in the component's registry row.

When the job was one component, stop here. The script's last lines list other components
that could be connected; mention them to the user in one line and connect them only if
they say yes.

### 4. Publishing is the user's step

Publishing sends the mappings to Figma. From then on, everyone who opens those components
in Dev Mode sees this project's code beside the design. It is done with the user's own
Figma token, which acts as them in Figma. So agents and CI never publish, and you never
ask for the token or let it be pasted into the chat.

Say that to the user in two sentences, then walk them through it one step at a time. Wait
for each step, and ask them to paste what a command printed (never the token) so you can
read it with them.

1. **Check the plan.** Code Connect needs the seat and plan that
   [`tooling.md`](../../reference/tooling.md#figma-code-connect) names. If theirs does not
   include it, stop here and offer `@storybook/addon-designs` instead (the
   `figma-addon-designs` setup item).
2. **Create a token.** In Figma, in their account settings, they create a personal access
   token ([Figma's steps](https://help.figma.com/hc/en-us/articles/8085703771159)) with the
   two scopes `tooling.md` names: Code Connect, write, and File content, read. Figma shows
   the token once, so they copy it then. It expires on the date they choose.
3. **Put it where the command looks.** They add one line to the `.env` file at the
   project root, creating the file if it is not there:

   ```
   FIGMA_ACCESS_TOKEN=<the token>
   ```

   Check first that `.env` is ignored by git (step 2 set that up), and say why it matters:
   the token is a password, and a committed password is public.
4. **Try it without publishing.** From the project root:

   ```bash
   npx figma connect publish --dry-run
   ```

   It checks every mapping against Figma and publishes nothing. Help them fix whatever it
   reports (the Troubleshooting table below covers the usual causes), and run it again
   until it is clean.
5. **Publish.**

   ```bash
   npx figma connect publish
   ```

   It lists each component it published.
6. **See it.** They open one of those components in Figma, switch to Dev Mode, and select
   it. The code panel shows this project's component with its props, where it used to show
   generic CSS.

To take it back: `npx figma connect unpublish --dry-run` shows what would be removed, and
`npx figma connect unpublish` removes every mapping these files published. To remove one
component only, the command takes that component's Figma link (`--node`) and its label
(`--label`); `npx figma connect unpublish --help` lists them.

When they publish again later, after a mapping changes, only step 5 is needed until the
token expires.

### 5. Report

Say which components are connected now, which are ready and were left alone, which
cannot be connected yet and why (no Figma link, no code), and whether publishing is still
to do. Commit per [`git-workflow.md`](../../context/git-workflow.md) or the project's own
conventions (`feat` for mappings, `chore` for the setup).

## Troubleshooting

Start with `npx uxagent figma-connect --connect`: it shows the setup and the `connect`
output together.

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| The script says a file does not match `codeConnect.include` | The include glob in `figma.config.json` is narrower than where the files are | Widen the glob; do not move the file away from its component. |
| `--connect` says `connect` is "n/a" | The app's `connect` command is set to `"n/a"`: Code Connect's check is switched off for this app | Nothing ran, and that is not a failure. To use it, set `connect` as step 2 says. |
| `connect` says a file is unreadable | A syntax error, or a template that builds a snippet with string concatenation | Fix the file; build snippets only with `figma.code`. |
| `connect` or publish says the URL is not a component | The link points at a frame or an instance, not the main component | Replace it in the registry and the file with the main component's link (right-click it in Figma, Copy link to selection). |
| Publish fails with a permission error | The token lacks a scope, or the seat or plan does not include Code Connect | Check the token scopes and plan in [`tooling.md`](../../reference/tooling.md#figma-code-connect). |
| Published, but Dev Mode or the Figma MCP shows generic code | On a Professional plan, the mappings are for a framework that is not the team's active one; or the file maps a different node | See the plan notes in `tooling.md`; check the URL. |
| A mapping was made in Figma's Code Connect UI | The UI and the files both claim the component | The files win only with `publish --force`; ask the user which to keep. |

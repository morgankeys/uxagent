---
name: uxagent-editor-setup
description: Make the user's code editor show the project's files properly. Looks at the repo, the project's stack, and the editor in use, then sets up what is missing so every file type gets syntax highlighting and lint problems show as underlines while editing. Asks when anything is unclear. From a session with no editor (a cloud session), explains what it is for and asks which editor and file types to set up. Use when the user invokes /uxagent-editor-setup, after a stack is chosen, when files show as plain text or with the wrong colors, or when the user opens the repo in a new editor.
---

# /uxagent-editor-setup

Makes the files in this project look right in the user's editor: syntax highlighting for every
file type in the apps' folders, and the project's linters shown as underlines while they edit, so a
problem is visible before `lint` or the validator runs. It changes no code and adds no check:
what `lint` and the validator decide stays the same with or without it.

For VS Code, Cursor, and Antigravity, `npx uxagent editor-setup` does the mechanical part:
it finds the file types and linters and writes the committed editor files. This skill is the
conversation around it, and the setup for every other editor. Safe to rerun. A run with
nothing to do says so (step 5).

**Read [`guiding-users.md`](../../context/guiding-users.md) before you start.** Many users
have never installed an editor extension. Name things the way their editor does, give one
step at a time, and do everything you can yourself.

Which extension or setting does what, per editor, is in "Editor" in
[`tooling.md`](../../reference/tooling.md#editor). This file holds the steps only.

## Steps

### 1. Find out what the repo needs

Run `npx uxagent editor-setup --dry-run`. It lists the file types in each app's folder,
the linters and formatter it found, and what it would write. It writes nothing. Then add
what it can't see:

- **The stack.** Read each app's `stack` in `.uxagent/config.json`, and "In this codebase"
  in `design-system/README.md` for anything else that changes how files read.
- **No stack yet.** If the config has no app, or an app's `stack` is still `null`, say
  that the editor setup depends on the stack, and offer
  [`/uxagent-setup`](../uxagent-setup/SKILL.md) to choose one first. The Markdown and JSON
  in `design-system/` and `ux/` need nothing extra in any common editor.
- **Linters it can't read.** The script looks for Stylelint, ESLint, and Prettier in
  `package.json` and their config files. A linter set up another way (a replacement
  tool, a config in a subfolder) it misses; ask, or read the project's `lint` command in
  `.uxagent/config.json`.
- **What is already set up.** The report says what the editor's files already hold.

### 2. Find out which editor

- **Hints, never proof.** Look at the environment and the repo: `TERM_PROGRAM=vscode`
  (VS Code and editors built on it, Cursor included; it does not say which one, so ask),
  `TERMINAL_EMULATOR=JetBrains-JediTerm`
  (a JetBrains IDE), `ZED_TERM` (Zed), and project folders such as `.vscode/`, `.idea/`,
  or `.zed/`. A folder can be left over from someone else, so confirm with the user before
  you change anything based on it.
- **No editor here.** When `CLAUDE_CODE_REMOTE=true`, or nothing points to an editor, this
  session can't see one (a cloud session, for example). Explain the point of the skill in a
  sentence or two: their editor needs a small add-on for some file types, or those files
  show as plain text and errors don't show while they edit. Then ask which editor they use
  and, if the stack isn't chosen yet, which file types they expect to work with.
- **Still unclear,** or an editor not covered in [`tooling.md`](../../reference/tooling.md#editor): ask. Don't guess an
  editor, an extension, or a setting.

### 3. Compare and plan

For VS Code, Cursor, and Antigravity, the dry run is the plan: it lists the extensions to recommend and
the settings it would add, each with its reason. Check it against what the user told you,
and look for the gaps it can't:

- **Highlighting:** every file type in the apps' folders gets proper colors and language support.
- **Lint underlines:** every linter the project has shows its problems in the editor, for
  every file type it checks in `lint`, using the same config `lint` uses. A linter that
  checks `.svelte` files in `lint` but only `.css` files in the editor is a gap.
- **Design-system hints:** if the validator runs on Stylelint, the editor's Stylelint
  extension loads the validator's rules, so it shows both CSS errors and design-system
  findings. Say what the second kind means: a hint to use a token, never an error to fix
  before carrying on (see
  ["Validation and linting"](../../reference/design-in-code.md#validation-and-linting)).
  The editor shows these for stylesheets and style blocks only. Findings in JSX inline
  styles (`style={{ … }}`) appear when the validator runs, not in the editor.
  If the validator runs some other way, skip this.
- **Formatting:** the project's formatter is the editor's formatter for these file types.
  The script recommends the Prettier extension and sets nothing more. Ask before turning
  on format on save, because it rewrites files as they are saved.
- **Another editor** than VS Code, Cursor, or Antigravity: the script does not cover it. Use the
  matching section of [`tooling.md`](../../reference/tooling.md#editor).

If there are no gaps, go to step 5.

### 4. Set it up

- **VS Code, Cursor, and Antigravity: run `npx uxagent editor-setup`,** with
  `--editor cursor` or `--editor antigravity` when it is one of those. It merges into
  `.vscode/extensions.json` and `.vscode/settings.json` and never removes what the project
  already has. If it says a file was left untouched, read why: a file with a syntax error
  needs fixing first. Only project settings go in these files: which extensions to
  recommend, which file types each linter checks and with which config. Never personal
  ones such as a theme, a font, or a keyboard shortcut. Add anything the script leaves to
  you (a formatter setting the user asked for) by hand, in the same files.
- **Another editor:** write its shared project files by hand from
  [`tooling.md`](../../reference/tooling.md#editor).
- **Confirm each extension id** you add by hand on the marketplace the editor uses before
  you add it. Never add an id from memory. The ids the script writes are the ones in
  `tooling.md`.
- **Installing on the user's computer.** The script installs nothing. If this session runs
  on the user's computer and the editor has a command-line installer, offer to run it. Ask
  first: it changes their machine, not the repo. Otherwise give them the one step to take:
  open the project's root folder in the editor and accept its offer to install the
  recommended extensions (or name the exact extensions to install). The root folder
  matters: an editor opened on a subfolder doesn't see settings at the project root.
- **Commit** the project files with the rest of the change. In a cloud session, say they
  arrive when the user next pulls the branch.
- **Say what changed** in terms they can check: "`.svelte` files now show in color;
  invalid CSS shows a red underline." Then ask them to open one file of each type and say
  whether it looks right. For the underlines, offer to add a deliberate mistake to a
  scratch file so they can see one, then remove it.

### 5. Already set up

When the script says there is nothing to change, and nothing else is missing, say so
plainly, with the file types covered. Then ask whether
anything still looks wrong to them, or whether there is something else they want from
their editor. If something looks wrong, troubleshoot (below).

## Troubleshooting

Check these in order, and ask the user to check only what you can't see yourself:

1. **The project's root folder is the one open in the editor**, not a subfolder or a single file.
2. **The extension is installed and enabled** for this workspace (editors can disable an
   extension per workspace).
3. **The file is recognized as the right language.** Most editors show the language in
   the status bar; if it says Plain Text, the language association is missing.
4. **The linter is told to check that file type** (for Stylelint in VS Code,
   `stylelint.validate` lists the language ids; by default only CSS and PostCSS).
   `npx uxagent editor-setup` adds the ids for the file types in the apps' folders.
5. **The linter finds its package and config.** If they live in a subfolder while the
   editor opens the project root, run an install there if its dependencies are missing;
   some extensions also need to be told the working folder (see
   [`tooling.md`](../../reference/tooling.md#editor)).
6. **The editor's built-in CSS checks disagree with Stylelint,** so the same line shows
   two different messages. Turn the built-in ones off in the project settings.
7. **The extension needs a restart** after its settings change. Ask the user to reload
   the editor window.

When a fix took real digging, record it in
`.uxagent/customizations/context/`. Known problems and fixes are in
[`troubleshooting/`](../../context/troubleshooting/README.md).

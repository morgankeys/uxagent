# What each platform export holds

Companion to [`design-system-platforms.md`](design-system-platforms.md). Each target's
package is written to its own folder in `design-system/export/platforms/`, with a
`README.md` of import steps. It is generated, never hand-edited.

`npx uxagent design-export` writes the guideline and token files from `design-system/`
every time. Component source, and the zips and tarballs that carry it, are added only when
`design-system/platform-components/manifest.json` validates. The command does not read the
project's code to find components; the
[`design-export`](../skills/design-export/SKILL.md) skill writes the
manifest. A tarball is laid out as npm lays out a package, with everything under
`package/`, so `npm install` takes it as a file.

Every target gets the same guideline folder. `Guidelines.md` is the entry point and routes
to the other files:

| Path | Contents |
| --- | --- |
| `setup.md` | Import `tokens.css` once, before component CSS; the default mode, and the `data-mode` values when tokens have modes |
| `foundations/<guideline>.md` | One file per filled guideline, under its own name: `color.md`, `typography.md`, `layout.md`, `motion.md`, and so on |
| `foundations/shape-and-elevation.md` | The shape and elevation guidelines, together |
| `components/<name>.md` | One file per ported component: its summary and props |

Unfilled stubs are left out, and so is any line that names a project folder.

`tokens.css` holds every token as a custom property named from its path in the token files
(`--color-primary`): the default mode under `:root`, each other mode under
`:root[data-mode="<mode>"]`. The names are the export's own and do not carry the project's
token namespace. Figma Make's and Replit's packages hold it every time; the others hold it
in their library source, and carry the token values in the text below.

Lovable's `instructions.md`, Bolt's `project-prompt.md`, and v0's `import-notes.md` hold
one text: a short opening, every filled guideline in full, a table of every token, and the
names of the ported components. Lovable and Bolt take 10,000 characters at most. When the
text is longer, that platform's package is not written, the other packages still are, and
the run exits 1 and lists what the text holds, largest first.

## DESIGN.md

The `design-md` target writes `design-system/export/DESIGN.md` from the design-system
sources. It is one file, not a package: nothing for it goes in
`design-system/export/platforms/`.

- AI Studio: attach `DESIGN.md` to the prompt in Build mode, or paste it into System
  instructions, and ask it to follow the file.
- Stitch: import `DESIGN.md` as the project's design system.
- Any repo-reading agent: copy `DESIGN.md` to the root of the repository that agent works
  in. In this project it is an export, and git ignores it.
- To check it with Google's linter, at the version `/design-export` pins:
  `npx uxagent design-export --lint`.

## Lovable

In `design-system/export/platforms/lovable/`. The command always writes `instructions.md`
and `guidelines/`, unless `instructions.md` is over the limit. The project and its zip are
added only when a component manifest validates.

| Path | What it is |
| --- | --- |
| `instructions.md` | The full text described above, for the Instructions field |
| `guidelines/` | The guideline folder |
| `design-system-lovable-design-system.zip` | The library project, zipped for upload |
| `project/` | The same project, unzipped |

Inside the project: `package.json`, tokens in `src/styles/tokens.css`, a barrel at
`src/index.ts`, components in `src/components/`, and knowledge in `.lovable/system.md`
(the same text as `instructions.md`) and `.lovable/rules/` (the guideline folder). It is
library source, not an app that runs: it has no build setup and no style-guide page.
`.lovable/system.md` is never overwritten by Lovable; `.lovable/rules/` may be
regenerated on release.

**A Lovable design system (paid plans)**

1. On lovable.dev, click **+** on the prompt box, then **Design** → **Use a design system** → **Create design system**.
2. In the new project's chat, upload the zip and tell Lovable to keep `src/` and `.lovable/` as the library source: components, the barrel, `src/styles/tokens.css`, and the knowledge files.
3. Check what Lovable built from it in the preview.
4. Click **Release version**. Only a released design system can be attached.
5. Attach it from **+** → **Project** → **Design system**, or start a project from **+** → **Design** → **Use a design system**.

A public Git URL can replace the upload. Lovable cannot fetch a private repository.
One design system per project.

**Instructions (all plans)**

1. Open **Project settings** → **Instructions** (or **Workspace settings** → **Instructions**).
2. Paste `instructions.md`.

This carries tokens and rules. Lovable builds components from the guidelines. The same
text can live in a top-level `AGENTS.md`, which Lovable reads on every message.

## Replit

In `design-system/export/platforms/replit/`. The command always writes everything in the
table. Component source under the skill's `assets/components/` is added only when a
component manifest validates.

| Path | What it is |
| --- | --- |
| `.agents/skills/design-system-design-system/` | An Agent skill: `SKILL.md`, `references/`, and `assets/` |
| `design-system-design-system-skill.zip` | The same skill, zipped |
| `replit.md` | A block to append to a project's `replit.md` |
| `custom-instructions.md` | A few lines for workspace custom instructions |

The skill's `assets/` holds `tokens.css`, `tokens.json` (each token's name and value, or
its value in each mode), and component source. `references/` is the guideline folder.
`SKILL.md` tells Agent to copy `assets/` into the project once and import `tokens.css`
before other CSS.

**One project**

1. Unzip the skill into `.agents/skills/` so `SKILL.md` sits at `.agents/skills/design-system-design-system/SKILL.md`.
2. Append `replit.md` to the project's `replit.md`.
3. Ask Agent to build something. It loads the skill when the task touches UI.

**Every project in a workspace**

1. In **Workspace Settings**, add the skill from the zip (or from a public GitHub repo). Skills require a paid plan.
2. Paste `custom-instructions.md` into workspace custom instructions. Those load on every message (Pro and Enterprise).

**Replit Design**

1. Start a design system from the home-page prompt box, or **Extract design system** from a mockup's menu.
2. Attach `design-system/export/DESIGN.md` (the `design-md` target), and optionally the skill's `tokens.css`, as the source. The Replit package holds no copy of it.
3. Review the result, then **Save design system**.

Replit Design re-derives its tokens and components from the seed, so the result is
close to this project's design system rather than identical. The skill options carry the
exported CSS.

## Bolt.new

In `design-system/export/platforms/bolt/`. The command always writes `project-prompt.md`,
`agent-instructions.md`, and `guidelines/`, unless `project-prompt.md` is over the limit.
The source zip and tarball are added only when a component manifest validates.

| Path | What it is |
| --- | --- |
| `project-prompt.md` | The full text described above, for a single project |
| `agent-instructions.md` | A few lines for the import's **Agent Instructions** field |
| `guidelines/` | The guideline folder |
| `design-system-design-system-0.0.0.tgz` | An npm package of TypeScript source: `package.json`, `src/index.ts`, `src/components/`, `src/styles/tokens.css`. Not built, and without the guidelines |
| `design-system-design-system-source.zip` | The same source, with the guideline folder in `docs/` |
| `package/`, `source/` | The two archives, unpacked |

**A team design system (paid Team plan)**

1. On the Bolt home page, click **+** at the bottom-left of the chat box → **Import your design system**.
2. Choose **Set up myself**.
3. Under **Sources**, upload the tarball under **NPM** and the zip under **Files**. A published package's npm name can replace the tarball, but the export's package is not ready to publish (see Figma Make).
4. Paste `agent-instructions.md` into **Agent Instructions**.
5. Click **Generate**. Bolt reports back in about 45 to 60 minutes with a Storybook.
6. In a new chat, pick it from **Design System** in the toolbar, then **Build now**. For an existing project, attach it under project settings → **Design system**.

A team can add or sync 10 design systems per week. Docs alone produce a theme;
packages and repos produce components.

**A single project (any plan)**

Paste `project-prompt.md` as the first message and attach the tarball so Bolt can
install the package. Without the package, Bolt builds components from the prompt alone.

## v0

In `design-system/export/platforms/v0/`. The command always writes `import-notes.md` and
`guidelines/`. The source zip, with its component registry, and the tarball are added only
when a component manifest validates.

| Path | What it is |
| --- | --- |
| `import-notes.md` | The full text described above and a line saying nothing is deprecated, for the notes step. No length limit applies |
| `guidelines/` | The guideline folder |
| `design-system-design-system-source.zip` | TypeScript source (`package.json`, `src/`), the guideline folder in `docs/`, and `registry.json` |
| `design-system-design-system-0.0.0.tgz` | The same source as an npm package, without `docs/` and `registry.json`. Not built |
| `source/`, `package/` | The two archives, unpacked |

`source/registry.json` is one file: the registry's name and one `registry:component` item
per ported component, listing its files in `src/components/`. There is no theme item,
because shadcn color names are not guessed, and no built item files, so there is no URL
for `npx shadcn add` or **Open in v0** to fetch. Hand v0 the zip instead:

**Design Systems 2.0**

1. Go to <https://v0.app/design-systems> and start an import.
2. Attach the zip. Attach the tarball as well if generated apps should install the package rather than copy the source. A public GitHub URL can replace the upload.
3. Paste `import-notes.md` in the notes step.
4. Review the starter app v0 builds: page background, fonts, button shapes, and primary color.
5. Approve. On a paid plan, a team owner can make the skill the team default.

With no source zip, paste `import-notes.md` with the import, or attach
`design-system/export/DESIGN.md`.

## Figma Make

In `design-system/export/platforms/figma-make/`. The command always writes `guidelines/`
and `tokens.css`. The package and its tarball are added only when a component manifest
validates.

| Path | What it is |
| --- | --- |
| `guidelines/` | The guideline folder. `Guidelines.md` stays at the top |
| `tokens.css` | The token CSS |
| `package/` | An npm package of TypeScript source: `package.json`, `src/index.ts`, `src/components/`, `src/styles/tokens.css`, and a copy of the guideline folder. Not built |
| `design-system-0.0.0.tgz` | The same package, laid out as npm lays one out, under `package/` |

The package asks for React 18 or later as a peer dependency and has no other dependencies.
Its `package.json` names it `design-system`, at version `0.0.0`, and marks it `private`.

**Publish**

Make installs a package from a registry: public npm, or a Figma-hosted private registry
(paid plans, under **Admin** → **Resources** → **npm registry** → **Manage scopes**). The
exported package cannot be published as it is written. npm refuses a package marked
private, the name has to be one the publisher owns (in practice, under their scope), and a
registry rejects a version it already has. The export does not set the name, the version,
or the `private` flag yet, so until it does, a kit made from an export carries the
guidelines and no package.

**Create the kit**

1. Open a new Make file. **Settings** (top right) → **Create a kit** → **Assemble your kit**.
2. Add the npm package by name, if one is published. Make installs it and its peer dependencies.
3. Replace the file's `guidelines` folder with `guidelines/` from the export. `Guidelines.md` must stay at the top: it is the one file Make always reads.
4. Prompt a page and check that it follows the guidelines and, with a package, imports it and uses the system's components.
5. Move the file out of Drafts, then **Publish kit**, keeping the default `package.json` and `vite.config.ts`.

Teammates attach it with **Add context** → **Select a Make kit**. To update, replace the
guidelines (and bump the package version, if there is one), then **Update kit**.

Do not also add the Figma library's styles. Make flattens variables to raw values, and
they would compete with the CSS variables in `tokens.css`.

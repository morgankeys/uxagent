# Spec: starter design systems in setup

A proposal for UXA-25, UXA-26 and UXA-28, with recommendations for UXA-23 and UXA-24.
These issues are in the project "Offer a shadcn starter design system and Figma file in
setup". Status: built, and shipped in 0.1.0-alpha.2 (the code is `src/setup/starters.mjs`,
`src/setup/starter-checks.mjs`, and `starters/shadcn/`; "Starters" in
[`../architecture.md`](../architecture.md) describes what was built). The decisions are in
[Decisions for Morgan](#decisions-for-morgan), each with the recommendation it was made
from.

A **starter** is a design system that setup can copy into a project that has none: its
tokens, its Figma file, its docs, and, if the user wants them, its components in code.
shadcn/ui is the first. A starter is a one-time scaffold: once it is copied, every file
belongs to the project, and setup never applies it again.

## Decisions for Morgan

| # | Decision | Recommendation |
| --- | --- | --- |
| 1 | When setup asks about a starter | **Decided:** ask on the first run in a bare folder, in both modes. In an existing codebase, never ask; `--starter` still works when given (see [The question](#the-question-uxa-25)). Codebases that already have code but no design system are covered separately, by UXA-30. |
| 2 | How the components get into code for the default stack | **Decided:** ship pinned, unchanged copies of shadcn's component files in the package, rather than running `shadcn init` and `shadcn add` at setup time. The copies are deterministic, testable and work offline. A `tools/` script refreshes them from the registry. |
| 3 | Where the `.fig` lives | **Decided:** committed to the repo in `starters/shadcn/figma/`, but left out of the npm package. Setup downloads it from GitHub, pinned to the release tag, into the project, and tells the user to import it into Figma. The package stays small. Publishing to the Figma Community is outside this project: if it ever happens, that copy is synced from the repo. See [The Figma file](#the-figma-file-uxa-23). |
| 4 | Where Code Connect mappings live (UXA-24) | **Decided:** off by default. The mappings are written once and ship in the starter, in their own folder. `figma-connect` copies them into the project only when the user turns Code Connect on, into one folder away from the component source. The user's file key is set once in `figma.config.json` with `documentUrlSubstitutions`, so the copied files are never edited. See [Code Connect](#code-connect-uxa-24). |
| 5 | Prototype mode: which code the default stack makes | **Decided:** no new stack, flag or setting. In a shadcn workspace, `stack-setup` always installs Tailwind v4, whatever the stack. `--stack react` also gets shadcn's packages and the copied components; `vue` and `plain` get Tailwind but no components, since shadcn's are React-only. `stack-setup` fills in `apps[].stack.styling` as `"tailwind"` itself. See [Default](#default). |
| 6 | Production mode: whether the starter's components are copied into the app | **Decided:** yes. The starter does the same thing wherever it runs: in Production mode it copies the same components, helpers and config into the app as a React prototype in a shadcn workspace gets. The starter is for bootstrapping, so running it over an existing codebase is treated as a likely mistake, not a case to optimize for; setup's rules (never overwrite a file it didn't write) still hold. See [Default](#default). |

## The question (UXA-25)

### What setup asks

On the first run in a bare folder, after the mode question, setup asks:

> **Question:** Do you want to start from a starter design system?
> uxagent can set up a design system for you to build on: its tokens, a Figma file to
> copy, and its components. Choose one, or none to bring your own.
>
> - `shadcn`: shadcn/ui on Tailwind v4, neutral theme, Light and Dark.
> - `none`: no starter. Use your own design system, or start one later.
>
> Answer with: `--starter <shadcn|none>`

- **No default.** Like every setup question, it has no default, and a run without the
  answer exits 3 with nothing changed. A non-interactive run passes
  `--starter none` to keep today's behaviour.
- **The list comes from the starters in the package** (see
  [Pluggable starters](#pluggable-starters)), so a second starter needs no change to setup.
- **In an existing codebase** the question isn't asked: the user already has code, and
  maybe a design system. Building a design system from an existing codebase is UXA-30, not this
  spec. `--starter shadcn` given there does the same as anywhere else (decision 6), but
  never overwrites a file it didn't write: it reports each one it left alone, and the
  UXA-28 checks report what the code is missing. The starter is for bootstrapping, so
  this case isn't optimized for.
- **On a later run,** `--starter` is refused once the config records a starter or once the
  design system has tokens: "This project already has a design system. A starter is only
  applied to a project that has none." This is what makes it a one-time scaffold.

The three cases the issue lists map onto what setup already detects:

| Where the user is starting | What setup sees | Mode | Starter question |
| --- | --- | --- | --- |
| An existing codebase and design system | Code | Production | Not asked |
| An existing design system, no code | A bare folder | Asked, as today | Asked. They answer `none`, and `/uxagent-setup` walks them through importing their own tokens and Figma links |
| Starting from scratch | A bare folder | Asked, as today | Asked |

The conversation (`/uxagent-setup`) puts the question in plain words: "Do you already have
a design system, in Figma or in code?" If they do, the answer is `none`. If they don't, it
offers shadcn with a one-line description of what it gives them.

### What choosing a starter records

`.uxagent/config.json` gets a new top-level key:

```json
"starter": { "name": "shadcn", "version": "0.2.0", "stack": "default" }
```

- `name` is the starter, and `version` is the uxagent version that copied it. `stack` is
  the stack choice from UXA-26.
- The key is information only: no command changes what it does because of it, except
  setup's refusal to apply a starter twice, and `stack-setup` installing the starter's
  styling and components (see [Default](#default)).
- `null`, or no key, means no starter.

The starter also writes the settings it needs, on the first run only, like the rest of
the config:

```json
"tokens": {
  "engine": "tailwind",
  "namespace": "ds",
  "collections": {
    "Theme": { "modes": { "Dark": ".dark" }, "exclude": ["figma-only/*"] }
  }
},
"figma": { "site": null, "library": null },
"validate": { "components": { "allow": ["radix-ui", "@radix-ui/*", "lucide-react", "sonner", "vaul"] } }
```

These are the `tokens` settings UXA-22 built ([PR #16](https://github.com/morgankeys/uxagent/pull/16),
merged): with the engine set, the `Tailwind` collection is implied, so it's neither
exported nor configured, and aliases to it are written as Tailwind's own variables. See
`tokens.engine` in `docs/configuration.md`.

### What a starter installs

Every file is written as a **seeded** file. The project owns it, and setup never writes it
again. Where a starter has its own version of a standard seed (for example
`design-system/README.md`), the starter's version is the one seeded. Setup's existing
rules decide everything else.

| Project path | What | Kind |
| --- | --- | --- |
| `design-system/tokens/<Collection>.zip` | The Figma variables export of every collection, so `npx uxagent design-tokens` builds at once | Seeded |
| `design-system/README.md` | The starter's version: what the system is, where it came from, and how to change it | Seeded (starter's version) |
| `design-system/guidelines/components.md` | A registry row for every component in the starter, with its Figma name. The Code column is filled in when there is code | Seeded (starter's version) |
| `design-system/guidelines/*.md` | Colour, type, shape and layout guidelines written for the starter's tokens | Seeded (starter's version) |
| `design-system/starter.md` | Where the Figma file is, how to import it into the user's Figma, how to set `figma.library`, what a one-time scaffold means, and the rules for agents working in the file (below) | Seeded |
| `design-system/figma/shadcn UI - Code to Figma.fig` | The starter's Figma file, downloaded from GitHub at setup (see [The Figma file](#the-figma-file-uxa-23)). The user imports it into Figma | Downloaded once |

Then setup runs `npx uxagent design-tokens`, so `theme.css` exists before the first
prototype. It prints:

- where the `.fig` is, with the one step the user takes (drag it into Figma, then give
  `/uxagent-setup` the new file's link);
- `figma-library` as an open checklist item, as today.

`--check` reports the starter's files like any other seed, and `--status` lists the open
items.

### Pluggable starters

A starter is a folder in the package, `starters/<name>/`, with a `starter.json`:

```json
{
  "name": "shadcn",
  "title": "shadcn/ui",
  "summary": "shadcn/ui on Tailwind v4, neutral theme, Light and Dark.",
  "figma": { "file": "figma/shadcn UI - Code to Figma.fig", "sha256": "<checksum>" },
  "config": { "tokens": { … }, "validate": { … } },
  "seeds": "seeds/",
  "stacks": {
    "default": { "prototype": "shadcn", "production": null },
    "none": { "files": "generic/" }
  }
}
```

- `seeds/` mirrors project paths (`seeds/design-system/tokens/Theme.zip`).
- Setup reads the list of starters from `starters/*/starter.json`, so adding one is a new
  folder, a manifest entry and tests. Setup's code doesn't change.
- `starters/` is added to `files` in `package.json`. A test checks that every starter's
  manifest is valid and every seed it names exists.
- Starters aren't skills, so they need no `agents/manifest.json` entry. The new checklist
  item `starter-figma` (the Figma copy is made and linked) does get a row in
  `agents/skills/uxagent-setup/checklist.md`, per rule 6.

## The stack (UXA-26)

After a starter is chosen, the next question is how its components get into code.

> **Question:** How do you want the starter's components in code?
>
> - `default`: shadcn's own stack: React, TypeScript, Tailwind v4, and every shadcn
>   component, wired to the starter's tokens.
> - `none`: no code yet. You get a description of each component (its parts, variants,
>   states and the tokens each part uses), to build in any stack later.
>
> Answer with: `--starter-stack <default|none>`

A custom stack ("Vue 3 with UnoCSS") is chosen in the conversation, not with a flag.
`/uxagent-setup` runs setup with `--starter-stack none`, then adapts the generic files
(UXA-27).

### Default

- **Prototype mode:** setup records the choice. `npx uxagent stack-setup` stays the one
  way to add a prototype, and its stacks stay the same (`react`, `vue`, `plain`). The
  starter changes what it installs in that workspace:
  - **Every stack** gets Tailwind v4 (`@tailwindcss/vite`), and its global CSS imports
    Tailwind and `theme.css`. `theme.css` points at Tailwind's variables
    (`var(--color-neutral-900)`), so every prototype in the workspace has to load them.
    Tailwind doesn't stop anyone writing CSS modules or style blocks on top.
  - **`react`** also gets the starter's component files in `src/components/ui/`, the
    helpers in `src/lib/utils.ts` and `src/hooks/`, `components.json` (see
    [UXA-28](#the-config-around-it-uxa-28)), and the components' packages at pinned
    versions. `vue` and `plain` get no components, because shadcn's are React-only; a
    Vue set (shadcn-vue) could come later.
  - It runs `design-tokens`, so `theme.css` is current.
  - There's no `--styling` flag and no new setting. `tokens.engine` is the one setting
    that says Tailwind. `stack-setup` fills in `apps[].stack.styling` as `"tailwind"`
    itself, as it already fills it in for every stack: it's a note for agents on how to
    write styles. Checks don't read it: the validator and the token build tell that an
    app uses Tailwind from its own `package.json` (`tailwindcss`) and its global CSS
    (`@import "tailwindcss"`).
  - The cost: a shadcn workspace can't have a prototype without Tailwind, because its
    theme depends on Tailwind's variables.
- **Production mode:** the same files as a React prototype in a shadcn workspace
  (decision 6), in the app's folder (`apps[].path`, `src` in a bare folder): the
  component files, the helpers, `components.json`, the global CSS importing Tailwind and
  `theme.css`, and the packages added to `package.json` at pinned versions. Production
  mode doesn't scaffold a framework, so in a bare folder the user or their agent adds one
  (Vite, Next.js) around these files afterwards. In an existing codebase, a file that is
  already there is never overwritten: setup reports it, and the UXA-28 checks say what's
  missing. The script stays deterministic and leaves the clean-up to the agent:
  `/uxagent-setup` reads that report and offers to reconcile each file it left alone
  (merge the starter's version into the existing one, or keep the project's), asking
  before it changes the project's code.

The component files are copies of shadcn's `new-york-v4` registry at a pinned commit,
kept in `starters/shadcn/stacks/react/`, unchanged. The Figma file follows shadcn's code
as it is (destructive `text-white`, slider `bg-white`, overlays `bg-black/50`), so the
starter adds no tokens shadcn doesn't have and patches nothing.

`tools/refresh-shadcn.mjs` downloads the registry items at a given commit. It isn't
shipped.

### None

Setup copies the generic files to `design-system/components/`, one Markdown file per
component, taken from the Figma file's components and
`docs/shadcn-quickstart/build-log.md`:

```
design-system/components/button.md
  ## Parts        anatomy, from the Figma component
  ## Variants     variant, size: values, and what each changes
  ## States       default, hover, focus-visible, invalid, disabled: what each changes
  ## Tokens       each part's colour, radius, spacing and type token, per state
  ## Figma        the component's name in the starter's Figma file
```

It registers every component in `components.md`, with an empty Code column.

With no Tailwind, `tokens.engine` is left `null`, and the token build writes the
primitives too. With a stack that uses Tailwind, the skill sets the engine.

## The config around it (UXA-28)

When the stack is `default`, these files make shadcn and Tailwind v4 work. Setup (or
`stack-setup` in Prototype mode) writes each one that is missing. For one that exists, it
checks it and reports what's missing, and never changes it.

| File | Must contain | Check |
| --- | --- | --- |
| `components.json` | `style: "new-york"`, `tailwind.css` naming the global CSS, `tailwind.config: ""`, `tailwind.cssVariables: true`, `iconLibrary: "lucide"`, aliases `@/components`, `@/components/ui`, `@/lib`, `@/lib/utils`, `@/hooks` | The keys exist and the CSS file exists |
| The global CSS (`src/index.css`) | `@import "tailwindcss";`, `@import "tw-animate-css";`, `@import` of `design-system/supplemental/shadcn.css` (the shimmer and scroll-fade classes two components use), `@import "./theme.css";` (or wherever `tokens.css` points), `@custom-variant dark (&:is(.dark *));`, and the base layer shadcn adds (`* { @apply border-border outline-ring/50; }`, `body { @apply bg-background text-foreground; }`) | It imports `theme.css` and declares no theme variables of its own. Variables `shadcn add` writes into it are UXA-29's stray-variables check |
| `design-system/supplemental/shadcn.css` | shadcn's own stylesheet (`shadcn/tailwind.css`), as a copy: no Figma export carries these styles, and the package it comes in is shadcn's whole CLI. It is a seed of the default stack (`stacks/react/seeds/`), so it belongs to the project | It exists, unless the global CSS imports `shadcn/tailwind.css` from the package instead |
| `theme.css` | Generated by `design-tokens` | It exists and has the generated header |
| `src/lib/utils.ts` | `cn()`. shadcn now re-exports it from the `cn` package (`export { cn } from "cn"`) rather than building it from `clsx` and `tailwind-merge` | The file exports `cn` |
| `tsconfig.json` and `tsconfig.app.json` | `compilerOptions.paths: { "@/*": ["./src/*"] }` (no `baseUrl`: `paths` works without it, and TypeScript 7 drops it) | The alias is there |
| `vite.config.ts` | The `@tailwindcss/vite` plugin and the `@` alias | Both are there (a text check, not a parse) |
| `package.json` | Every package in the stack's `stack.json`: Tailwind and its Vite plugin, `tw-animate-css`, the fonts, `cn`, `class-variance-authority`, `lucide-react`, `radix-ui`, and the packages single components import | Each is a dependency (a prototype that isn't React needs only the styling ones) |

- The config records `tokens.engine: "tailwind"`, the setting from UXA-22
  ([PR #16](https://github.com/morgankeys/uxagent/pull/16), merged).
- `setup --check` runs these checks when the config has `starter.name: "shadcn"` and
  `stack: "default"`, and lists each gap with the line to add. It exits 1 only for what
  setup itself would write; a gap in a file the project owns is reported, not failed.
- `validate.globalStylesheets` gets the global CSS, and `validate.tokenFiles` gets
  `theme.css`.

## The Figma file (UXA-23)

- The source file is `CyjGotTJ6Rzmqu2Xi2GxKg` ("shadcn UI - Code to Figma"). It
  replaces the community-kit file `GeggzmrjuzaRR0IiOGPp7g`. How it's built is in
  `docs/shadcn-quickstart/`, which is for working on the package and isn't shipped.
- **The repo holds the `.fig`** (decision 3), saved with Figma's "Save local copy", at
  `starters/shadcn/figma/shadcn UI - Code to Figma.fig`. It is the file of record. If it's ever
  published to the Figma Community, that copy is synced from the repo.
- **It isn't in the npm package.** `package.json` ships `starters/` but leaves out
  `starters/*/figma/`. A test runs `npm pack --dry-run` and fails if a `.fig` is in it.
- **Setup downloads it into the project**, from
  `https://raw.githubusercontent.com/morgankeys/uxagent/v<version>/starters/shadcn/figma/shadcn%20UI%20-%20Code%20to%20Figma.fig`
  (the repository comes from `package.json`, the version is the installed one). It writes
  it to `design-system/figma/shadcn UI - Code to Figma.fig` and tells the user to drag it into
  Figma, then give `/uxagent-setup` the new file's link, which becomes `figma.library`.
  - It checks the download against the `sha256` in `starter.json`, and writes nothing if
    they differ.
  - If the download fails (offline, a proxy, an unreleased version), setup carries on,
    prints the link to download it by hand, and leaves `starter-figma` open.
  - It never overwrites a `.fig` that's already there, and it doesn't download again on
    later runs. `--check` doesn't report the file missing once `figma.library` is set, so
    the user can delete it after importing.
  - An installed version with no tag (a local checkout) downloads from `main` and says so.
- **Pinned to the release tag**, so a project gets the file that matches its skills and
  its token export. A Figma change reaches projects only in a new release.
- **Checksum:** `npm test` fails if the `.fig`'s checksum doesn't match `starter.json`, so
  the two can't drift.
- **Refreshing:** a release step in `docs/releasing.md`: save a local copy from the source
  file, commit it in `starters/shadcn/figma/`, update the checksum, and export the token
  zips in `starters/shadcn/seeds/` from the same Figma version, before the release is
  tagged. The build log records which Figma version each `.fig` came from.
- **Size:** GitHub warns above 50 MB and refuses files above 100 MB. Check the size after
  the first export; under 50 MB it needs no Git LFS.
- `design-system/starter.md` says plainly that the project works in its own copy, so later
  changes to the starter don't reach it.

### Rules for agents working in the file

A project's agent learns most of the file by reading it through the Figma connection. What
it can't easily work out goes in a short section of `design-system/starter.md`:

- Edit the `Theme` variables, never the hidden `Tailwind` ones. `Tailwind` mirrors
  Tailwind's defaults and is never exported.
- `Theme` variables are namespaced: their code syntax is `var(--ds-…)`. A renamed
  namespace (`npx uxagent design-tokens rename-namespace`) changes them all.
- The `figma-only/` group draws what Figma can't (Dark fills with alpha, ring colours).
  It's never exported; change it only to match a `Theme` change.
- `npx uxagent design-tokens` turns the exported variables into `theme.css`, which maps
  the namespaced names to the ones shadcn reads.

It is a seeded file rather than a library file under `agents/`, because it applies only to
projects that chose this starter, and library files reach every project.

## Code Connect (UXA-24)

Code Connect is a paid Figma feature, and it adds files and a dependency that developers
have to live with. So it's opt-in, and its files stay out of the way.

### Who can use it

Figma's docs list a Dev or Full seat on a Professional, Organization or Enterprise plan,
with Professional limited to one library and one framework. But Figma support (December
2025) and Professional users (October 2026) report that Professional refuses custom
mappings: "Code connections can only be made in libraries that are in Organization or
Enterprise plans". So uxagent tells users Organization or Enterprise, and says
Professional may work. Free and Starter plans don't have it.

Without it, users still get most of the value: agents map Figma to code through
`components.md` and the Figma MCP server, and Storybook can show the Figma frame with
`@storybook/addon-designs`. Code Connect adds the real snippet in Dev Mode.

### Off by default

- Setup doesn't copy mapping files, add `@figma/code-connect`, or write
  `figma.config.json`. The setup item for Code Connect reads "later", not missing, until
  the user turns it on.
- `/figma-connect` starts by asking about the plan, and sets things up only on a yes.

### Ready-made in the starter, copied on opt-in

- The mappings are written and tested once against the starter's Figma file, and ship in
  `starters/shadcn/code-connect/` (one `<component>.figma.ts` template file each), not
  beside the component copies. `starter.json` names the folder (`"codeConnect":
  "code-connect/"`).
- When the user turns Code Connect on in a project whose `starter` is `shadcn`,
  `figma-connect` copies the folder into the project and checks it with
  `npx figma connect parse --exit-on-unreadable-files`. The copies belong to the project,
  like seeded files: nothing writes them again. Components the starter doesn't have get
  new template files in the same folder.
- Figma-only `type` selectors map to sub-components. For example, menu item `type=label`
  maps to `DropdownMenuLabel`.

### One folder, away from the component source

Template files (`.figma.ts`, the only format Figma still maintains) don't import the
component, so they don't have to sit beside it. In a project:

| Project path | What |
| --- | --- |
| `design-system/code-connect/*.figma.ts` | Every mapping, for starter and project components alike |
| `design-system/code-connect/tsconfig.json` | Carries `@figma/code-connect/figma-types`, so the app's own `tsconfig.json` is untouched |
| `figma.config.json` (project or app root) | `codeConnect.include` points at the folder, plus `label`, `language` and `documentUrlSubstitutions` |

`exclude` can leave anything else out. `figma-connect`'s own scaffold writes new files to
this folder too, so a project has one place for mappings, not one per component folder.

### The file key

Each mapping names its Figma node by URL, with the key of the starter's master file
(`CyjGotTJ6Rzmqu2Xi2GxKg`). The URLs stay valid, so the starter's mappings can be parsed
and previewed in this repo. In a project, `figma.config.json` maps that key to the user's
own copy, from `figma.library`:

```json
{
  "codeConnect": {
    "include": ["design-system/code-connect/**/*.figma.ts"],
    "label": "React",
    "language": "jsx",
    "documentUrlSubstitutions": { "CyjGotTJ6Rzmqu2Xi2GxKg": "<the user's file key>" }
  }
}
```

`@figma/code-connect` 2.2.0 applies `documentUrlSubstitutions` to template files. If the
user re-imports the `.fig`, only this one line changes. Still to verify: node ids survive
a `.fig` import.

### Keeping them current

`setup --check` (and CI, where the project has it) runs `figma connect parse`, so a
mapping that no longer reads fails loudly instead of drifting.

### Follow-ups outside this spec

- The `figma-connect` skill and script: ask about the plan before setting up, copy the
  starter's mappings when `starter` is `shadcn`, write new template files to
  `design-system/code-connect/` instead of beside the component, give that folder its own
  `tsconfig.json`, and set `documentUrlSubstitutions` from `figma.library`. Its include
  check changes with it.
- `agents/reference/tooling.md`, "Plans": add that Professional reportedly refuses custom
  mappings in practice, and say Organization or Enterprise.
- The registry's Code Connect column stays as it is: `✓` once a mapping parses.

## Order of work

1. UXA-22 (PR #16, merged): `tokens.engine`, which everything else uses.
2. UXA-25: the `starters/` folder, `starter.json`, the `--starter` question, seeding, and
   the `starter` config key. Tests use a tiny test starter, not shadcn.
3. UXA-23: commit the `.fig` and its checksum (PR #20), then the download in setup, and the token zips
   in `starters/shadcn/seeds/`.
4. UXA-26: Tailwind and the components in `stack-setup` for a shadcn workspace, the component copies and the refresh tool;
   then the generic files for `none`.
5. UXA-28: the config checks in `setup --check`.
6. UXA-24 and UXA-27, then UXA-29 (the validator) once a starter project exists to test
   against.

# Spec: starter design systems in setup

A proposal for UXA-25, UXA-26 and UXA-28, with recommendations for UXA-23 and UXA-24.
These issues are in the project "Offer a shadcn starter design system and Figma file in
setup". Nothing here is built yet. Each decision Morgan needs to make is in
[Decisions for Morgan](#decisions-for-morgan), with a recommendation.

A **starter** is a design system that setup can copy into a project that has none: its
tokens, its Figma file, its docs, and, if the user wants them, its components in code.
shadcn/ui is the first. A starter is a one-time scaffold: once it is copied, every file
belongs to the project, and setup never applies it again.

## Decisions for Morgan

| # | Decision | Recommendation |
| --- | --- | --- |
| 1 | When setup asks about a starter | Ask on the first run in a bare folder, in both modes. In an existing codebase, never ask; `--starter` still works when given (see [The question](#the-question-uxa-25)). |
| 2 | How the components get into code for the default stack | Ship pinned, unchanged copies of shadcn's component files in the package, rather than running `shadcn init` and `shadcn add` at setup time. The copies are deterministic, testable and work offline. A `tools/` script refreshes them from the registry. |
| 3 | Where the `.fig` lives | **Decided:** committed to the repo in `starters/shadcn/figma/`, but left out of the npm package. Setup downloads it from GitHub, pinned to the release tag, into the project, and tells the user to import it into Figma. The package stays small. Publishing to the Figma Community is outside this project: if it ever happens, that copy is synced from the repo. See [The Figma file](#the-figma-file-uxa-23). |
| 4 | Where Code Connect mappings live (UXA-24) | In the starter, beside the component copies of the default stack, with the Figma file key left as a placeholder. Setup and `figma-connect` fill it in from `figma.library` once the user has their own copy. |
| 5 | Prototype mode: which code the default stack makes | A new `stack-setup` stack, `shadcn`: Vite, React, TypeScript, Tailwind v4 and the starter's components. It is offered only in a workspace whose starter is shadcn, and it's the default there. |
| 6 | Production mode: whether the starter's components are copied into an existing app | No. Production mode installs the tokens, docs and Figma link only. The user adds components with shadcn's own CLI, and the UXA-28 checks report what is missing. |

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
  maybe a design system. `--starter shadcn` given there installs the tokens, docs and
  Figma link only (decision 6), and the UXA-28 checks report what the code is missing.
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
  setup's refusal to apply a starter twice, and `stack-setup` offering the starter's
  stack.
- `null`, or no key, means no starter.

The starter also writes the settings it needs, on the first run only, like the rest of
the config:

```json
"tokens": {
  "engine": "tailwind",
  "namespace": "shadcnui",
  "collections": {
    "Tailwind": { "tier": "primitive" },
    "Theme": { "defaultMode": "Light", "exclude": ["figma-only/*"] }
  }
},
"figma": { "site": null, "library": null },
"validate": { "components": { "allow": ["radix-ui", "@radix-ui/*", "lucide-react", "sonner", "vaul"] } }
```

The exact shape of the `tokens` settings is UXA-22's to decide: its criteria now ask for
the namespaced bridge (`--shadcnui-*` mapped to shadcn's and Tailwind's names), which
draft PR #16 doesn't do yet. The example shows the intent: Tailwind is read for aliases
and never written, and the `figma-only/` group is left out.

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
| `design-system/figma/shadcn-quickstart.fig` | The starter's Figma file, downloaded from GitHub at setup (see [The Figma file](#the-figma-file-uxa-23)). The user imports it into Figma | Downloaded once |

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
  "figma": { "file": "figma/shadcn-quickstart.fig", "sha256": "<checksum>" },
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

- **Prototype mode:** setup records the choice, and `npx uxagent stack-setup` offers a new
  stack, `shadcn`, and makes it the default in that workspace.
  - It scaffolds Vite, React and TypeScript the way the `react` stack does, then adds
    Tailwind v4 (`@tailwindcss/vite`).
  - It copies the starter's component files into `src/components/ui/`, and the helpers
    into `src/lib/utils.ts` and `src/hooks/`.
  - It writes `components.json` and the global CSS (see [UXA-28](#the-config-around-it-uxa-28)),
    and installs the components' packages at pinned versions.
  - It runs `design-tokens`, so `theme.css` is current.
- **Production mode:** not copied (decision 6).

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
| The global CSS (`src/index.css`) | `@import "tailwindcss";`, `@import "tw-animate-css";`, `@import "./theme.css";` (or wherever `tokens.css` points), `@custom-variant dark (&:is(.dark *));`, and the base layer shadcn adds (`* { @apply border-border outline-ring/50; }`, `body { @apply bg-background text-foreground; }`) | It imports `theme.css` and declares no theme variables of its own. Variables `shadcn add` writes into it are UXA-29's stray-variables check |
| `theme.css` | Generated by `design-tokens` | It exists and has the generated header |
| `src/lib/utils.ts` | `cn()`, from `clsx` and `tailwind-merge` | The file exports `cn` |
| `tsconfig.json` and `tsconfig.app.json` | `compilerOptions.paths: { "@/*": ["./src/*"] }` and `baseUrl` | The alias is there |
| `vite.config.ts` | The `@tailwindcss/vite` plugin and the `@` alias | Both are there (a text check, not a parse) |
| `package.json` | `tailwindcss`, `@tailwindcss/vite`, `tw-animate-css`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, and `radix-ui` | Each is a dependency |

- The config records `tokens.engine: "tailwind"`, the setting from UXA-22 (draft
  [PR #16](https://github.com/morgankeys/uxagent/pull/16)).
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
  `starters/shadcn/figma/shadcn-quickstart.fig`. It is the file of record. If it's ever
  published to the Figma Community, that copy is synced from the repo.
- **It isn't in the npm package.** `package.json` ships `starters/` but leaves out
  `starters/*/figma/`. A test runs `npm pack --dry-run` and fails if a `.fig` is in it.
- **Setup downloads it into the project**, from
  `https://raw.githubusercontent.com/morgankeys/uxagent/v<version>/starters/shadcn/figma/shadcn-quickstart.fig`
  (the repository comes from `package.json`, the version is the installed one). It writes
  it to `design-system/figma/shadcn-quickstart.fig` and tells the user to drag it into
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
- `Theme` variables are namespaced: their code syntax is `var(--shadcnui-…)`. A renamed
  namespace (`npx uxagent design-tokens rename-namespace`) changes them all.
- The `figma-only/` group draws what Figma can't (Dark fills with alpha, ring colours).
  It's never exported; change it only to match a `Theme` change.
- `npx uxagent design-tokens` turns the exported variables into `theme.css`, which maps
  the namespaced names to the ones shadcn reads.

It is a seeded file rather than a library file under `agents/`, because it applies only to
projects that chose this starter, and library files reach every project.

## Code Connect (UXA-24)

- Mapping files live in `starters/shadcn/stacks/react/` beside the components
  (`button.figma.tsx`). They're copied with the default stack.
- Each mapping names its Figma node by URL. A user's copy of the Figma file has a new file
  key, though node ids survive duplication. So the files hold a placeholder,
  `https://www.figma.com/design/<FIGMA_LIBRARY>/?node-id=1-87`. `figma-connect` puts in
  the key from `figma.library` the first time it runs, and says so. (To verify: node ids
  survive a `.fig` import.)
- Figma-only `type` selectors map to sub-components. For example, menu item
  `type=label` maps to `DropdownMenuLabel`.
- `/figma-connect` reads `starter` in the config. With the shadcn starter and the default
  stack, it reports the copied mappings instead of scaffolding new ones.

## Order of work

1. UXA-22 (draft PR #16): `tokens.engine`, which everything else uses.
2. UXA-25: the `starters/` folder, `starter.json`, the `--starter` question, seeding, and
   the `starter` config key. Tests use a tiny test starter, not shadcn.
3. UXA-23: commit the `.fig` and its checksum, the download in setup, and the token zips
   in `starters/shadcn/seeds/`.
4. UXA-26: the `shadcn` stack in `stack-setup`, the component copies and the refresh tool;
   then the generic files for `none`.
5. UXA-28: the config checks in `setup --check`.
6. UXA-24 and UXA-27, then UXA-29 (the validator) once a starter project exists to test
   against.

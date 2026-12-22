# Changelog

What changed in each release of uxagent, for the people who use it. Versions follow
[semantic versioning](https://semver.org/); while the version starts with `0.`, any
minor release (0.1 to 0.2) can change how things work.

`changes/` holds a second, machine-readable log, one file per release, that
`npx uxagent customize --changes` reads to show what changed in a skill or script you
customized.

## 0.1.0-alpha.2 (unreleased)

- `npx uxagent design-tokens` can build a Tailwind v4 theme, for the shadcn starter. Set
  `tokens.engine` to `"tailwind"` in `.uxagent/config.json`. The Figma collection named
  `Tailwind` is then Tailwind's own theme: it isn't written, and a variable that aliases
  it gets a literal value (`oklch(0.205 0 0)`), so updating Tailwind never changes the
  theme. The design system's variables are namespaced (`--ds-color-primary`), and a bridge
  maps Tailwind's names onto them (`--color-primary` in `@theme inline`), for classes like
  `bg-primary`. shadcn's bare names (`--primary`, `--radius`) are not written: the
  starter's components read the namespaced ones. `ds` is the default namespace; set your
  own in `tokens.namespace`. The file is `theme.css`.
- `npx uxagent design-validator` flags shadcn's bare names in code (`bare-theme-variable`:
  `var(--primary)`, `bg-(--chart-1)`) and says which name to use instead. Code pasted from
  shadcn that reads them needs that change, because the theme doesn't define them.
- `npx uxagent design-tokens --check` says whether the token CSS is what the export makes,
  writing nothing, and with the Tailwind engine whether the Tailwind values Figma uses are
  the installed Tailwind's. `--json` prints the details, and `--tailwind-dir` reads
  Tailwind from an app's folder. With the engine, the token manifest lists each token's
  bridge names under `bridge`.
- Setup offers a starter design system on the first run in a folder with no code, in
  both modes. shadcn/ui is the first. Choosing one records it as `starter` in
  `.uxagent/config.json`, fills in the settings it needs, and seeds its files. It is
  applied once: after that every file is the project's, and setup refuses to apply a
  starter again. There is no default, so a run with no terminal now needs
  `--starter <name|none>` there; `none` sets up as before. An existing codebase is never
  asked, but `--starter` still works there, and never writes over a file.
  `npx uxagent create-prototype` passes `--starter` on.
- A starter can offer a choice of how its components get into code:
  `--starter-stack <default|none>`. For shadcn/ui, `default` is shadcn's own stack: every
  shadcn component (pinned copies of its new-york-v4 registry), React, TypeScript,
  Tailwind v4 and the Geist fonts. In Production mode setup copies them into the app; in
  a prototype workspace `npx uxagent stack-setup` gives every prototype Tailwind and the
  fonts, and a React one the components. `none` writes a description of each component
  in `design-system/components/` instead, to build in any stack. Either way, each
  component gets a row in the registry, and the design system's README and its colour,
  type, shape and layout guidelines are shadcn/ui's own, written for its tokens.
- Styles that don't come through from Figma, such as an animation or a mask, can live in
  `design-system/supplemental/` as CSS files. They are part of the design system: the
  validator doesn't check them, and code may use the CSS variables they define. The
  shadcn/ui starter's default stack puts shadcn's shimmer and scroll-fade styles there,
  and the app's global stylesheet imports them.
- With a starter's default stack, `npx uxagent setup --check` also checks the config
  around the components: `components.json`, the global stylesheet, the theme, the `cn`
  helper, the `@` alias in the tsconfig and Vite's config, Tailwind's Vite plugin, and the
  packages. It prints each gap with the line that closes it, and never changes those
  files: they are the project's, so a gap doesn't fail the check. A missing one it offers
  to write from the starter: `npx uxagent setup --starter-config add`.

- `npx uxagent design-validator` checks Tailwind projects. With the Tailwind engine it
  reports `theme-drift` (the theme isn't what the export builds) and `primitive-drift` (a
  Tailwind value in Figma isn't exactly Tailwind's), apart from the code findings, since
  their fix is in Figma or a rebuild. Class checks (`primitive-class`, `arbitrary-value`,
  `off-scale-spacing`, `dark-variant-on-semantic`, `unknown-class`) read class names in
  markup, `cn()` and `cva()` calls and `@apply`, and compile them with the app's own
  Tailwind 4. They are on with the engine and opt-in otherwise:
  `validate.tailwind.classes`. In the global CSS, `stray-theme-variable` flags a theme
  variable defined outside `theme.css`.
- Tailwind values in Figma are compared exactly with a mapping that ships with uxagent
  (Tailwind 4.3.5), not with a tolerance, and a Tailwind release that changes a default
  is reported.
- Shadows come from Figma's effect styles: `/figma-styles` records them under `shadows`
  in `design-system/tokens/styles.json`, and the token build writes each as
  `--<namespace>-shadow-<name>`, bridged to Tailwind's `--shadow-<name>`. The shadcn/ui
  starter ships its shadows.
- The shadcn/ui starter's components take every value from the theme: overlay, slider
  thumb and destructive text colours, the focus ring width, the message bubbles, and a few
  radii, sizes and offsets are now Theme variables in its Figma file and tokens, so the
  validator finds no hard-coded value in them.

- The shadcn/ui starter ships its tokens (`design-system/tokens/Theme.zip`), and setup
  builds the theme from them when it applies the starter, so the first prototype has it.
  Setup also downloads the starter's Figma file into `design-system/figma/` from GitHub,
  checked against its checksum. If the download fails, setup carries on and prints where
  to get it.

## 0.1.0-alpha.1 (2026-12-09)

The first alpha, for testers, on npm under `next`: `npm install -D -E uxagent@next`.

## 0.1.0 (unreleased)

The first release.

- `npx uxagent setup` installs uxagent into a repo, in one of two modes:
  - **Production mode**, around an existing codebase. The code stays where it is.
  - **Prototype mode**, a new workspace for prototypes, one per folder under `Code/`.
    `npx uxagent create-prototype <name>` makes the workspace from nothing.
- Skills for Claude Code, Cursor, Copilot, Gemini, and Antigravity, with a command
  behind each one that has a deterministic part:
  - `/uxagent-setup` walks through the rest of the setup and keeps track of what is left.
  - `design-tokens` turns Figma variable exports into CSS custom properties.
  - `design-validator` checks styles and components against the design system, and
    `design-add-components` adds components to its registry.
  - `design-catalog`, `design-export`, `figma-connect`, `figma-import`, and
    `figma-styles` connect the design system to Figma, a component catalog, and
    prototyping tools.
  - `uxagent-stack-setup`, `uxagent-editor-setup`, and `uxagent-pr` set up prototypes,
    editors, and pull requests.
- `npx uxagent update` installs the newest version and brings the project's skills and
  docs along with it.
- `npx uxagent customize` makes a skill or script the project's own, and the change log
  shows what a later release changed in it.

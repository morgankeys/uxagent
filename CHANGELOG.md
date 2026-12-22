# Changelog

What changed in each release of uxagent, for the people who use it. Versions follow
[semantic versioning](https://semver.org/); while the version starts with `0.`, any
minor release (0.1 to 0.2) can change how things work.

`changes/` holds a second, machine-readable log, one file per release, that
`npx uxagent customize --changes` reads to show what changed in a skill or script you
customized.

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

## 0.1.0-alpha.2 (2026-12-22)

- `npx uxagent design-tokens` can build a Tailwind v4 theme, for the shadcn starter. Set
  `tokens.engine` to `"tailwind"` in `.uxagent/config.json`. The Figma collection named
  `Tailwind` is then Tailwind's own theme: it isn't written, and a variable that aliases
  it is written as a literal value (shadcn's own where the variable still has it,
  otherwise Tailwind's), so updating Tailwind never changes the theme. Every variable
  stays namespaced (`--ds-color-primary`), and a bridge gives each one Tailwind's name
  for its utilities (`--color-primary` in `@theme inline`, for `bg-primary`). Nothing
  gets a bare name: there is no `--primary`. `ds` is the default namespace; set your own
  in `tokens.namespace`. The file is `theme.css`.
- `npx uxagent design-tokens --check` says whether the token CSS is what the export makes,
  writing nothing, and with the Tailwind engine whether the Tailwind values Figma uses are
  Tailwind's, by the mapping that ships with uxagent. `--json` prints the details, and
  `--tailwind-dir` reads Tailwind from an app's folder, to say when the installed one
  differs from the mapping's. With the engine, the token manifest lists each token's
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
  Tailwind v4, and the Geist fonts. In Production mode setup copies them into the app; in
  a prototype workspace `npx uxagent stack-setup` gives every prototype Tailwind and the
  fonts, and a React one the components. `none` writes a description of each component
  in `design-system/components/` instead, to build in any stack. Either way, each
  component gets a row in the registry, and the design system's README and its colour,
  type, shape and layout guidelines are shadcn/ui's own, written for its tokens. The
  README and `starter.md` describe the choice made: copied components, or descriptions.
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
  variable defined outside `theme.css`, and `bare-theme-variable` flags a theme variable
  used by a bare name (`var(--primary)`) where the namespaced one belongs.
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
  validator finds no bracketed or hard-coded value in them. A new workspace with the
  starter's components still starts with 65 deviations in them, all in the backlog: 55
  `dark:` variants that shadcn writes in the class, and 10 smaller ones (Sonner's own
  variables and class, two bare `shadow` classes, two spacing steps off the scale, and
  one class Tailwind does not generate). They are shadcn's own
  choices, kept as upstream writes them, so `npx uxagent design-validator --strict`
  fails there until they are given a rationale or an exemption.
- The shadcn/ui starter ships its tokens (`design-system/tokens/Theme.zip`), and setup
  builds the theme from them when it applies the starter, so the first prototype has it.
  Setup also downloads the starter's Figma file into `design-system/figma/` from GitHub,
  checked against its checksum. If the download fails, setup carries on and prints where
  to get it.
- Setup now adds `postcss-selector-parser` at 7.2.1 (it was 7.1.0).

Fixed, from a review of the whole package before this release:

- **Setup.** A prototype workspace's first commit now holds everything setup made,
  including a starter's built theme and its Figma file. With no terminal,
  `create-prototype <name>` says to run `create-prototype` again with the answer, not
  `setup`. `npx uxagent update` on an alpha takes the higher of npm's `next` and `latest`,
  so it reaches the release when that is out. `update` also works with npm 12, which
  prints versions in a new form; before, it said npm did not name a version and installed
  nothing. A checkout with CRLF line endings is up to date. On Windows the package manager
  is run through the shell (not yet tried on Windows). At the root of a pnpm or Yarn 1
  workspace packages are added with `-w` or `-W`, and a failed install shows the package
  manager's last lines.
- **Setup stops, and says what to do, where it used to go wrong:** a `uxagent:start` or
  `uxagent:end` marker that lost its partner (it used to delete or repeat text); Yarn
  Plug'n'Play (it used to add the packages again on every run); `--starter-stack default`
  on a later run with no app recorded (a crash); a lock, Figma file, or starter file
  whose path goes through a link that leaves the project; `--reset=<file>` (it used to
  reset everything) and a value on a flag that takes none; `paths.designSystem` or
  `paths.ux` inside `.uxagent/`, or both the same folder; a module set to something
  other than `true` or `false`.
- **Setup also:** writes nothing to a `CLAUDE.md` or `GEMINI.md` that is a link to
  `AGENTS.md`; copes with two skills folders that are one folder through a link; says so
  when `--git`, `--design-system`, or `--kit` is given on a later run and not used;
  notes when git does not ignore `node_modules/` after it added packages; and adds
  uxagent to a project when the one Node finds, there or in a folder above, is another
  version (it used to count that one as installed, so a new workspace could end up with
  no uxagent of its own).
- **Design tokens.** A build that stops leaves `unpacked/` as it was. A folder under
  `unpacked/` whose zip is gone is still built, and the build says so and names it when
  it clashes. A stroke or border weight is a width (`px`); a font weight stays unitless.
  A name with no Latin letters or digits stops the build with what to do. An alias to a
  variable with a dot in its name resolves. The alpha guard is not thrown by braces or
  semicolons inside a string token. The token use review reads projects in a subfolder of
  their repository, file names outside ASCII, and a git configured without diff prefixes.
  `rename-namespace` lists the mode attributes and style classes it leaves to change by
  hand.
- **Design validator, new findings.** `unscoped-style` now also catches Astro
  `<style is:inline>`, a `<style>` in `<svelte:head>`, and a selector in a CSS module (or
  Vue `<style module>`) with no class, id, or `data-` attribute of its own, such as a bare
  `h1`: these fail the validator, as every scoping error does. The `font` shorthand and
  `grid-gap` are checked like the properties they stand for.
- **Design validator, fewer false findings.** Nothing inside `url()` is read. A class a
  component's own `<style>` block defines is not an `unknown-class`, and neither is the
  text around a Svelte `{…}` in a class attribute. Imports through an app's own
  `tsconfig` paths (`tsconfig.app.json` and referenced configs too) and workspace packages
  are not `third-party-component`. With the Tailwind engine, a variable declared in the
  global stylesheet is reported once.
- **Design validator, also.** The backlog keeps its rationale with CRLF line endings, and
  when several entries share a file, rule, and detail. A setting it cannot use (a
  malformed usage map, an exemption naming a rule that does not exist) or a selector it
  cannot parse exits 2 with a message, not a stack trace. Paths written with `./` match.
  `<style>` blocks in SCSS, Less, Sass, or Stylus are named as not checked. Type-heavy
  `.tsx` files no longer slow the inline-style scan to a crawl. The editor picks up a
  changed config without a restart.
- **Design export.** One package over its platform's length limit no longer stops the
  others: it is named with what takes the room, the rest are written, and the run exits
  1. With the shadcn starter that is Lovable and Bolt.new today. The registry is read as
  every other command reads it, so components with their path in backticks are found.
  A `.tgz` is laid out as npm expects. A Figma export's modes are the ones it declares
  (Light and Dark, not one per group). Zips are the same bytes in every time zone.
  `port-report` reads the classes given to `cn`, `cva`, and the like.
- **Catalog, Code Connect, prototypes.** `design-catalog` counts every registered
  component whose code path exists, whatever its file is called (`button.tsx`), so the
  shadcn starter's 61 components are listed. `figma-connect` names the Code Connect file
  after the code file and imports the component by its real export; it refuses a code
  path outside the project, and `--connect` with `connect` set to `"n/a"` is not a
  failure. In a starter workspace, `stack-setup` writes every stack's first page in
  Tailwind classes (the Vue and plain pages used to fail the validator), records
  a React prototype's components in the registry's Code column, and takes them out with
  `--remove`. `design-add-components` says which file got the row when two share a name.
  The editor's Stylelint config finds the project whatever folder the editor starts in.

## 0.1.0-alpha.1 (2026-12-09)

The first alpha, for testers, on npm under `next`: `npm install -D -E uxagent@next`.

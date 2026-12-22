# UX Agent

UX Agent is a suite of tools that make Design and UX an integrated, tangible, and quantifiable component of AI-native codebases and projects. 

UX Agent is designed to leverage AI agents and AI-native IDEs. However, many UX Agent features can be installed and run manually, if you choose.

**Table of contents**
- [Getting started](#getting-started)
- [Features](#features)
- [Philosophy](#philosophy)
- [Prototypes vs Production](#prototypes-vs-production)
- [Compatibility](#compatibility)
- [What you will need](#what-you-will-need)
- [How it works](#how-it-works)
- [Configuration options](#configuration-options)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

# Getting started

> [!important]
> UX Agent is in alpha. Until 0.1.0 is released, the alphas are published on npm under the `next` tag, and a plain `npm install uxagent` gets an empty placeholder. Use `uxagent@next`, as the commands below do. Expect things to change between alphas; the [changelog](https://github.com/morgankeys/uxagent/blob/main/CHANGELOG.md) says what did.

## NPM
Install UX Agent via `npm` in any repository. You will need Node 22.22 or later.

```
npm install -D -E uxagent@next
```

This installs uxagent as a development dependency, so that it doesn't affect your production build. `-E` records the exact version, so everyone on the project runs the same alpha.


Next, set up UX Agent within the project:

```
npx uxagent setup
```

This adds UX Agent's skills and docs to a `.uxagent/` folder, creates starter `design-system/` and `ux/` folders, and adds skill stubs to your agent's skill folders so that the skills are visible to agents by default. It asks before it adds anything to your `package.json`. You can run it again at any time.

Lastly, have your agent run this skill:

```
/uxagent-setup
``` 

The agent will run an assessment on your codebase and interactively configure all UX Agent features. The skill will keep track of what you have set up, so you can leave your progress at any time and restart from a new thread by simply calling the skill again.

You can also handle setup manually: `npx uxagent setup --status` shows what is left, and the `uxagent-setup` skill's checklist says how to do each item.

## Starting a new prototype
No codebase yet? Create a prototype workspace:

```
npx uxagent@next create-prototype my-idea
```

This makes a `my-idea` folder with everything set up, including git. Open it in your editor and have your agent run `/uxagent-stack-setup` to create your first prototype, then `/uxagent-setup` to bring in your design system.

## Starting from a starter design system
No design system yet either? In a folder with no code, setup asks whether to start from a starter. The first one is [shadcn/ui](https://ui.shadcn.com): its tokens, a Figma file to copy, its guidelines, and (if you want them) its components on React, TypeScript, and Tailwind v4. To choose without being asked:

```
npx uxagent@next create-prototype my-idea --starter shadcn --starter-stack default
```

`--starter none` brings your own design system instead, and `--starter-stack none` gives you a written description of each component to build in any stack. A starter is copied once: after that every file is yours, and updates never touch it. An existing codebase is never asked, but `npx uxagent setup --starter shadcn` works there too, and never writes over a file.

Once setup is done:

1. **Put the Figma file to work.** Import the `.fig` file from `design-system/figma/` into Figma, then have your agent run `/uxagent-setup` and give it the new file's link. `design-system/starter.md` has the details.
2. **Get the components into code**, if you chose the `default` stack. In a prototype workspace, `/uxagent-stack-setup` adds them to each React prototype; Vue and plain HTML prototypes get the theme and fonts only. In Production mode, setup copies them into your app and prints the command that installs the packages they need.

## Updating
```
npx uxagent update
```

This installs the newest version and runs setup. While you are on an alpha, that is the newest alpha, or the release once it is out. If you customized a skill or script, it tells you which ones UX Agent changed, so you can bring the changes across.

# Features

| Feature                              | Description                                                                                                                                                                                                                                      |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Starter design system | Start from shadcn/ui instead of a blank page: design tokens, a matching Figma file, guidelines, and 61 components, all yours to change. |
| Design-token pipeline                | Convert tokens to CSS variables readable in your codebase. Accepts variable collections exported from Figma.                                                                                                                                         |
| Export to prototyping tools          | Export your design system to a package compatible with popular prototyping tools. Currently supported: Lovable, Replit, Bolt, v0, Figma Make, and the DESIGN.md standard (AI Studio, Stitch, and others).                                        |
| Validator                            | Review your UI for design system compliance using linting and checks. Flags raw values, incorrect scoping, tokens used for the wrong purpose, and third-party components, and tracks them all in a backlog. When it flags a third-party component, agents check whether one of your existing components could be used instead. |
| Prototyping for less technical users | Skills and scripts designed to leverage agents to abstract away development minutiae: choosing a stack, setting up your editor, saving work in git, and opening pull requests, all explained in plain language.                                                                            |
| Create prototyping workspace         | Create a dedicated workspace for prototyping with one command, `npx uxagent create-prototype`.                                                                                                           |
| Figma to code     | Build code components from Figma components, link them with Figma Code Connect, and bring Figma's saved styles into your tokens. Uses the Figma MCP. |
| Component catalog | Keep a registry of your components and a Storybook story for each, so agents know what already exists.                                               |


# Philosophy
UX Agent uses skills and scripts to deeply integrate Design and UX rules into a codebase. It can be used as part of a production codebase or to quickly generate prototypes. 

UX Agent is also intentionally designed to leverage AI-agents and AI-native editors. UX Agent features rich skills that leverage deterministic scripts, but then directs agents to implement and configure those tools in tailored, intelligent ways that streamline the setup process and help you work through nuanced choices.

UX Agent also includes skills that enable traditionally non-technical roles to more easily work in codebases and/or produce high-fidelity, ux and design-system compliant prototypes.

The goal of UX Agent is to make user experience and design quality more tangible to codebases and agents—and thus more visible and enforceable. This should shift the role of Product Design from a bottleneck to an essential input; from a case-by-case add-on, to a maintainer of systems. 

# Prototypes vs Production
UX Agent works in two modes: Production or Prototype. 

Running `npx uxagent setup` sets up Production mode around an existing codebase, or if the folder is empty, asks which mode to use.

## Production mode
This is the default way to use UX Agent. Install the package and it layers on tools to help you enforce design system and UX standards in your codebase. Any existing code stays where it is, including your git workflow, linters, and CI.

## Prototype mode
Alternatively, if you would like a specialized workspace for experimentation and prototyping, run `npx uxagent create-prototype <name>` (or have your agent use the `uxagent-create-prototype` skill) to create a special project structure that is more focused on design and UX documentation, with a disposable, contained codebase. The layout ships with UX Agent, so it always matches the version you have installed.

This mode simplifies the nuances of a production codebase and instead orients the folder structure and workflow around UX prototyping. The root has three folders: `design-system/` and `ux/` for your design system and UX documentation, and a single Code/ folder that contains all prototyping code, one folder per prototype. This allows:

- Easy navigation for users less acquainted with code and development
- Disposable code. `npx uxagent stack-setup` adds a prototype (React, Vue, or plain HTML and CSS) and `--remove` throws one away, so it is easy to completely rebuild a prototype, or keep several prototypes based off of the same context.

UX Agent's setup skills (see All skills below) are also designed around this use case of prototyping and/or less technical users.


# Compatibility
UX Agent installs as a dev dependency, so your project needs Node (22.22 or later). Its scripts are written for styles in CSS, CSS modules, or Svelte, Vue, or Astro style blocks, plus inline styles in JSX. In a project that uses Tailwind 4, the validator also reads class names, and the token pipeline can write a Tailwind theme. Other CSS-in-JS (styled-components, Emotion) is not checked. The validator runs on Stylelint, which stays your project's own dev dependency; setup offers to add it.

While UX Agent is designed for the stack above, it keeps your exported token values as JSON, so you could work with your agent to adapt the token script to produce variables for non-web platforms.

## Agents and editors
UX Agent sets up skills for Claude Code, Cursor, GitHub Copilot, Gemini, and Google Antigravity. It also writes an `AGENTS.md`, so any agent that reads one can use it. Editor setup (syntax highlighting and lint underlines) covers VS Code, Cursor, and Antigravity.

# What you will need
The following are key inputs that you will need to make the most of UX Agent.

## A Design System
UX Agent works by translating Design and UX standards to something that codebases can consume—but the value of that relies on having a consistent and well defined system. 

Don't have one yet? [Start from the shadcn/ui starter](#starting-from-a-starter-design-system), and change it as you go.

**These values often already live in Figma files (or other design tools). UX Agent is ready-made to take variables exported from Figma and convert them to code-readable variables.**

Once you have installed UX Agent into your codebase, use Figma Dev Mode to export each variable collection, and save the zip files to `./design-system/tokens/`. Then have an agent use the `/design-tokens` skill (or run `npx uxagent design-tokens`) to turn them into CSS variables. Use the `/figma-styles` skill to bring in saved styles (eg type settings) as well; that one reads Figma through the Figma MCP.

The following is a recommended set of variables/styles. It is a suggestion, not a requirement: UX Agent does not assume how your variables are named or grouped.

| Kind       | Description                                                                                           |
| ---------- | ----------------------------------------------------------------------------------------------------- |
| Color      | Color palette, dark/light scheme, opacities, etc. Based on a scale and linked to use-based variables. |
| Typography | Fonts, weights, sizes, line-height, tracking, etc. Organized into a clear, use-based scale.           |
| Spacing    | Padding and other spacing values, based on a core scale and linked to use-based variables.            |
| Shape      | eg Corner radii, border widths                                                                        |
| Elevation  | Drop-shadows organized by use and intensity (which creates a sense of "elevation").                    |
| Motion     | Easing functions and timings.                                                                         |
| Layout        | Grid, breakpoints, and page structure, built on your spacing scale.   |
| Accessibility | Contrast, focus states, and other rules that apply across components. |

Your system does not have to be complete to get started. Focus on core styles first, and build out from there. Over time, you can refine, expand, and evolve your system, making your product/prototype more compliant and higher-fidelity.

> [!note]
> ### Leveraging AI to build-out your system
> Brands, design systems, and UX standards are not always well-documented, but AI presents the opportunity to streamline the process. Planned: skills that analyze designs and extract implicit design choices (eg color palettes, common typography choices, spacing), so designers can refine them into a system with their agents.

## Component library
If you have a system of Figma components, you can use the Figma MCP to build those components directly from your designs.

Use the `/figma-import` skill with a link to a component or frame to have your agent create code components. The skill directs agents to carefully review your component, its structure, its variants, and properties, and to create a code component that closely matches what you have in Figma. This is great for creating a shared language between Figma and code.

The skill will also map your component to Figma using Figma Code Connect (you can also use the `/figma-connect` skill to set up Code Connect for all components). Publishing the mappings to Figma is a step you run yourself; the skill walks you through it.

### Existing component libraries
If you already have existing coded components (or if you prefer not to build from Figma), you can also point UX Agent to those components. Use the `/design-add-components` skill to identify the existing components and have UX Agent incorporate them into the validation workflow.

Either way, your components end up in a registry (`design-system/guidelines/components.md`) that agents and the validator read. Use the `/design-catalog` skill to add Storybook and keep a story for each one.

## UX Patterns
While Design Systems can be built directly into your codebase, UX Patterns are more difficult to quantify. Today the `ux/` folder holds your users, organizations, and content guidelines, which agents read when they build. A structured format for patterns and flows, and a skill that reviews an experience against them, are planned.

> [!note]
> UX pattern features are currently a work-in-progress. I am experimenting with converting patterns into a structured framework that can then be used by agents in a consistent way.


# How it works

## Installed folder structure

| Folder         | Purpose                                                                                                     |
| -------------- | ----------------------------------------------------------------------------------------------------------- |
| .uxagent/      | Configuration, all skills, and the docs agents read. UX Agent rewrites the skills and docs on every update; your own versions go in .uxagent/customizations/. |
| design-system/ | Design tokens, guidelines, and the component registry. Also the deviations backlog and exports.             |
| ux/            | Users and organizations, content guidelines, and placeholders for UX patterns and flows. Do not store real user data. |
| AGENTS.md      | Tells agents how to work in the project. UX Agent keeps its own marked block up to date; the rest is yours. |
| Skill folders  | A small stub per skill in your agent's skill folder (eg `.claude/skills/`), pointing into `.uxagent/`.      |
| Code/          | Prototype mode only. One folder per prototype.                                                              |

The `design-system/` and `ux/` folders can be renamed or moved in the config. UX Agent's scripts run from the installed package in `node_modules`.

## All skills

| Skill                      | What it does                                                                                                                              |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| **Setup**                  |                                                                                                                                           |
| `uxagent-setup`            | Guided configuration of UX Agent to work with your codebase, environment, and editor. Can also check, update, and repair an installation. |
| `uxagent-update`           | Updates UX Agent to its newest version, then goes through what changed with you.                                                          |
| `uxagent-customize`        | Makes a skill or script your own so you can change it, and looks after the ones you have.                                                 |
| `uxagent-create-prototype` | Creates a new prototype workspace in a new folder.                                                                                        |
| `uxagent-stack-setup`      | Adds a prototype to a workspace: helps you choose a stack, then scaffolds the code. Prototype mode only.                                  |
| `uxagent-editor-setup`     | Sets up syntax highlighting and lint underlines in your editor.                                                                           |
| `uxagent-pr`               | Commits your changes, pushes, and opens a pull request. Part of the `workflow` module, which is on in Prototype mode and off by default in Production mode. |
| **Design system**          |                                                                                                                                           |
| `design-tokens`            | Regenerates design tokens from a Figma export. Also reviews whether tokens are used for their intended purpose.                           |
| `design-validator`         | Sets up the design-system validator and works through what it finds.                                                                      |
| `design-add-components`    | Brings your existing components into the workflow: registers them and allowlists the packages you use.                                    |
| `design-catalog`           | Turns on Storybook, then fills in the component registry and a story for each component.                                                  |
| `design-export`            | Exports the design system as DESIGN.md and as packages for Lovable, Replit, Bolt, v0, and Figma Make.                                     |
| **Figma**                  |                                                                                                                                           |
| `figma-import`             | Builds code components from a Figma component or frame.                                                                                   |
| `figma-connect`            | Sets up Figma Code Connect and maps code components to their Figma counterparts.                                                          |
| `figma-styles`             | Brings Figma's saved styles (eg type settings) into your tokens as utility classes.                                                       |

## Scripts

The following commands do the deterministic work of the package. They can be used manually, as `npx uxagent <command>`. See Compatibility for the kinds of project they are written for.

To change what a skill or a command does in your project, run `npx uxagent customize` (or ask your agent to use `/uxagent-customize`). Your version lives in `.uxagent/customizations/`, and UX Agent never overwrites it.

| Command                 | What it does                                                                                                                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `setup`                 | Installs UX Agent in a project, or updates it. `--check` reports what a run would change, `--status` shows setup progress, `--reset` puts files back as shipped.                                                                                             |
| `update`                | Installs the latest version of UX Agent with your package manager, then runs setup.                                                       |
| `customize`             | Makes one of UX Agent's skills or scripts your own, in `.uxagent/customizations/`. Also lists your customizations and shows what UX Agent changed in its own version. |
| `create-prototype`      | Makes a new prototype workspace in a new folder.                                                                                                                                                                                                             |
| `stack-setup`           | Adds a prototype to a workspace (React, Vue, or plain HTML and CSS). `--remove` throws one away.                                                                                                                                                             |
| `editor-setup`          | Writes the editor settings for syntax highlighting and lint underlines.                                                                                                                                                                                      |
| `design-tokens`         | Ingests design tokens and translates them to global CSS variables. Designed for variable exports from Figma. `review` lists token uses for an agent to check.                                                                                                |
| `design-validator`      | Analyzes the codebase for adherence to design-system tokens and components. Flags raw values, misused tokens, and third party components.<br><br>- Leverages linting/Stylelint.<br>- Third party components can be allowlisted in config.<br>- Tracks deviations in a backlog.<br>- Fails on scoping errors; `--strict` fails on any deviation. |
| `design-add-components` | Proposes registry rows and allowlist entries for the components you already have.                                                                                                                                                                            |
| `design-catalog`        | Lists which components are registered and which have a story.                                                                                                                                                                                                |
| `design-export`         | Exports design tokens and design system guidelines to packages that are compatible with popular prototyping tools.<br><br>- Lovable<br>- Replit<br>- Bolt<br>- v0<br>- Figma Make<br>- DESIGN.md standard (AI Studio, Stitch, and others)                    |
| `figma-connect`         | Checks the Figma Code Connect setup and scaffolds mappings from the component registry.                                                                                                                                                                      |


# Configuration options

UX Agent keeps every setting for a project in one file, `.uxagent/config.json`. Setup writes it on the first run, and from then on it belongs to you. Edit it by hand or let `/uxagent-setup` fill it in, then run `npx uxagent setup` again.

| Option     | What it sets                                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------------------------------ |
| `mode`     | `production` or `prototype`.                                                                                       |
| `agents`   | Which agent tools get skills: `claude`, `cursor`, `copilot`, `gemini`, `antigravity`.                              |
| `paths`    | Where the `design-system/` and `ux/` folders are.                                                                  |
| `apps`     | Each codebase that uses the design system: its folder, its stack, and its commands (dev, build, lint, and so on).  |
| `figma`    | Links to your Figma files, or `false` if you do not use Figma.                                                     |
| `modules`  | Turns a part of UX Agent on or off: `tokens`, `validator`, `figma`, `catalog`, `export`, `workflow`, `lint`, `ci`. |
| `skills`   | Leaves out a single skill.                                                                                         |
| `starter`  | The starter design system setup applied, if any. Setup writes it; it is a record, not a setting to change.        |
| `tokens`   | The prefix for your CSS variables (`ds` by default), how each Figma collection and mode is written, and whether the design system builds on Tailwind (`engine`). |
| `validate` | What the validator checks and what it allows: global stylesheets, allowed values, exemptions, allowlisted packages, and the Tailwind class checks. |

The `workflow`, `lint`, and `ci` modules are off by default in Production mode and on in Prototype mode. Every option is described in the [configuration reference](https://github.com/morgankeys/uxagent/blob/main/docs/configuration.md).

# Roadmap
Planned, not built yet:

- **UX patterns and flows.** A structured format for both, so agents can use them consistently.
- **UX review.** A skill that reviews an experience against your patterns, with its own backlog of UX issues.
- **Design analysis.** Skills that extract implicit design choices from existing designs and help build them out as a system.
- **Review branch.** A branch that hides work-in-progress features from reviewers and still takes changes from its base.
- **Prototype to Production.** A way to turn a prototype workspace into a Production mode project.
- **Non-Node codebases.**

# Contributing
Working on UX Agent itself? Start with [`AGENTS.md`](https://github.com/morgankeys/uxagent/blob/main/AGENTS.md) and [`docs/architecture.md`](https://github.com/morgankeys/uxagent/blob/main/docs/architecture.md). How a release reaches npm is in [`docs/releasing.md`](https://github.com/morgankeys/uxagent/blob/main/docs/releasing.md). One rule to know up front: after any change to a skill or a script, run `npm run changes` and commit the result, or `npm test` will fail. Every release is tagged `v<version>`.

# License
MIT. See [LICENSE](https://github.com/morgankeys/uxagent/blob/main/LICENSE).

The shadcn/ui starter includes other people's work under the MIT, ISC, and SIL Open Font licences (shadcn/ui, Tailwind CSS, Lucide, and the Geist fonts). Their notices are in [`starters/shadcn/LICENSES.md`](https://github.com/morgankeys/uxagent/blob/main/starters/shadcn/LICENSES.md).
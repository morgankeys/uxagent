
UX Agent is a suite of tools that make Design and UX an integrated, tangible, and quantifiable component of AI-native codebases and projects. 

UX Agent is designed to leverage AI agents and AI-native IDEs. However, many UX Agent features can be installed and run manually, if you choose.

**Table of contents**
- Getting started
- Features
- Philosophy
- Compatibility
- 

# Getting started

## NPM
Install UX Agent via `npm` in any directory or repository.

```
npm install -D uxagent
```

This installs uxagent as a development dependency, so that it doesn't affect your production build.

Next, initialize UX Agent within the project:

```
npx uxagent init
```

This copies all folders, skills, scripts, and resources into the project. It also adds skill-stubs to your root skill folders so that all skills are visible to agents by default.

Lastly, have your agent run this skill:

```
/uxagent-setup
``` 

The agent will run an assessment on your codebase and interactively configure all UX Agent features. The skill will keep track of what you have setup, so you can leave your progress at any time and restart from a new thread by simply calling the skill again.

You can also read the skill file yourself if you want to handle setup manually. {{link to file}}

## Without npm
Alternatively, clone this repo:

{{Instructions go here}}

# Features

| Feature                              | Description                                                                                                                                                                                                                                      |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Design-token pipeline                | Convert tokens to variables readable in your codebase. Accepts variable collections exported from Figma.                                                                                                                                         |
| Export to prototyping tools          | Export your design system to a package compatible with popular prototyping tools. Currently supported: Lovable, Replit, Bolt, v0, Figma Make, and the DESIGN.md standard (AI Studio, Stitch, and others).                                        |
| Validator                            | Review your UI for design system compliance using linting and checks. Audit all views and components to ensure they do not use raw values or incorrect scoping. AI skills review whether existing components could be used instead of custom UI. |
| Prototyping for less technical users | Skills and scripts designed to leverage agents to abstract away development minutiae while also taking advantage of powerful capabilities like experimental branches.                                                                            |
| Create prototyping workspace         | Automatically create a dedicated workspace for prototyping. Specialized folder structure abstracts away code to focus on UX workflows.                                                                                                           |


# Philosophy
UX Agent uses skills and scripts to deeply integrate Design and UX rules into a codebase. It can be used as part of a production codebase or to quickly generate prototypes. 

UX Agent is also intentionally designed to leverage AI-agents and AI-native editors. UX Agent features rich skills that leverage deterministic scripts, but then directs agents to implement and configure those tools in tailored, intelligent ways that streamline the setup process and helps you work through nuanced choices.

UX Agent also includes skills that enable traditionally non-technical roles to more easily work in codebases and/or produce high-fidelity, ux and design-system compliant prototypes.

The goal of UX Agent is to make user experience and design quality more tangible to codebases and agents—and thus more visible and enforceable. This should shift the role of Product Design from a bottleneck to an essential input; from a case-by-case add-on, to a maintainer of systems. 

# Prototypes vs Production
UX Agent is designed to work in two loosely defined modes: standard or prototype.

## Standard mode
This is the straightforward/default way to use UX Agent. Install the package into an existing codebase and it layers on tools to help you bring enforce design system and UX standards in that codebase.

## Prototype mode
Alternatively, if you are not necessarily trying to adapt an existing codebase, you can use the `create-prototype` skill to create a special project structure based on the Prototyping-Kit repo ({{Git link goes here}}).

This mode is specially designed to simplify the nuances of a production codebase and instead orients the folder structure and workflow around UX prototyping. This includes easy-to-find root folders for design system and UX documentation, exporting, and skills, as well as a single `/Code` folder that contains all prototyping code. This allows:

- Easy navigation for users less acquainted with code and development
- Disposable code, meaning it is easy to completely rebuild a prototype, and/or contain multiple prototypes based off of the same context.

UX-agent's "Workflow skills" (see below) are also designed around this use case of prototyping and/or less technical users.


# Compatibility
While UX Agent is fairly platform agnostic, it was developed first for web-based applications. The token pipeline is designed to translate design tokens into global CSS variables that can then be used across HTML/CSS/Javascript applications.

That said, because UX Agent stores tokens as platform-agnostic values, you could easily work with your agent to customize the pipeline to produce variables for non-web platforms. 

## What you will need
The following are key inputs that you will need to make the most of UX Agent.

### A Design System
UX Agent works by translating Design and UX standards to something that codebases can consume—but the value of that relies on having a consistent and well defined systems. 

**These values often already live in Figma files (or other design tools). UX Agent is ready-made to take variables exported from Figma and convert them to code-readable variables.**

Once you have installed UX Agent into your codebase, use Figma Developer mode to export each variable collection, and save to `./design-system/tokens/`. Then have an agent use the `/get-figma-styles` skill to extract saved styles (eg type settings, compound colors, etc) as well.

The following is a recommended set of variables/styles that you should have defined:

| Kind       | Description                                                                                           |
| ---------- | ----------------------------------------------------------------------------------------------------- |
| Color      | Color palette, dark/light scheme, opacities, etc. Based on a scale and linked to use-based variables. |
| Typography | Fonts, weights, sizes, line-height, tracking, etc. Organized into a clear, use-based scale.           |
| Spacing    | Padding and other spacing values, based on a core scale and linked to use-based variables.            |
| Shape      | eg Corner radii, border widths                                                                        |
| Elevation  | Drop-shadows organized by use and intensity (which creates a sense of "elevation).                    |
| Motion     | Easing functions and timings.                                                                         |

Your system does not have to be complete to get started. Focus on core styles first, and build out from their. Over time, you can refine, expand, and evolve your system, making your product/prototype more compliant and higher-fidelity.

> [!note]
> ### Leveraging AI to build-out your system
> Brands, design systems, and UX standards are not always well-documented, but AI presents the opportunity streamline the process. Designers can use UX Agent skills to analyze designs and extract implicit design choices (eg identify color palettes, common typography choices, spacing, etc). Designers can then work with agents to review and refine common patterns into a system which agents can build out in Figma (using the Figma MCP), as well as in a codebase.

### Component library
If you have a system of Figma components, you can use the Figma MCP to build those components directly from your designs.

Use the `import-from-figma` skill with a link to a component or frame to have your agent create code components. The skill directs agents to carefully review your component, its structure, its variants, and properties, and to create a code component that closely matches what you have in Figma. This is great for creating a shared language between Figma and code.

The skill will also link your component to Figma using Figma Code connect (you can also use the `figma-code-connect` skill to set up code connect for all components).

#### Existing component libraries
If you already have existing coded components (or if you prefer not to build from Figma), you can also point UX agents to those components. Use the `add-components` skill to identify the existing components and have UX agent incorporate them into the validation workflow.

### UX Patterns
While Design Systems can be built directly into your codebase, UX Patterns are more difficult to quantify. UX Agent tries to build in UX Patterns through skills/context files, plus a structured pattern ruleset.

UX patterns cannot be 100% deterministically enforced, but agents can use them to inform choices when building out features as well as to run audits of existing experiences. 


> [!note]
> UX pattern features are currently a work-in-progress. I am experimenting with converting patterns into a structured framework that can then be used by agents in a consistent way.


# How it works

## Installed folder structure

| Folder         | Purpose                                                                                                                        |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| .uxagent/      | Configuration, scripts, and core skills. This should require minimal editing.                                                  |
| ux/            | Structured guidelines for UX patterns and content. UX review skills. Mock-data and user profiles. Do not store real user data. |
| design-system/ | Design tokens, guidelines, and skills for governance of UI, styling, and brand.                                                |
References copies of installed files as well as core scripts are contained in the `node_modules` folder.

## All skills

| Skill                  | What it does                                                                                                                    |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `setup-uxagent`        | Guided configuration of UX agent to work with your codebase, environment, and editor. Can also analyze and repair installation. |
| `component-catalog`    | Turns on Storybook and Figma Code Connect, then fills in stories and mappings                                                   |
| `design-tokens`        | Regenerates design tokens from a Figma export and runs validation                                                               |
| `design-validator`     | Installs the reference design-system validator into Code/                                                                       |
| `design-system-export` | Exports the design system as packages for Lovable, Replit, Bolt, v0 and Figma Make                                              |
| `export-design-md`     | Generates and lints a portable Export/DESIGN.md                                                                                 |
| `token-usage-review`   | Reviews whether tokens are used for their intended purpose                                                                      |
| `example-skill`        | Template to copy when creating a new skill (only in Agents/skills/, no .claude or .cursor copy)                                 |
| `import`               | Import tokens, guidelines, and configuration from another UX agent project.                                                     |

### Workflow skills

| Skill              | What it does                                                               |
| ------------------ | -------------------------------------------------------------------------- |
| `editor-setup`     | Sets up syntax highlighting and lint underlines in your editor             |
| `ux-pr`            | UX Agent's PR template                                                     |
| `ux-review-branch` | Creates a special branch cloned from a target branch. Let's you create and |

## Scripts
### Feature scripts
The following are scripts for the deterministic functionality of the package. They can be used manually, but were based on a node + react/vue context.

Reference scripts are copied to `/.uxagent/` an can be overwritten there. 

| Script         | What it does                                                                                                                                                                                                                                                            |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Validator      | Analyzes the codebase to ensure adherence to design-system tokens and components. Disallows raw values and third party components.<br><br>- Leverages linting/Stylelint.<br>- Third party components can be allowlisted in config.<br>- Tracks deviations in a backlog. |
| Exporter       | Exports design tokens and design system guidelines to packages that are compatible with popular prototyping tools.<br><br>- Lovable<br>- Replit <br>- Bolt <br>- v0<br>- Figma Make<br>- DESIGN.md standard (AI Studio, Stitch, and others)<br>                         |
| Token-pipeline | Ingests design tokens and translates them to global style variables. Designed for json exports from Figma, however Figma is not strictly required.                                                                                                                      |

### Core scripts
The following scripts allow basic functionality and shouldn't need to be overwritten.

| Script             | npx command          | Skill                | What it does                                                                                                                                                                                      |
| ------------------ | -------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| install-upgrade.sh | `install`, `upgrade` | `install`, `upgrade` | Copies all folders and files into directory, and adds any necessary references, such as skill stubs. If existing installation exists, can diff and/or attempt to merge installed files (upgrade). |


# Configuration options

{{List/explain all configurations}}

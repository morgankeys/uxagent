# Starter: shadcn/ui

This design system started from uxagent's shadcn/ui starter: shadcn/ui with the neutral
theme in Light and Dark. Setup copied the starter once, when the project
was set up. Every file it wrote belongs to this project now, so change them as you like.
Later versions of the starter don't reach this project, and setup never applies a starter
again. `starter` in `.uxagent/config.json` records which starter it was, and from which
uxagent version.

## The components

<!-- if:components -->
The starter's components are React on Tailwind v4. In a prototype workspace, each React
prototype gets its own copy in `components/ui/` when `/uxagent-stack-setup` adds it. In
Production mode, setup copied them into the app.
<!-- else -->
The project was set up without the starter's component code. Each component is described in
`design-system/components/` instead, to build in any stack.
<!-- endif -->

## The Figma file

The starter comes with a Figma file that matches its tokens and components. Setup
downloaded it into `design-system/figma/` from uxagent's repository on GitHub, at the tag
of the uxagent version that set the project up, and checked it against the checksum in
the starter. If the download didn't work, setup printed the address to get it by hand.
Work in your own copy of it:

1. Drag `design-system/figma/shadcn UI - Code to Figma.fig` into Figma (or use **Import** on
   Figma's home screen). It opens as a new file in your drafts. Move it to a team project
   and publish it as a library if others will use it.
2. Give the new file's link to `/uxagent-setup`. It records it as `figma.library` in
   `.uxagent/config.json`.

Once the link is recorded you can delete the `.fig` from the project.

## The tokens

The starter's tokens are the `Theme` collection of the same Figma file, exported to
`design-system/tokens/Theme.zip`. Setup built the theme from them when it applied the
starter, with `npx uxagent design-tokens`. Once you work in your own copy of the file,
export its `Theme` collection again whenever it changes, replace `Theme.zip` with the
export, and run `npx uxagent design-tokens`.

## Rules for agents working in the Figma file

An agent learns most of the file by reading it through the Figma connection. These are
the parts it can't easily work out:

- Edit the `Theme` variables, never the hidden `Tailwind` ones. `Tailwind` mirrors
  Tailwind's defaults, and is never exported.
- `Theme` variables are namespaced: their code syntax is `var(--ds-…)`. Renaming
  the namespace with the `design-tokens` skill's `rename-namespace` command changes them
  all.
- The `figma-only/` group draws what Figma can't (Dark fills with alpha, ring colours).
  It is never exported. Change it only to match a `Theme` change.
<!-- if:components -->
- `npx uxagent design-tokens` turns the exported `Theme` variables into `theme.css`,
  with literal values (an alias to `Tailwind` becomes Tailwind's value), and maps the
  namespaced names to Tailwind's for its utilities.
<!-- else -->
- `npx uxagent design-tokens` turns the exported `Theme` variables into `tokens.css`,
  with literal values (an alias to `Tailwind` becomes Tailwind's value).
<!-- endif -->

## Credits

The starter is built from shadcn/ui and Tailwind CSS (MIT), Lucide icons (ISC, with some
icons from Feather under MIT), and the Geist and Geist Mono fonts (SIL Open Font
License 1.1). The Figma file's Cover says the same. Their copyright and licence notices
are in
[`starters/shadcn/LICENSES.md`](https://github.com/morgankeys/uxagent/blob/main/starters/shadcn/LICENSES.md)
in the uxagent repository. Keep them with this design system if you share it outside
your team.

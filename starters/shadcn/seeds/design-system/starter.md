# Starter: shadcn/ui

This design system started from uxagent's shadcn/ui starter: shadcn/ui on Tailwind v4,
with the neutral theme in Light and Dark. Setup copied the starter once, when the project
was set up. Every file it wrote belongs to this project now, so change them as you like.
Later versions of the starter don't reach this project, and setup never applies a starter
again. `starter` in `.uxagent/config.json` records which starter it was, and from which
uxagent version.

## The Figma file

The starter comes with a Figma file that matches its tokens and components. Work in your
own copy of it:

1. Drag `design-system/figma/shadcn UI - Code to Figma.fig` into Figma (or use **Import** on
   Figma's home screen). It opens as a new file in your drafts. Move it to a team project
   and publish it as a library if others will use it.
2. Give the new file's link to `/uxagent-setup`. It records it as `figma.library` in
   `.uxagent/config.json`.

Once the link is recorded you can delete the `.fig` from the project.

## Rules for agents working in the Figma file

An agent learns most of the file by reading it through the Figma connection. These are
the parts it can't easily work out:

- Edit the `Theme` variables, never the hidden `Tailwind` ones. `Tailwind` mirrors
  Tailwind's defaults, and is never exported.
- `Theme` variables are namespaced: their code syntax is `var(--shadcnui-…)`. Renaming
  the namespace with the `design-tokens` skill's `rename-namespace` command changes them
  all.
- The `figma-only/` group draws what Figma can't (Dark fills with alpha, ring colours).
  It is never exported. Change it only to match a `Theme` change.
- `npx uxagent design-tokens` turns the exported `Theme` variables into `theme.css`,
  which maps the namespaced names to the ones shadcn's components read.

## Credits

The starter is built from shadcn/ui and Tailwind CSS (MIT), Lucide icons (ISC, with some
icons from Feather under MIT), and the Geist and Geist Mono fonts (SIL Open Font
License 1.1). The Figma file's Cover says the same. Their copyright and licence notices
are in
[`starters/shadcn/LICENSES.md`](https://github.com/morgankeys/uxagent/blob/main/starters/shadcn/LICENSES.md)
in the uxagent repository. Keep them with this design system if you share it outside
your team.

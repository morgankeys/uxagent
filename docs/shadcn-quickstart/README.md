# shadcn quickstart Figma file

The Figma file [UX Agent - shadcn quickstart](https://www.figma.com/design/CyjGotTJ6Rzmqu2Xi2GxKg/UX-Agent---shadcn-quickstart)
(`CyjGotTJ6Rzmqu2Xi2GxKg`) is the Figma half of the shadcn starter: every shadcn/ui
component, built on variables that match shadcn's and Tailwind's CSS. It is built from
shadcn's own code only: the new-york-v4 registry, its `theme-neutral` theme, Tailwind
CSS 4.3.5 and lucide icons.

The file has 11 pages: `Cover`, `Foundations`, `Icons`, then eight group pages
(`Buttons & Actions`, `Forms`, `Menus and navigation`, `Overlays`, `Data display`,
`Feedback`, `Layout`, `Chat`). Each component is a Section named after it on its group
page; the list is in [`BUILD-BRIEF.md`](BUILD-BRIEF.md).

## How it fits uxagent

- **Opt-in, never a default.** A user who starts from scratch can ask setup for a design
  system and a Figma file. shadcn is one starter to choose from; nothing about it is
  baked into uxagent's defaults.
- **True to shadcn.** Every value comes from shadcn's code and the Tailwind theme it
  builds on. Nothing comes from Material Design or any other system.
- **The file ships with the starter.** The finished file is saved as a `.fig` (Figma's
  "Save local copy") and added to the package, so a user imports it into their own Figma
  organization and changes it there. The Figma tools can't write a `.fig`, so that is a
  manual step. A project works in its own copy: later changes to the template don't
  reach it.
- **Two tiers, as Tailwind expects.** The
  [Figma ↔ Tailwind theme sync plan](https://claude.ai/artifact/P4gDoEYSqWXoaMQGBNL1Y6)
  governs the variables. `Tailwind` mirrors Tailwind's defaults: it is validated, never
  exported. `Theme` is shadcn's semantic tier: it exports as `theme.css` (`:root`,
  `.dark`, `@theme inline`), and components bind it. Its code names are namespaced
  (`--shadcnui-color-primary`), and `theme.css` maps them onto the names shadcn and
  Tailwind read. Variables in the `figma-only/` group are never exported.

## In this folder

| File | What it is |
| --- | --- |
| [`token-contract.md`](token-contract.md) | Every variable, its tier, and the CSS it stands for. |
| [`build-log.md`](build-log.md) | The ids of every page, Section and component, and every value set by hand, with its reason. |
| [`BUILD-BRIEF.md`](BUILD-BRIEF.md) | How a component is built, and the Figma quirks found along the way. Read it before changing the file. |
| [`tools/`](tools/) | The helpers pasted into every Figma script, the Button build as the reference, and how to add a lucide icon. |

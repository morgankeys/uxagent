# Supplemental

The parts of the design system that Figma variables can't hold. The variables are in
[`../tokens/`](../tokens/), and styles that combine them (a type style, a shadow) are in
`../tokens/styles.json`. What goes here comes from production code, is maintained by hand,
or comes from anywhere else.

It can hold tokens (breakpoints, z-index scales, motion durations and easings), styles (a
CSS file with an animation, a mask, or a utility class), and assets.

A CSS file here is part of the design system, like the theme. The validator doesn't look
for deviations in it, and code may use the CSS variables it defines. The app's global
stylesheet has to import it.

For each file, say where it came from and how to refresh it, so the next person knows
whether it is copied or written here.

| File | What it is | From | How it's updated |
| --- | --- | --- | --- |
| [`shadcn.css`](shadcn.css) | The `shimmer` and `scroll-fade-*` classes that `Attachment` and `MessageScroller` use, and the variants and keyframes shadcn ships with them | shadcn/ui's `shadcn/tailwind.css` (MIT; see `../starter-licences.md`), copied when the starter was applied | By hand: it is this project's file now. Edit it, or copy a newer one from shadcn |

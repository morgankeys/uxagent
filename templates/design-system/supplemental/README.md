# Supplemental

Tokens, styles, and assets outside the main token export. That export usually comes from
Figma variables and lives in [`../tokens/`](../tokens/). What goes here may be
sourced from production code, maintained by hand, or come from anywhere else.

Examples: breakpoints, z-index scales, motion durations and easings, shadows defined only in
code, brand assets from a marketing repo. Styles that combine Figma variables (a type style's
size, weight, and line height) go in `../tokens/styles.json` instead.

Styles that don't come through from Figma, such as an animation or a mask, go here as a CSS file,
which the app's global stylesheet imports. They are part of the design system: the
validator doesn't look for deviations in them, and code may use the CSS variables they
define.

For each file, say where it came from and how to refresh it, either in the file's header or
in a list below, so the next person knows whether it is copied or authored here.

<!-- List supplemental sources here: file — origin — how it's updated. -->

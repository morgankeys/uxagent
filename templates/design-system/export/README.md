# Export

Generated hand-offs of the design system, for taking to other tools. Every export replaces
what is here, and each file says when it was exported. To change what an export says, edit
the sources (`design-system/`, and the content guideline in `ux/content/`) and export again.

Nothing here is a source, so git ignores everything in this folder except this file.

- `DESIGN.md`: a portable summary of the guidelines and tokens for other AI tools.
- `platforms/`: packages for Lovable, Replit, Bolt.new, v0, and Figma Make.

Both are written by `npx uxagent design-export`.

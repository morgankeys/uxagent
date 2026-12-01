# Code

The prototypes, one folder each. Every prototype is a small codebase of its own, built on
the design system in `design-system/` and the UX content in `ux/`.

- **Add a prototype:** ask your agent to run `/uxagent-stack-setup`, or run
  `npx uxagent stack-setup` from the workspace root.
- **Start one:** `npm --prefix Code/<name> run dev`, from the workspace root.
- **Throw one away:** `npx uxagent stack-setup --remove <name>`, from the workspace root.
  It asks before it deletes anything.

Nothing in this folder is a source of truth. Tokens, guidelines, users, and content live
outside it, so a prototype can be deleted and built again without losing them.

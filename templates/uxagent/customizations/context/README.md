# Learned context

Conventions people and agents have learned while working in this project, one topic per
file. This folder is the project's own, like everything in `.uxagent/customizations/`:
uxagent wrote this README once and never writes here again, so updating or resetting
uxagent leaves every note alone.

Put each note in the folder for its subject:

| Folder | What goes in it |
| --- | --- |
| `design-system/` | How this project uses its design system: token choices that are not obvious, component habits, styling quirks. |
| `ux/` | What has been learned about the users, flows, patterns, and content. |
| `codebase/` | How this codebase works: stack quirks, build and tooling gotchas, fixes that took time to find. |

Create a folder when its first note arrives. Name a file after its topic
(`codebase/dev-server-port.md`), keep it short, and say what to do.

Agents load a note when its topic comes up, not every time. Give each file a row in the
project's own part of `AGENTS.md` (outside the uxagent block), saying when to load it.

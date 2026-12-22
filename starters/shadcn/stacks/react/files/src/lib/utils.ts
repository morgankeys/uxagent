import { createCn } from "cn/config"

// The theme's own names that aren't Tailwind's defaults, so cn() knows what kind of class
// each one is. Without this it would read `ring-focus` as a ring colour and drop it next
// to `ring-ring/50`. Add a name here when the theme gains a size, radius, spacing, width
// or shadow that a component uses as a class. (Written by uxagent's shadcn starter.)
const theme = {
  "theme": {
    "text": ["calendar-label"],
    "radius": ["checkbox", "kbd"],
    "spacing": ["tabs-inset", "kbd-offset", "button-offset"],
    "shadow": ["sidebar-outline", "sidebar-outline-hover"]
  },
  "classGroups": {
    "ring-w": [{ "ring": ["focus"] }],
    "border-w": [{ "border": ["indicator"] }]
  }
}

export const cn = createCn({ extend: theme })

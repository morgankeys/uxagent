# scroll list item

- Page: Primitives (1:22). Component: `scroll list item` **20:1059** (standalone COMPONENT, 158×36).
- shadcn source: `scroll-area.tsx` + scroll-area demo: `<ScrollArea className="h-72 w-48 rounded-md border"><div className="p-4"><h4 className="mb-4 text-sm leading-none font-medium">Tags</h4>{tags.map(tag => <><div className="text-sm">{tag}</div><Separator className="my-2" /></>)}`. ScrollBar: `w-2.5 p-px`, thumb `rounded-full bg-border`.
- Component properties: none (no TEXT property).
- No variables. Text raw style, fill slate/900 style; line slate/200 style.

## Anatomy

```
COMPONENT 20:1059  V, hug, gap 0
├ FRAME "content" 19:1025  V, fill × hug, pad 8/0/8/0, gap 10
│ └ TEXT 19:1022 "v1.2.0-beta.50"  Inter Regular 14/20 (no style), slate/900, fill width
└ LINE "Line 7" 20:1057  158, stroke slate/200 1 CENTER
```

## Raw values → tokens

Full list: `scroll-list-item.bindings.json` (7 entries).

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 19:1025 | padding T/B | 8 | Spacing/spacing/2 (Separator my-2) | high |
| 19:1025 | gap | 10 | LEAVE (single child) | low |
| 19:1022 | text style | raw Regular 14/20 | Typography/text style ui/text-sm | high |
| 19:1022 | fill | slate/900 style | Theme/base/foreground | high |
| 20:1057 | stroke | slate/200 style | Theme/border/border | high |
| 20:1057 | stroke weight | 1 | LEAVE | high |

## Divergences from shadcn

1. In shadcn the separator sits between items with my-2 on both sides; Figma puts 8 above and below the text and the line after it, so the first item has 8px top space and spacing between texts is 16 + 1: same visual rhythm, fine.
2. Separator is a LINE, not an instance of a separator component (1px frame filled border/border).
3. No TEXT property for the tag.
4. The ScrollArea itself (rounded-md border container, p-4, heading ui/label, scrollbar thumb bg-border rounded-full w-2.5) is not part of this component; check the Components page.

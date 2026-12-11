# Textarea showcase (Components page)

- Showcase frame Text Area **13:1513** (title "Textarea") has no component of its own: its
  example is `textarea` INSTANCE **13:1582** → `textarea` set 8:268, variant
  **type=default, state=Default** 8:266 (Primitives), props label=true, helper text=true.
  No overrides. 530×126.
- The set is specified in `textarea.md` / `textarea.bindings.json`. Bindings here:
  `showcase-textarea.bindings.json` (one LEAVE entry).

## shadcn source (`textarea.tsx`)

`flex field-sizing-content min-h-16 w-full rounded-md border border-input bg-transparent
px-3 py-2 text-base md:text-sm shadow-xs`, `placeholder:text-muted-foreground`,
focus-visible `border-ring ring-[3px] ring-ring/50`, `aria-invalid:border-destructive
ring-destructive/20`, disabled 50%, `dark:bg-input/30`. Demos: plain, disabled, with label
(`grid w-full gap-3`), with text (muted `text-sm` helper), with button (`grid w-full gap-2`).

## Set 8:268 summary

Variants `type` (default, with button) × `state` (Default, disabled) = 8:266, 25:1091,
8:267, 25:1098; BOOLEAN props `label` (8:4) and `helper text` (8:7). Each: Frame 3 (gap 8) →
**Group 2 (GROUP)** holding label (`small` #000), textarea FRAME (530×80, pad 8/12, radius 6,
fill #fff, stroke slate/300 inside; placeholder `subtle` slate/400) and helper (`subtle`
slate/500) positioned absolutely (y 0 / 20 / 106). "with button" adds a full-width
button (1:72, label override `body-medium`). Disabled variants set component opacity 0.5.

## Divergences (for the shown variant)

- Field 80 high (min-h-16 = 64), white fill (transparent), no shadow-xs.
- Label, field and helper are inside a GROUP (absolute), so the label/helper toggles don't
  reflow: rebuild as vertical auto layout gap-3 (spacing/3).
- No focus / aria-invalid states; disabled dims the label too (shadcn dims the field; the
  label dims only via peer-disabled).
- Frame name "Text Area" vs component and docs "Textarea".

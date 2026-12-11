# Aspect Ratio showcase

Showcase frame: `Aspect Ratio` 13:1611 (header: showcase-frame.md). The frame has no
component of its own. Example: RECTANGLE `photo-1576075796033-848c2a5f3696 1` **13:1631**,
690×388 (16:9: 690 / 388 = 1.778), IMAGE fill (scale mode FILL), radius 6, sizing FIXED.
Bindings: `showcase-aspect-ratio.bindings.json`.

## Anatomy

```
Aspect Ratio  FRAME 13:1611 (showcase pattern)
├─ Frame 8 (header)
└─ photo-1576075796033-848c2a5f3696 1  RECTANGLE 13:1631  690×388, IMAGE fill, radius 6
```

No instances; nothing from the Primitives page.

## Raw values

| Node | Prop | Current | Token | Conf. |
| --- | --- | --- | --- | --- |
| 13:1631 | fill | IMAGE | LEAVE | high |
| 13:1631 | radius | 6 | Radius/radius-lg | medium |
| 13:1631 | size | 690×388 | LEAVE | high |

## Divergences vs shadcn `aspect-ratio.tsx` (new-york-v4)

- `AspectRatio` is an unstyled Radix root (`data-slot="aspect-ratio"`), so there is no
  component to build. The v4 demo is `AspectRatio ratio={16/9} className="rounded-lg
  bg-muted"` around an `Image` with `h-full w-full rounded-lg object-cover
  dark:brightness-[0.2] dark:grayscale`.
- Radius 6 vs `rounded-lg` (10). No `bg-muted` placeholder behind the image (shows while
  loading); optional: a frame with fill muted/muted, radius-lg, clip, holding the image.
- Figma cannot lock an aspect ratio in auto layout except via "constrain proportions";
  the rectangle is fixed size. Fine for a showcase. Optionally make it a tiny
  `aspect ratio` component (frame 16:9, constrain proportions, image fill) so the ratio
  survives resizing.
- Layer name is the Unsplash file name; rename to `image`.

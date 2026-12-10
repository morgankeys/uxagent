# Audit brief (shared by every audit agent)

Figma file key: GeggzmrjuzaRR0IiOGPp7g. Figma session id: 764e4a11-0b8a-4511-be9d-495ca98e21ed
(pass as sessionId on every Figma tool call). READ-ONLY: never mutate the file.

Before any `use_figma` call, load the `figma:figma-use` skill (Skill tool) and pass
skillNames "figma-use". Use `use_figma` read-only scripts, `get_metadata`, and
`get_screenshot` (maxDimension 1024–2048) to inspect. Page context resets each call: switch
with `await figma.setCurrentPageAsync(await figma.getNodeByIdAsync(PAGE_ID))` once per call.
Keep each return under ~40 KB; read one component at a time if needed. Wrap
`variantGroupProperties`/`componentPropertyDefinitions` in try/catch (some sets have errors).
`findAllWithCriteria` doesn't exist on TEXT nodes: guard with `'findAllWithCriteria' in n`.

Pages: Cover 2:287, Components 4:6598, Typography 0:1, Colors 21:1150, Primitives 1:22,
Icons 4:463.

Token contract (the names to map to): docs/shadcn-figma-template/token-contract.md.
Paint style ids → names: use `figma.getLocalPaintStylesAsync()`; text styles:
`getLocalTextStylesAsync()`; effect styles: `getLocalEffectStylesAsync()`.

shadcn source to compare against (new-york-v4, current): 
/tmp/claude-0/s/054085448712/scratchpad/shadcn/src/<name>.tsx (e.g. button.tsx, input.tsx,
dropdown-menu.tsx). Read the Tailwind classes: they say the exact size, padding, radius,
colour token, shadow, and text size of each part, and the cva variants/sizes.
Tailwind: p-2=8px, h-9=36px, gap-1.5=6px, text-sm=14/20, rounded-md=8px (shadcn radius
scale: sm 6, md 8, lg 10, xl 14), shadow-xs/sm/md/lg.

## What to produce, for EVERY component assigned

Be exhaustive; do not gloss. Walk the full node tree of every variant, not a sample.

1. A markdown spec at docs/shadcn-figma-template/audit/<kebab-name>.md with:
   - Node ids: component set / component id, page, every variant (name + id).
   - Variant properties and values; component properties (TEXT/BOOLEAN/INSTANCE_SWAP) with
     defaults; nested instances (which main component they use, by name + id).
   - Anatomy: an indented tree of layers per distinct variant (name, type, layout mode,
     sizing, padding, gap, radius, size), deduplicated across variants where identical.
   - A raw-value table: every fill, stroke (+weight), corner radius, padding, gap,
     width/height that matters, text style (or raw font settings if no style), effect —
     with node id(s), current value (hex / style name / number), whether it's already bound
     to a style or variable, and the TOKEN it should bind to per the contract (role-based,
     using the shadcn source to decide e.g. secondary vs accent vs muted). Mark confidence
     (high/medium/low) and explain low ones.
   - Divergence vs shadcn source: missing variants, sizes, states (hover, focus-visible
     ring, disabled 50% opacity, aria-invalid), wrong sizes/paddings/radii, slate vs
     neutral, naming issues/typos, broken variant sets, detached or hard-coded instances,
     hidden junk layers.
2. A machine-readable binding map at docs/shadcn-figma-template/audit/<kebab-name>.bindings.json:
   `[{ "nodeId": "1:23", "name": "label", "prop": "fill"|"stroke"|"cornerRadius"|
   "topLeftRadius"…|"paddingLeft"|"paddingRight"|"paddingTop"|"paddingBottom"|"itemSpacing"|
   "width"|"height"|"strokeWeight"|"textStyle"|"effectStyle"|"opacity", "index": 0,
   "current": "#0f172a", "token": "Theme/primary/primary" | "Spacing/spacing/2" |
   "Radius/radius-md" | "Typography/text style ui/text-sm-medium" | "Effect shadow/xs" |
   "LEAVE", "confidence": "high", "note": "" }]`.
   Cover every main-component node (inside COMPONENT / COMPONENT_SET), and every INSTANCE
   override that sets a raw value different from its main. Use "LEAVE" for values that
   should stay raw (icon vector geometry, 1px stroke weights, #9747ff set outlines, image
   fills) with a note. Only include padding/gap/size entries that map to the spacing scale
   or are real component metrics (skip 0).
3. Finish with a SHORT reply (under 300 words): files written, counts (nodes, raw values,
   mapped by confidence), and the top divergences. Do not paste the specs into the reply.

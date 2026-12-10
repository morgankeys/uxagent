# Icons page (4:463)

The page holds **877 icons**, every one a top-level **COMPONENT** (no component sets, no
frames or sections around them), named `icon/<lucide-name>` in kebab case
(`icon/chevron-down` 4:4969, `icon/check` 4:4966, `icon/chevron-up` 4:4974,
`icon/chevron-right` 4:4973, `icon/mail` 4:5354 …), no descriptions. The set is **Lucide**
(what shadcn's `lucide-react` uses), but an old release (~2022–early 2023): names such as
`alert-circle`, `check-circle-2`, `edit-2`, `sort-asc`, `function-square`, `twitter` were
renamed or removed in later Lucide versions (now `circle-alert`, `circle-check`, `pencil`,
`arrow-up-narrow-wide`, `square-function` …), and current Lucide has well over 1,500 icons, so
icons used by v4 shadcn blocks (e.g. `circle-check`, `panel-left`, `ellipsis`, `loader-circle`)
are missing or misnamed. Every component is 24×24 on Lucide's grid and contains only VECTOR
layers (3,249 in total), each with a **raw black #000000 stroke, weight 2**, no style and no
variable, while every icon component frame has a **white #ffffff fill** (so icons are not
transparent on coloured backgrounds). Components resize instances to 16 (`size-4`) or 12
(`size-3`), which scales the stroke to 1.33 / 1, matching lucide's non-absolute stroke. To
make them token-driven, remove the frame fill and bind every vector stroke at the main to
`Theme/base/foreground` (lucide strokes are `currentColor`), keeping weight 2 raw; contexts
then override per use (muted-foreground for menu/select chevrons, primary-foreground in
buttons, accent-foreground on hover). Instances in this audit already override strokes with
slate paint styles (select chevron slate/400, menu icons slate/700), which will need
rebinding. Consider refreshing the set to the current Lucide release (and shadcn's icon
names) before the template ships. Bindings: `icons.bindings.json` (representative entries; the
rule applies to all 877 components).

# Adding a lucide icon

Icons live on the `Icons` page, in the auto-layout frame `Icons`, as components named
`icon/<lucide name>`. To add one, take its SVG from the `lucide-static` npm package
(`icons/<name>.svg`) and repeat what the first import did:

1. `figma.createNodeFromSvg(svg)` with `stroke="black"`.
2. Move its children into a new 24×24 component named `icon/<name>`, with no fill.
3. Flatten the children into one vector named `Vector`, with SCALE constraints.
4. `comp.rescale(16/24)`, so the default is shadcn's `size-4`.
5. Bind the vector's stroke to Theme `color/foreground`, and clear its fills.
6. Append it to the `Icons` frame, and set the description to the lucide-react name.

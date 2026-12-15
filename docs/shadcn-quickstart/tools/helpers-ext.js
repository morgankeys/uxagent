// ---- group 1 extras ----
const WT = { normal: 'Regular', medium: 'Medium', semibold: 'SemiBold' };
// textV: text with the Theme font/size/weight/line-height variables bound one by one, for text no style covers.
// Bind Theme's text/*, line-height/*, font-weight/* (they alias Tailwind's); the Tailwind ones are hidden alias targets.
// lh: undefined = bound line-height/<size>; a number = Tailwind leading multiplier (raw %); 'none' = 100%. tracking: raw % (tracking-tight = -2.5); Figma binds letterSpacing in px only, so there is no tracking variable.
const textV = async (str, o = {}) => {
  const { size = 'sm', weight = 'normal', lh, tracking, color = 'foreground', opacity, col, mono } = o;
  const font = { family: mono ? 'Geist Mono' : 'Geist', style: WT[weight] };
  await figma.loadFontAsync(font);
  const t = figma.createText(); t.fontName = font; t.characters = str;
  t.setBoundVariable('fontFamily', VAR(mono ? 'font/mono' : 'font/sans', 'Theme'));
  t.setBoundVariable('fontSize', VAR('text/' + size, 'Theme'));
  t.setBoundVariable('fontWeight', VAR('font-weight/' + weight, 'Theme'));
  if (lh === undefined) t.setBoundVariable('lineHeight', VAR('line-height/' + size, 'Theme'));
  else t.lineHeight = { unit: 'PERCENT', value: (lh === 'none' ? 1 : lh) * 100 };
  if (tracking) t.letterSpacing = { unit: 'PERCENT', value: tracking };
  fill(t, color, opacity, col); t.name = str.length > 24 ? 'Text' : str; return t;
};
// A bare component with auto-layout, hugging both axes, no fill.
const comp = (name, dir = 'HORIZONTAL') => { const k = figma.createComponent(); k.name = name; k.layoutMode = dir; k.primaryAxisSizingMode = 'AUTO'; k.counterAxisSizingMode = 'AUTO'; k.fills = []; return k; };
// Fixed width (FIXED counter axis for VERTICAL, primary for HORIZONTAL); w is px.
const fixW = (k, w) => { if (k.layoutMode === 'VERTICAL') k.counterAxisSizingMode = 'FIXED'; else k.primaryAxisSizingMode = 'FIXED'; k.resize(w, k.height); return k; };
// A one-text component: TEXT property 'text'. width: fixed width with the text filling and wrapping; omit to hug.
const textComp = async (name, str, mk, width) => {
  const k = comp(name, 'VERTICAL'); const t = await mk(str); k.appendChild(t); t.name = 'text';
  if (width) { fixW(k, width); t.layoutSizingHorizontal = 'FILL'; t.textAutoResize = 'HEIGHT'; }
  const p = k.addComponentProperty('text', 'TEXT', str); t.componentPropertyReferences = { characters: p };
  return k;
};
const propKey = (owner, name) => Object.keys(owner.componentPropertyDefinitions).find(k => k.split('#')[0] === name);
const setP = (inst, props) => { const main = inst.mainComponent; const owner = main.parent && main.parent.type === 'COMPONENT_SET' ? main.parent : main; const o = {}; for (const [k, v] of Object.entries(props)) { const key = owner.componentPropertyDefinitions[k] && owner.componentPropertyDefinitions[k].type === 'VARIANT' ? k : propKey(owner, k); if (!key) throw new Error('No prop ' + k + ' on ' + owner.name); o[key] = v; } inst.setProperties(o); return inst; };
const variant = (set, props) => { const want = Object.entries(props).map(([k, v]) => k + '=' + v); const k = set.children.find(ch => want.every(w => ch.name.split(', ').includes(w))); if (!k) throw new Error('No variant ' + want.join(',') + ' in ' + set.name); return k; };
const asSet = (comps, name, page, width = 800) => { const s = figma.combineAsVariants(comps, page); s.name = name; s.layoutMode = 'HORIZONTAL'; s.layoutWrap = 'WRAP'; s.itemSpacing = 16; s.counterAxisSpacing = 16; s.paddingTop = s.paddingBottom = s.paddingLeft = s.paddingRight = 32; s.primaryAxisSizingMode = 'FIXED'; s.counterAxisSizingMode = 'AUTO'; s.resize(width, s.height); s.counterAxisAlignItems = 'CENTER'; return s; };
// Stack a top-level node under everything else on the page, 80px gap, at x=0.
const place = (node, page) => { const others = page.children.filter(n => n !== node && n.name !== 'Examples (Dark)'); node.x = 0; node.y = others.reduce((m, n) => Math.max(m, n.y + n.height), 0) + (others.length ? 80 : 0); return node; };
const slotOf = (n, name = 'children') => n.findAllWithCriteria({ types: ['SLOT'] }).find(s => s.name === name);
const clearSlot = s => { for (const ch of [...s.children]) ch.remove(); return s; };
// Examples + Examples (Dark) frames, below the components.
const examples = (page, nodes, o = {}) => {
  const { dir = 'VERTICAL', g = 6, align = 'CENTER' } = o;
  for (const n of page.children.filter(n => n.name === 'Examples' || n.name === 'Examples (Dark)')) n.remove();
  const ex = figma.createAutoLayout(dir, { name: 'Examples' }); fill(ex, 'background'); pad(ex, 10); gap(ex, g); ex.counterAxisAlignItems = align;
  page.appendChild(ex); for (const n of nodes) ex.appendChild(n);
  place(ex, page);
  const dk = ex.clone(); dk.name = 'Examples (Dark)'; DARK(dk); dk.x = ex.x + ex.width + 80; dk.y = ex.y;
  return [ex, dk];
};
// ---- end extras ----
// ---- group 2 extras ----
// Added in Group 2 (form controls). Paste after the group 1 extras.
// A `children` slot on a COMPONENT (createSlot does not exist on frames). Both axes hug, no gap,
// no fill: a new slot defaults to a fixed 100px size and a white fill, so set both.
const mkSlot = (k, dir = 'HORIZONTAL') => { const s = k.createSlot(); s.name = 'children'; s.layoutMode = dir; s.primaryAxisSizingMode = 'AUTO'; s.counterAxisSizingMode = 'AUTO'; s.itemSpacing = 0; s.fills = []; return s; };
// A raw corner radius on all four corners (unbinds radius/*), e.g. rounded-[4px].
const rawR = (n, r) => { for (const k of ['topLeftRadius','topRightRadius','bottomLeftRadius','bottomRightRadius']) { n.setBoundVariable(k, null); n[k] = r; } return n; };
// A focus/invalid ring. A DROP_SHADOW spread only renders when the node has a fill and clips
// content, so a node without a fill gets `background` at 2% (0.01 is silently stored as 1).
const ring = async (n, kind = 'focus') => { await n.setEffectStyleIdAsync(ES('ring/' + kind).id); n.clipsContent = true; if (!n.fills.length) n.fills = [paint('background', 0.02)]; return n; };
const addFill = (parent, n) => { parent.appendChild(n); n.layoutSizingHorizontal = 'FILL'; return n; };
const nested = (inst, name) => inst.findOne(n => n.type === 'INSTANCE' && n.name === name);
const zeroR = (n, key) => { n.setBoundVariable(key, null); n[key] = 0; };
// Joined items (ButtonGroup, ToggleGroup spacing=0): square the inner corners and drop the
// doubled inner border, like `[&>*:not(:first-child)]:rounded-l-none border-l-0`.
const join = (nodes, dir = 'HORIZONTAL') => nodes.forEach((n, i) => { const H = dir === 'HORIZONTAL';
  if (i > 0) { for (const k of H ? ['topLeftRadius','bottomLeftRadius'] : ['topLeftRadius','topRightRadius']) if (k in n) zeroR(n, k); if (n.strokes && n.strokes.length) { if (H) n.strokeLeftWeight = 0; else n.strokeTopWeight = 0; } }
  if (i < nodes.length - 1) for (const k of H ? ['topRightRadius','bottomRightRadius'] : ['bottomLeftRadius','bottomRightRadius']) if (k in n) zeroR(n, k); });
// ---- end group 2 extras ----
// ---- group 3 extras ----
// Group 3 (menus). Paste after the group 2 extras.
// A translucent colour that survives instances (bg-accent/50, bg-destructive/10, bg-black/50): a
// rectangle behind the content, absolute, stretched, with a full-opacity variable fill and a layer
// opacity. Call it after the node's content is in, so it takes the node's size. For Tailwind colours
// (bg-black/50) make the rectangle by hand with c('black','Tailwind').
const tint = (n, color, op, r) => { const x = figma.createRectangle(); x.name = `bg (${color}/${Math.round(op * 100)})`; fill(x, color); x.opacity = op; n.insertChild(0, x); x.layoutPositioning = 'ABSOLUTE'; x.x = 0; x.y = 0; x.resize(n.width, n.height); x.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' }; if (r) radius(x, r); return x; };
// Recolour every icon Vector under a node (after an INSTANCE_SWAP, which drops the colour).
const recolor = (n, color, col) => { for (const v of n.findAll(x => x.type === 'VECTOR' && x.name === 'Vector')) v.strokes = [paint(color, 1, col)]; return n; };
// Nested instances of a component, or of any variant of a set.
const findInst = (n, main) => n.findOne(x => x.type === 'INSTANCE' && (x.mainComponent.id === main.id || (x.mainComponent.parent && x.mainComponent.parent.id === main.id)));
const findAllInst = (n, main) => n.findAll(x => x.type === 'INSTANCE' && (x.mainComponent.id === main.id || (x.mainComponent.parent && x.mainComponent.parent.id === main.id)));
// An absolutely positioned child of an auto-layout parent (Radix ItemIndicator `absolute left-2`).
const absAt = (parent, n, x, y, cons) => { parent.appendChild(n); n.layoutPositioning = 'ABSOLUTE'; n.x = x; n.y = y; if (cons) n.constraints = cons; return n; };
// A layer of the component itself, not one inside a nested instance (a Shortcut's `text`, say).
const own = (k, name) => k.findOne(x => { if (x.name !== name) return false; for (let p = x.parent; p && p !== k; p = p.parent) if (p.type === 'INSTANCE') return false; return true; });
// Add set/component properties and point the named layers of every variant at them.
// defs: [[prop, 'TEXT'|'BOOLEAN'|'INSTANCE_SWAP', default, layer, 'characters'|'visible'|'mainComponent'], ...]
// One layer can take several (an icon's `visible` and `mainComponent`).
const wire = (owner, defs) => { const vs = owner.type === 'COMPONENT_SET' ? owner.children : [owner]; for (const [prop, type, def, layer, field] of defs) { const key = owner.addComponentProperty(prop, type, def); for (const v of vs) { const n = own(v, layer); if (n) n.componentPropertyReferences = { ...(n.componentPropertyReferences || {}), [field]: key }; } } };
// A free-placed composition (a trigger with its popup placed by x/y, as Radix does), then fit it.
const stage = name => { const f = figma.createFrame(); f.name = name; f.fills = []; f.clipsContent = false; return f; };
const fitStage = f => { let w = 0, h = 0; for (const ch of f.children) { w = Math.max(w, ch.x + ch.width); h = Math.max(h, ch.y + ch.height); } f.resize(Math.ceil(w), Math.ceil(h)); return f; };
// Position of a nested node relative to an ancestor (place a sub menu at its sub trigger:
// x = p.x + p.w, y = p.y - 5).
const relPos = (anc, n) => { const a = anc.absoluteBoundingBox, b = n.absoluteBoundingBox; return { x: b.x - a.x, y: b.y - a.y, w: b.width, h: b.height }; };
// Replace an instance's `children` slot content, each child Fill width where it can be.
const fillSlot = (inst, nodes, name = 'children') => { const s = clearSlot(slotOf(inst, name)); for (const n of nodes) { s.appendChild(n); try { n.layoutSizingHorizontal = 'FILL'; } catch (e) {} } return inst; };
// Fixed width on a VERTICAL auto-layout frame. size(k, w, null) binds the width but leaves the
// counter axis hugging, so the frame shrinks to its content (or minWidth); set FIXED first.
const lockW = (k, w) => { k.counterAxisSizingMode = 'FIXED'; k.resize(w, k.height); return k; };
// ---- end group 3 extras ----
// ---- group 4 extras ----
// Group 4 (overlays). Paste after the group 3 extras.
// A page stand-in for overlays: a clipped frame with a `background` fill and a `border` edge (no auto layout).
const viewport = (name, w = 800, h = 600) => { const f = figma.createFrame(); f.name = name; f.resize(w, h); fill(f, 'background'); stroke(f, 'border'); f.clipsContent = true; return f; };
// Centre a child in a free-placed frame (dialogs: fixed top-[50%] left-[50%] translate -50%).
const centerIn = (f, n, dy = 0) => { n.x = Math.round((f.width - n.width) / 2); n.y = Math.round((f.height - n.height) / 2) + dy; return n; };
// A DialogOverlay instance (`fixed inset-0`) stretched over a viewport. Pass the DialogOverlay component.
const overlayIn = (f, ovMain) => { const o = ovMain.createInstance(); f.appendChild(o); o.resize(f.width, f.height); o.x = 0; o.y = 0; return o; };
// A single-side CSS border (border-l, border-t, ...): s = 't' | 'r' | 'b' | 'l'. Stroke the node first.
const sides = (n, s) => { n.strokeTopWeight = s === 't' ? 1 : 0; n.strokeRightWeight = s === 'r' ? 1 : 0; n.strokeBottomWeight = s === 'b' ? 1 : 0; n.strokeLeftWeight = s === 'l' ? 1 : 0; return n; };
// `mt-auto` on a footer in a fixed-height column: put this before the footer and set layoutGrow = 1 after appending.
const spacer = () => { const s = figma.createFrame(); s.name = 'mt-auto (spacer)'; s.fills = []; s.resize(1, 1); return s; };
// A popup under its trigger in a stage (Radix side=bottom, align=center, sideOffset px).
const popBelow = (st, trig, pop, off = 4) => { st.appendChild(trig); st.appendChild(pop); const w = Math.max(trig.width, pop.width); trig.x = Math.round((w - trig.width) / 2); trig.y = 0; pop.x = Math.round((w - pop.width) / 2); pop.y = trig.height + off; return fitStage(st); };
// A popup on any side of a trigger that is already placed in a stage (align=center).
const placeSide = (trig, pop, side, off) => { if (side === 'top') { pop.x = trig.x + (trig.width - pop.width) / 2; pop.y = trig.y - off - pop.height; } if (side === 'bottom') { pop.x = trig.x + (trig.width - pop.width) / 2; pop.y = trig.y + trig.height + off; } if (side === 'left') { pop.x = trig.x - off - pop.width; pop.y = trig.y + (trig.height - pop.height) / 2; } if (side === 'right') { pop.x = trig.x + trig.width + off; pop.y = trig.y + (trig.height - pop.height) / 2; } pop.x = Math.round(pop.x); pop.y = Math.round(pop.y); return pop; };
// A square of side s rotated 45° and centred on (cx, cy), absolute in an auto-layout parent (Radix arrow:
// size-2.5 rotate-45 rounded-[2px]). r is a raw corner radius; cons keeps it on an edge when the parent resizes.
const diamond = (parent, cx, cy, s, r, color, cons) => { const d = figma.createRectangle(); d.name = 'arrow'; d.resize(s, s); d.cornerRadius = r; fill(d, color); parent.appendChild(d); d.layoutPositioning = 'ABSOLUTE'; const k = Math.SQRT1_2, h = s / 2; d.relativeTransform = [[k, k, cx - h * k - h * k], [-k, k, cy + h * k - h * k]]; if (cons) d.constraints = cons; return d; };
// ---- end group 4 extras ----
// ---- group 5 extras ----
// Group 5 (layout and data). Paste after the group 4 extras.
// A transparent border (`border border-transparent`): a stroke with visible:false. It takes no layout space.
const hideStroke = (n, weight = 1) => { stroke(n, 'border', weight); n.strokes = [{ ...n.strokes[0], visible: false }]; return n; };
// A translucent bound paint (`border-border/50`). paint(name, op) loses the opacity, so set it after binding.
// key = 'fills' or 'strokes'. Stroke or fill the node first.
const paintOp = (n, key, op) => { n[key] = [{ ...n[key][0], opacity: op }]; return n; };
// fillSlot(), then Hug instead of Fill (lists that should hug their content).
const hugSlot = (inst, nodes, name = 'children') => { fillSlot(inst, nodes, name); for (const n of nodes) try { n.layoutSizingHorizontal = 'HUG'; } catch (e) {} return inst; };
// Recharts `type="natural"` (d3 curveNatural): cubic segments through points X[i], Y[i].
const naturalCtrl = x => { const n = x.length - 1, a = [], b = [], r = []; a[0] = 0; b[0] = 2; r[0] = x[0] + 2 * x[1]; for (let i = 1; i < n - 1; ++i) { a[i] = 1; b[i] = 4; r[i] = 4 * x[i] + 2 * x[i + 1]; } a[n - 1] = 2; b[n - 1] = 7; r[n - 1] = 8 * x[n - 1] + x[n]; for (let i = 1; i < n; ++i) { const m = a[i] / b[i - 1]; b[i] -= m; r[i] -= m * r[i - 1]; } a[n - 1] = r[n - 1] / b[n - 1]; for (let i = n - 2; i >= 0; --i) a[i] = (r[i] - a[i + 1]) / b[i]; b[n - 1] = (x[n] + a[n - 1]) / 2; for (let i = 0; i < n - 1; ++i) b[i] = 2 * x[i + 1] - a[i + 1]; return [a, b]; };
const naturalSegs = (X, Y) => { const [ax, bx] = naturalCtrl(X), [ay, by] = naturalCtrl(Y); return X.slice(0, -1).map((_, i) => ({ c1: [ax[i], ay[i]], c2: [bx[i], by[i]], p0: [X[i], Y[i]], p1: [X[i + 1], Y[i + 1]] })); };
// Path text for segments, forwards or backwards (to close a stacked area along the series below).
const segPath = (s, back) => (back ? [...s].reverse() : s).map(g => back ? `C ${g.c2[0]} ${g.c2[1]} ${g.c1[0]} ${g.c1[1]} ${g.p0[0]} ${g.p0[1]}` : `C ${g.c1[0]} ${g.c1[1]} ${g.c2[0]} ${g.c2[1]} ${g.p1[0]} ${g.p1[1]}`).join(' ');
// A vector whose path starts with `M x y` in parent coordinates. Figma normalises the path to its bounds,
// so the node is moved back by the offset of the first point. Do this before the frame goes into a slot.
const vecAt = (parent, name, d) => { const v = figma.createVector(); v.name = name; parent.appendChild(v); v.vectorPaths = [{ windingRule: 'NONZERO', data: d }]; const [, x0, y0] = d.match(/^M\s*([-\d.e]+)[\s,]+([-\d.e]+)/).map(Number); const [, x1, y1] = v.vectorPaths[0].data.match(/^M\s*([-\d.e]+)[\s,]+([-\d.e]+)/).map(Number); v.x = x0 - x1; v.y = y0 - y1; return v; };
// ---- end group 5 extras ----
// ---- group 6 extras ----
// Group 6 (sidebar and chat). Paste after the group 5 extras.
// An outside stroke ring (ring-2 ring-sidebar-ring, ring-3 ring-card, shadow-[0_0_0_1px_...]): takes no layout space.
const outRing = (n, color, w = 2) => { n.strokes = [paint(color)]; n.strokeWeight = w; n.strokeAlign = 'OUTSIDE'; return n; };
// Single-line truncated text that fills its row (truncate). Append it first.
const trunc = t => { t.layoutSizingHorizontal = 'FILL'; t.textAutoResize = 'HEIGHT'; t.maxLines = 1; t.textTruncation = 'ENDING'; return t; };
// Append and set sizing in one step (w/h: 'FILL' | 'FIXED' | 'HUG').
const add = (parent, n, w = 'FILL', h) => { parent.appendChild(n); if (w) n.layoutSizingHorizontal = w; if (h) n.layoutSizingVertical = h; return n; };
// Restack page-level nodes from y = 0 with 80px gaps (asSet and combineAsVariants append before place() runs).
// Returns the y where the Examples frames go.
const stack = (page, nodes) => { let y = 0; for (const n of nodes) { n.x = 0; n.y = y; y += n.height + 80; } return y; };
// Make a hugging text instance (BubbleContent) wrap at a width: max-w-[80%] and similar. Works inside slots.
const wrapAt = (inst, w) => { inst.layoutSizingHorizontal = 'FIXED'; inst.resize(w, inst.height); for (const t of inst.findAll(n => n.type === 'TEXT')) { t.layoutSizingHorizontal = 'FILL'; t.textAutoResize = 'HEIGHT'; } inst.layoutSizingVertical = 'HUG'; return inst; };
// ---- end group 6 extras ----

// ---- QA extras ----
// QA pass. Paste after the group 6 extras. Found here: paint opacity on a variable-bound paint is
// dropped in every instance (fills and strokes read opacity 1 there), even when the main component
// shows it. Raw (unbound) paints keep their opacity. So translucent colours are layers with opacity.
// A ring's spread needs a visible fill and clipping. A raw white fill at 0.1% is enough, and stays
// invisible in instances and in Dark (opacity 0 renders no ring; a bound background turns opaque).
const ringFill = n => { n.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 }, opacity: 0.001 }]; return n; };
const ringOn = async (n, kind = 'focus') => { await n.setEffectStyleIdAsync(ES('ring/' + kind).id); n.clipsContent = true; if (!n.fills.filter(p => p.visible !== false).length) ringFill(n); return n; };
// `border-transparent` that keeps its 1px in the box: a raw stroke at opacity 0 (CSS `transparent`).
const clearStroke = n => { n.strokes = [{ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, opacity: 0 }]; return n; };
// A stretched, absolute rectangle at the back of an auto-layout node, with the node's corner radii (bound or raw).
const backRect = (n, name) => { const x = figma.createRectangle(); x.name = name; x.fills = []; n.insertChild(0, x); x.layoutPositioning = 'ABSOLUTE'; x.x = 0; x.y = 0; x.resize(n.width, n.height); x.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
  for (const k of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) { const b = n.boundVariables && n.boundVariables[k]; if (b) x.setBoundVariable(k, __vars.find(v => v.id === b.id)); else x[k] = n[k]; } return x; };
// Replace a node's own fill with a translucent layer (bg-primary/90, bg-accent/50) that survives instances.
const tintOf = (n, color, op) => { n.fills = []; const x = backRect(n, `bg (${color}/${Math.round(op * 100)})`); fill(x, color); x.opacity = op; return x; };
// Replace a node's stroke with a translucent one (border-destructive/30, border-border/50): a back
// rectangle with the full-opacity stroke and a layer opacity. The node keeps its stroke weight in the
// box as a transparent raw stroke.
const strokeTint = (n, color, op) => { const w = typeof n.strokeWeight === 'number' ? n.strokeWeight : 1, dash = n.dashPattern; const x = backRect(n, `border (${color}/${Math.round(op * 100)})`); stroke(x, color, w, 'INSIDE'); if (dash && dash.length) x.dashPattern = dash; x.opacity = op; clearStroke(n); return x; };
// ---- end QA extras ----

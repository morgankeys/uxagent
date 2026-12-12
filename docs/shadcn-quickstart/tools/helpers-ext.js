// ---- group 1 extras ----
const WT = { normal: 'Regular', medium: 'Medium', semibold: 'SemiBold' };
// textV: text with font/size/weight/line-height variables bound one by one, for text no style covers.
// lh: undefined = bound line-height/<size>; a number = Tailwind leading multiplier (raw %); 'none' = 100%. tracking: raw % (tracking-tight = -2.5).
const textV = async (str, o = {}) => {
  const { size = 'sm', weight = 'normal', lh, tracking, color = 'foreground', opacity, col, mono } = o;
  const font = { family: mono ? 'Geist Mono' : 'Geist', style: WT[weight] };
  await figma.loadFontAsync(font);
  const t = figma.createText(); t.fontName = font; t.characters = str;
  t.setBoundVariable('fontFamily', VAR(mono ? 'font/mono' : 'font/sans', 'Theme'));
  t.setBoundVariable('fontSize', VAR('text/' + size, 'Tailwind'));
  t.setBoundVariable('fontWeight', VAR('font-weight/' + weight, 'Tailwind'));
  if (lh === undefined) t.setBoundVariable('lineHeight', VAR('line-height/' + size, 'Tailwind'));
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

// ---- shadcn quickstart helpers (paste at the top of every use_figma script) ----
const __cols = await figma.variables.getLocalVariableCollectionsAsync();
const __colId = Object.fromEntries(__cols.map(c => [c.name, c.id]));
const __vars = await figma.variables.getLocalVariablesAsync();
const __vmap = {}; for (const v of __vars) __vmap[(v.variableCollectionId === __colId.Theme ? 'Theme:' : 'Tailwind:') + v.name] = v;
// VAR('color/primary') looks in Theme first, then Tailwind. VAR('spacing/4'), VAR('color/white','Tailwind').
const VAR = (name, col) => { const v = col ? __vmap[col + ':' + name] : (__vmap['Theme:' + name] || __vmap['Tailwind:' + name]); if (!v) throw new Error('No variable ' + name); return v; };
const __ts = await figma.getLocalTextStylesAsync(); const TS = n => { const s = __ts.find(x => x.name === n); if (!s) throw new Error('No text style ' + n); return s; };
const __es = await figma.getLocalEffectStylesAsync(); const ES = n => { const s = __es.find(x => x.name === n); if (!s) throw new Error('No effect style ' + n); return s; };
// Colour: c('primary') -> Theme color/primary. Use c('white','Tailwind') / c('black','Tailwind') only for shadcn's text-white / bg-black.
const c = (name, col) => VAR('color/' + name, col);
const paint = (name, opacity = 1, col) => figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 }, opacity }, 'color', c(name, col));
const fill = (n, name, opacity, col) => { n.fills = [paint(name, opacity, col)]; return n; };
const noFill = n => { n.fills = []; return n; };
const stroke = (n, name, weight = 1, align = 'INSIDE', opacity, col) => { n.strokes = [paint(name, opacity, col)]; n.strokeWeight = weight; n.strokeAlign = align; return n; };
const sp = s => VAR('spacing/' + String(s).replace('.', '_'), 'Tailwind');
// pad(node, x, y) / pad(node, {t,r,b,l}) with Tailwind spacing steps (e.g. 4 = 16px, 2.5 = 10px)
const pad = (n, x, y = x) => { const o = typeof x === 'object' ? x : { t: y, r: x, b: y, l: x }; for (const [k, p] of [['t', 'paddingTop'], ['r', 'paddingRight'], ['b', 'paddingBottom'], ['l', 'paddingLeft']]) if (o[k] !== undefined) n.setBoundVariable(p, sp(o[k])); return n; };
const gap = (n, s, counter) => { n.setBoundVariable('itemSpacing', sp(s)); if (counter !== undefined) n.setBoundVariable('counterAxisSpacing', sp(counter)); return n; };
// radius(node,'md') binds Theme radius/md (sm, md, lg, xl, 2xl..4xl, xs, full, base)
const radius = (n, r) => { for (const k of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) n.setBoundVariable(k, VAR('radius/' + r, 'Theme')); return n; };
// size(node, 9) -> 36px bound to spacing/9; size(node, w, h)
const size = (n, w, h = w) => { if (w !== null) { n.resize(sp(w).valuesByMode[Object.keys(sp(w).valuesByMode)[0]], n.height); n.setBoundVariable('width', sp(w)); } if (h !== null) { n.resize(n.width, sp(h).valuesByMode[Object.keys(sp(h).valuesByMode)[0]]); n.setBoundVariable('height', sp(h)); } return n; };
const shadow = (n, s) => n.setEffectStyleIdAsync(ES('shadow/' + s).id);
// text(str, 'text-sm/medium', 'foreground') -> TEXT node with the style and a bound fill
const text = async (str, style, color = 'foreground', opacity, col) => { const s = TS(style); await figma.loadFontAsync(s.fontName); const t = figma.createText(); await t.setTextStyleIdAsync(s.id); t.characters = str; fill(t, color, opacity, col); t.name = str.length > 24 ? 'Text' : str; return t; };
// icon('chevron-down','muted-foreground', 16) -> instance of icon/<name> with its stroke bound
const __iconPage = figma.root.children.find(p => p.name === 'Icons');
const __icons = {}; for (const n of __iconPage.children[0]?.children || []) if (n.type === 'COMPONENT') __icons[n.name.replace('icon/', '')] = n;
const ICON = name => { const i = __icons[name]; if (!i) throw new Error('No icon ' + name + '. Have: ' + Object.keys(__icons).join(',')); return i; };
const icon = (name, color = 'foreground', px = 16, col) => { const i = ICON(name).createInstance(); if (px !== 16) i.rescale(px / 16); const v = i.findOne(n => n.name === 'Vector'); if (v) v.strokes = [paint(color, 1, col)]; i.name = 'icon/' + name; return i; };
const row = (props = {}) => figma.createAutoLayout('HORIZONTAL', { counterAxisAlignItems: 'CENTER', fills: [], ...props });
const col = (props = {}) => figma.createAutoLayout('VERTICAL', { fills: [], ...props });
// Put a page's content to the right of what is there.
const nextX = page => page.children.reduce((m, n) => Math.max(m, n.x + n.width), 0) + (page.children.length ? 160 : 0);
const pageNamed = async name => { let p = figma.root.children.find(x => x.name === name); if (!p) { p = figma.createPage(); p.name = name; } await figma.setCurrentPageAsync(p); return p; };
// A component lives in a Section named after it, on its group page (see BUILD-BRIEF.md).
// Finds the group page (never creates one) and the Section, creating the Section below the last one.
const sectionNamed = async (group, name) => { const p = figma.root.children.find(x => x.name === group); if (!p) throw new Error('No page ' + group); await figma.setCurrentPageAsync(p); let s = p.children.find(n => n.type === 'SECTION' && n.name === name); if (!s) { s = figma.createSection(); s.name = name; s.x = 0; s.y = p.children.reduce((m, n) => Math.max(m, n.y + n.height), 0) + (p.children.length ? 200 : 0); s.resizeWithoutConstraints(1200, 800); p.appendChild(s); } return s; };
const DARK = node => node.setExplicitVariableModeForCollection(__cols.find(x => x.name === 'Theme'), __cols.find(x => x.name === 'Theme').modes.find(m => m.name === 'Dark').modeId);
// ---- end helpers ----

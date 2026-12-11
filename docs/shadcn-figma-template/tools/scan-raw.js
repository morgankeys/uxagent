// Lists raw (unbound) values on one page. Paste into a use_figma call after setting
// PAGE_ID and, optionally, ROOT_ID (scan one subtree) and LIMIT (rows returned).
// A value counts as bound when it uses a variable, or a text/effect style.
//
// const PAGE_ID = '1:22'; const ROOT_ID = null; const LIMIT = 150;

await figma.setCurrentPageAsync(await figma.getNodeByIdAsync(PAGE_ID));
const root = ROOT_ID ? await figma.getNodeByIdAsync(ROOT_ID) : figma.currentPage;
const hex = c => '#' + [c.r, c.g, c.b].map(n => Math.round(n * 255).toString(16).padStart(2, '0')).join('');
const rows = []; const counts = {};
const add = (n, prop, val) => { counts[prop] = (counts[prop] || 0) + 1; rows.push(`${n.id} ${n.type} "${n.name}" ${prop}=${val}`); };
const nodes = 'findAll' in root ? root.findAll(() => true) : [];
for (const n of nodes) {
  if (n.visible === false) continue;
  const bv = n.boundVariables || {};
  for (const key of ['fills', 'strokes']) {
    if (!(key in n) || !Array.isArray(n[key])) continue;
    if (key === 'fills' && n.fillStyleId) { add(n, 'fill-style', 'paint style'); continue; }
    if (key === 'strokes' && n.strokeStyleId) { add(n, 'stroke-style', 'paint style'); continue; }
    n[key].forEach((p, i) => {
      if (p.type !== 'SOLID' || p.visible === false) return;
      if (p.boundVariables && p.boundVariables.color) return;
      if (key === 'strokes' && n.type === 'COMPONENT_SET') return; // Figma's set outline
      add(n, key === 'fills' ? 'fill' : 'stroke', hex(p.color) + (p.opacity < 1 ? '@' + p.opacity.toFixed(2) : ''));
    });
  }
  if ('topLeftRadius' in n && n.type !== 'TEXT') {
    for (const r of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'])
      if (n[r] > 0 && !bv[r]) { add(n, 'radius', n[r]); break; }
  }
  if (n.layoutMode && n.layoutMode !== 'NONE') {
    for (const p of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'itemSpacing'])
      if (n[p] > 0 && !bv[p] && !(p === 'itemSpacing' && n.children.length < 2)) add(n, p, n[p]);
  }
  if (n.type === 'TEXT' && !n.textStyleId) add(n, 'text-style', 'none');
  if ('effects' in n && n.effects.length && !n.effectStyleId) add(n, 'effect', n.effects.map(e => e.type).join('+'));
}
return { total: rows.length, counts, rows: rows.slice(0, typeof LIMIT === 'number' ? LIMIT : 150) };

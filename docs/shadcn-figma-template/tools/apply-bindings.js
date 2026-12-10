// Applies audit binding entries to the Figma file. Paste into a use_figma call after
// setting ENTRIES (and PAGE_ID) at the top. Entries are the objects from
// audit/<name>.bindings.json; LEAVE and low-confidence entries are skipped.
// Returns counts and every entry it could not apply, with the reason.
//
// const PAGE_ID = '1:22';
// const ENTRIES = [ { nodeId, prop, index, token, confidence }, ... ];

await figma.setCurrentPageAsync(await figma.getNodeByIdAsync(PAGE_ID));
const cols = await figma.variables.getLocalVariableCollectionsAsync();
const colName = {}; for (const c of cols) colName[c.id] = c.name;
const VARS = {};
for (const v of await figma.variables.getLocalVariablesAsync()) VARS[colName[v.variableCollectionId] + '/' + v.name] = v;
const TS = {}; for (const s of await figma.getLocalTextStylesAsync()) TS[s.name] = s;
const ES = {}; for (const s of await figma.getLocalEffectStylesAsync()) ES[s.name] = s;
const RADII = ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'];
const res = { applied: 0, skipped: 0, failed: [] };

async function loadFonts(node) {
  if (node.type !== 'TEXT') return;
  const segs = node.getStyledTextSegments(['fontName']);
  for (const s of segs) await figma.loadFontAsync(s.fontName);
}

for (const e of ENTRIES) {
  if (!e.token || e.token === 'LEAVE' || e.confidence === 'low') { res.skipped++; continue; }
  try {
    const node = await figma.getNodeByIdAsync(e.nodeId);
    if (!node) throw new Error('node not found');
    const t = e.token;
    if (t.startsWith('Typography/text style ')) {
      const s = TS[t.slice('Typography/text style '.length)];
      if (!s) throw new Error('no text style');
      await loadFonts(node); await figma.loadFontAsync(s.fontName);
      await node.setTextStyleIdAsync(s.id);
    } else if (t.startsWith('Effect ')) {
      const s = ES[t.slice('Effect '.length)];
      if (!s) throw new Error('no effect style');
      await node.setEffectStyleIdAsync(s.id);
    } else {
      const v = VARS[t];
      if (!v) throw new Error('no variable');
      if (e.prop === 'fill' || e.prop === 'stroke') {
        const key = e.prop === 'fill' ? 'fills' : 'strokes';
        await loadFonts(node);
        if (e.prop === 'fill' && node.fillStyleId && typeof node.fillStyleId === 'string') await node.setFillStyleIdAsync('');
        if (e.prop === 'stroke' && node.strokeStyleId) await node.setStrokeStyleIdAsync('');
        const paints = JSON.parse(JSON.stringify(node[key]));
        const i = e.index || 0;
        if (!paints[i] || paints[i].type !== 'SOLID') throw new Error('no solid paint at index ' + i);
        paints[i] = figma.variables.setBoundVariableForPaint(paints[i], 'color', v);
        node[key] = paints;
      } else if (e.prop === 'cornerRadius') {
        for (const r of RADII) node.setBoundVariable(r, v);
      } else {
        await loadFonts(node);
        node.setBoundVariable(e.prop, v);
      }
    }
    res.applied++;
  } catch (err) {
    res.failed.push({ nodeId: e.nodeId, prop: e.prop, token: e.token, why: String(err.message || err).slice(0, 120) });
  }
}
return res;

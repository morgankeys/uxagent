const page = await sectionNamed('Buttons & Actions', 'Button'); // the Button Section
const V = ['default','destructive','outline','secondary','ghost','link'];
const SZ = { default:{h:9,px:4,gap:2,ts:'text-sm/medium',ic:16}, xs:{h:6,px:2,gap:1,ts:'text-xs/medium',ic:12}, sm:{h:8,px:3,gap:1.5,ts:'text-sm/medium',ic:16}, lg:{h:10,px:6,gap:2,ts:'text-sm/medium',ic:16}, icon:{s:9,ic:16}, 'icon-xs':{s:6,ic:12}, 'icon-sm':{s:8,ic:16}, 'icon-lg':{s:10,ic:16} };
const look = (v, state) => {
  const o = { bg:null, bgOp:1, fg:'primary-foreground', fgCol:undefined, border:false, shadow:false, underline:false };
  if (v==='default') { o.bg='primary'; if (state==='hover') o.bgOp=0.9; }
  if (v==='destructive') { o.bg='destructive'; o.fg='white'; o.fgCol='Tailwind'; if (state==='hover') o.bgOp=0.9; }
  if (v==='outline') { o.bg = state==='hover' ? 'accent' : 'background'; o.fg = state==='hover' ? 'accent-foreground' : 'foreground'; o.border=true; o.shadow=true; }
  if (v==='secondary') { o.bg='secondary'; o.fg='secondary-foreground'; if (state==='hover') o.bgOp=0.8; }
  if (v==='ghost') { o.bg = state==='hover' ? 'accent' : null; o.fg = state==='hover' ? 'accent-foreground' : 'foreground'; }
  if (v==='link') { o.fg='primary'; o.underline = state==='hover'; }
  return o;
};
const comps = [];
const build = async (v, s, state) => {
  const z = SZ[s]; const o = look(v, state);
  const b = figma.createComponent(); b.name = `variant=${v}, size=${s}, state=${state}`;
  b.layoutMode='HORIZONTAL'; b.primaryAxisAlignItems='CENTER'; b.counterAxisAlignItems='CENTER';
  b.primaryAxisSizingMode = z.s ? 'FIXED':'AUTO'; b.counterAxisSizingMode='FIXED';
  if (z.s) { size(b, z.s); } else { size(b, null, z.h); pad(b, z.px, 0); gap(b, z.gap); }
  radius(b, 'md');
  if (o.bg) fill(b, o.bg, o.bgOp); else noFill(b);
  if (o.border) stroke(b, 'border'); 
  if (state==='focus') { stroke(b, v==='destructive' ? 'destructive' : 'ring'); await b.setEffectStyleIdAsync(ES(v==='destructive' ? 'ring/invalid' : 'ring/focus').id); }
  else if (o.shadow) await shadow(b, 'xs');
  if (state==='disabled') b.opacity = 0.5;
  if (z.s) { b.appendChild(icon('plus', o.fg, z.ic, o.fgCol)); }
  else {
    const l = icon('plus', o.fg, z.ic, o.fgCol); l.name='icon-left'; l.visible=false; b.appendChild(l);
    const t = await text('Button', z.ts, o.fg, 1, o.fgCol); t.name='label'; if (o.underline) t.textDecoration='UNDERLINE'; b.appendChild(t);
    const r = icon('chevron-right', o.fg, z.ic, o.fgCol); r.name='icon-right'; r.visible=false; b.appendChild(r);
  }
  comps.push(b); return b;
};
for (const v of V) for (const s of Object.keys(SZ)) await build(v, s, 'default');
for (const v of V) for (const st of ['hover','focus','disabled']) await build(v, 'default', st);
const set = figma.combineAsVariants(comps, page);
set.name = 'Button';
set.layoutMode='HORIZONTAL'; set.layoutWrap='WRAP'; set.itemSpacing=16; set.counterAxisSpacing=16; set.paddingTop=set.paddingBottom=set.paddingLeft=set.paddingRight=32;
set.primaryAxisSizingMode='FIXED'; set.counterAxisSizingMode='AUTO'; set.resize(1100, set.height);
set.counterAxisAlignItems='CENTER';
set.x = nextX(page) ; set.y = 0;
// component properties: label text, left/right icon booleans and swaps
const labelProp = set.addComponentProperty('label', 'TEXT', 'Button');
const lShow = set.addComponentProperty('icon left', 'BOOLEAN', false);
const rShow = set.addComponentProperty('icon right', 'BOOLEAN', false);
const lSwap = set.addComponentProperty('icon left swap', 'INSTANCE_SWAP', ICON('plus').id);
const rSwap = set.addComponentProperty('icon right swap', 'INSTANCE_SWAP', ICON('chevron-right').id);
const iSwap = set.addComponentProperty('icon', 'INSTANCE_SWAP', ICON('plus').id);
for (const comp of set.children) {
  const lab = comp.findOne(n=>n.name==='label'); if (lab) lab.componentPropertyReferences = {characters: labelProp};
  const l = comp.findOne(n=>n.name==='icon-left'); if (l) l.componentPropertyReferences = {visible: lShow, mainComponent: lSwap};
  const r = comp.findOne(n=>n.name==='icon-right'); if (r) r.componentPropertyReferences = {visible: rShow, mainComponent: rSwap};
  if (!lab) { const i = comp.findOne(n=>n.type==='INSTANCE'); i.componentPropertyReferences = {mainComponent: iSwap}; }
}
set.description = 'shadcn/ui Button (new-york-v4). <Button variant="default|destructive|outline|secondary|ghost|link" size="default|xs|sm|lg|icon|icon-xs|icon-sm|icon-lg">. state is Figma-only (hover, focus, disabled). Dark-mode tweaks in code (dark:bg-input/30, dark:bg-destructive/60) are not modelled.';
return { set: set.id, variants: set.children.length, props: Object.keys(set.componentPropertyDefinitions) };

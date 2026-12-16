// Every relative link and #anchor in the repo's Markdown points at something that exists.
//   node test/docs/links.mjs
import path from 'node:path';
import { ROOT, exists, read, report, trackedFiles } from './lib.mjs';

// GitHub's heading anchors: lowercase, punctuation dropped, spaces to hyphens, -1, -2 for repeats.
function anchors(markdown) {
  const seen = new Map();
  const out = new Set();
  let fenced = false;
  for (const line of markdown.split('\n')) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const m = !fenced && /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const text = m[1].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>/g, '');
    const base = text.toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, '').replace(/ /g, '-');
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    out.add(n ? `${base}-${n}` : base);
  }
  return out;
}

const cache = new Map();
const anchorsOf = (rel) => cache.get(rel) ?? cache.set(rel, anchors(read(rel))).get(rel);

// Setup writes agents/{skills,context,reference,prompts}/ into a project's
// .uxagent/.library/ folder, keeping the structure under each, and scripts/ stays in the
// installed package. A relative link resolves in both places only when it stays inside
// what travels with it: among those four agents/ folders, or inside scripts/.
const COPIED = [['agents/skills/', 'agents/context/', 'agents/reference/', 'agents/prompts/'], ['scripts/']];
const copiedWith = (rel) => COPIED.find((group) => group.some((dir) => rel.startsWith(dir)));

// A starter's seeds (starters/<name>/seeds/) mirror project paths, and are written beside
// setup's own seeds (templates/), so a link in one resolves in either.
const SEEDS = /^starters\/[^/]+\/seeds\//;
const resolves = (file, rel) => exists(rel) || (SEEDS.test(file) && SEEDS.test(rel) && exists(rel.replace(SEEDS, 'templates/')));

const problems = [];
let count = 0;
for (const file of trackedFiles('*.md', '*.mdc')) {
  let fenced = false;
  read(file).split('\n').forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) return;
    for (const m of line.replace(/`[^`]*`/g, '').matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
      const url = m[1];
      if (/^(https?:|mailto:|#$)/.test(url)) continue;
      count++;
      const [target, anchor] = url.split('#');
      let rel = file;
      if (target) {
        rel = path.posix.normalize(path.posix.join(path.posix.dirname(file), decodeURIComponent(target)));
        if (!resolves(file, rel)) {
          problems.push(`${file}:${i + 1}  ${url}  (no such file)`);
          continue;
        }
        const group = copiedWith(file);
        if (group && !group.some((dir) => `${rel}/`.startsWith(dir))) {
          problems.push(`${file}:${i + 1}  ${url}  (leaves the folders written into a project's .uxagent/.library/, so it would not resolve there)`);
          continue;
        }
      }
      if (target && !exists(rel)) rel = rel.replace(SEEDS, 'templates/');
      if (anchor && rel.endsWith('.md') && !anchorsOf(rel).has(decodeURIComponent(anchor))) {
        problems.push(`${file}:${i + 1}  ${url}  (no heading #${anchor} in ${rel})`);
      }
    }
  });
}
report(`links (${count} checked)`, problems);
void ROOT;

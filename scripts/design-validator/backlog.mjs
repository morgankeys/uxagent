// The deviations backlog: regenerated on every run, `Rationale:` lines carried forward
// by file + rule + detail (contract: "The backlog and its rationale contract" in
// design-in-code.md in agents/reference/).
import fs from 'node:fs';
import path from 'node:path';

export const SENTINEL = 'Unknown — needs review';

const FILE_HEADING = /^### `(.+)`\s*$/;
const ENTRY = /^- \*\*L(\d+) · ([a-z0-9-]+)\*\* — (.*)$/;
const RATIONALE = /^ {2}- Rationale:\s?(.*)$/;
// A rationale's further lines. Written with four spaces; read with any indent of two or
// more (or a tab), so a line someone indented differently is not lost. A line indented
// less than four that starts a list item is a sibling of the `Rationale:` line, not part
// of it. After a blank line, only text indented into the rationale's own item (four spaces
// or more) still belongs to it.
const CONTINUATION = /^( {2,}|\t+)(\S.*)$/;
const LIST_ITEM = /^[-*+] /;
const LINE_END = /\r?\n/;

const key = (file, rule, detail) => `${file}\u0000${rule}\u0000${detail}`;

// Map of key -> the rationales written under entries with that key, each { line, text }
// with the line number its entry had. Several entries can share a key.
export function readRationale(text) {
  const out = new Map();
  let file = null;
  let current = null;
  let blank = false;
  for (const line of text.split(LINE_END)) {
    const heading = FILE_HEADING.exec(line);
    if (heading) {
      file = heading[1];
      current = null;
      continue;
    }
    const entry = ENTRY.exec(line);
    if (entry && file) {
      current = { key: key(file, entry[2], entry[3]), line: Number(entry[1]), lines: null };
      continue;
    }
    const rationale = RATIONALE.exec(line);
    if (rationale && current && current.lines === null) {
      current.lines = [rationale[1]];
      blank = false;
      if (!out.has(current.key)) out.set(current.key, []);
      out.get(current.key).push(current);
      continue;
    }
    if (line.trim() === '') {
      blank = true;
      continue;
    }
    const cont = rationale ? null : CONTINUATION.exec(line);
    if (cont && current?.lines) {
      const deep = cont[1].startsWith('\t') || cont[1].length >= 4;
      if (deep || (!blank && !LIST_ITEM.test(cont[2]))) {
        current.lines.push(cont[2]);
        blank = false;
        continue;
      }
    }
    current = null;
  }
  return new Map([...out].map(([k, list]) => [k, list.map((e) => ({ line: e.line, text: e.lines.join('\n') }))]));
}

// Every entry a backlog holds, as { file, line, rule, detail }. A run on one app keeps
// the entries of the other apps' files by reading them back with this.
export function readEntries(text) {
  const out = [];
  let file = null;
  for (const line of text.split(LINE_END)) {
    const heading = FILE_HEADING.exec(line);
    if (heading) {
      file = heading[1];
      continue;
    }
    const entry = ENTRY.exec(line);
    if (entry && file) out.push({ file, line: Number(entry[1]), rule: entry[2], detail: entry[3] });
  }
  return out;
}

// Which earlier rationale each of several entries with one key gets. `lines` are the
// entries' line numbers and `old` the earlier rationales ({ line, text }), both in line
// order. Each rationale is used once. Entries and rationales keep their order, and of the
// ways to pair them in order the one with the least total distance in lines wins: with as
// many entries as rationales that is first with first; with more of one than the other,
// the ones left over are those farthest from anything. Returns the text for each entry,
// or undefined for one that gets none.
function pairRationales(lines, old) {
  const n = lines.length;
  const m = old.length;
  if (!m) return lines.map(() => undefined);
  if (n === m) return old.map((o) => o.text);
  // cost[i][j]: the least distance for the first i entries and the first j rationales.
  const cost = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const pair = cost[i - 1][j - 1] + Math.abs(lines[i - 1] - old[j - 1].line);
      if (i === j) cost[i][j] = pair;
      else if (n > m) cost[i][j] = i < j ? Infinity : Math.min(pair, cost[i - 1][j]);
      else cost[i][j] = j < i ? Infinity : Math.min(pair, cost[i][j - 1]);
    }
  }
  const out = lines.map(() => undefined);
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    const pair = cost[i - 1][j - 1] + Math.abs(lines[i - 1] - old[j - 1].line);
    if (cost[i][j] === pair) {
      out[i - 1] = old[j - 1].text;
      i--;
      j--;
    } else if (n > m) i--;
    else j--;
  }
  return out;
}

export function renderBacklog(deviations, previous = new Map()) {
  const byFile = new Map();
  for (const d of deviations) {
    if (!byFile.has(d.file)) byFile.set(d.file, []);
    byFile.get(d.file).push(d);
  }
  const counts = new Map();
  for (const d of deviations) counts.set(d.rule, (counts.get(d.rule) ?? 0) + 1);

  const lines = [
    '<!-- GENERATED by `npx uxagent design-validator`. Do not edit by hand, except the `Rationale:` lines, which are carried forward. -->',
    '',
    '# Design-system deviations backlog',
    '',
    'Every place the code departs from the design system, rewritten on each run of the validator.',
    'Write why on each `Rationale:` line; see "Working a deviation" in',
    'the validator contract (design-in-code.md in uxagent\'s reference docs).',
    '',
  ];
  if (!deviations.length) {
    lines.push('No deviations.', '');
    return lines.join('\n');
  }
  lines.push(`${deviations.length} deviation${deviations.length === 1 ? '' : 's'}.`, '', '| Rule | Count |', '| --- | --- |');
  for (const [rule, n] of [...counts].sort(([a], [b]) => a.localeCompare(b))) lines.push(`| \`${rule}\` | ${n} |`);
  lines.push('');

  for (const file of [...byFile.keys()].sort()) {
    lines.push(`### \`${file}\``, '');
    const entries = byFile.get(file).sort((a, b) => a.line - b.line || a.rule.localeCompare(b.rule) || a.detail.localeCompare(b.detail));
    // Entries that share a key (the same detail on several lines) share out its rationales.
    const sameKey = new Map();
    for (const d of entries) {
      const k = key(file, d.rule, d.detail);
      if (!sameKey.has(k)) sameKey.set(k, []);
      sameKey.get(k).push(d);
    }
    const carried = new Map();
    for (const [k, list] of sameKey) {
      const old = [...(previous.get(k) ?? [])].sort((a, b) => a.line - b.line);
      pairRationales(list.map((d) => d.line), old).forEach((text, i) => carried.set(list[i], text));
    }
    for (const d of entries) {
      const rationale = carried.get(d) ?? SENTINEL;
      const [first, ...rest] = rationale.split('\n');
      lines.push(`- **L${d.line} · ${d.rule}** — ${d.detail}`, `  - Rationale: ${first}`);
      for (const r of rest) lines.push(`    ${r}`);
    }
    lines.push('');
  }
  return lines.join('\n');
}

// Returns true when the file changed. `keep(file)` says which entries already in the
// backlog stay as they are, for a run that did not check every file.
export function writeBacklog(file, deviations, { keep } = {}) {
  const previous = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const kept = keep ? readEntries(previous).filter((entry) => keep(entry.file)) : [];
  const next = renderBacklog([...kept, ...deviations], readRationale(previous));
  // A checkout can give the file CRLF line ends (git's autocrlf). They are not a change.
  if (next === previous || next === previous.replace(/\r\n/g, '\n')) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, next);
  return true;
}

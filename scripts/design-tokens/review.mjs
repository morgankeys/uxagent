// `design-tokens review`: the scripted half of the token usage review. Lists the token
// references that changed since a git ref, in two sets:
//
// - Changed uses: every token reference inside a rule block the diff touches (the whole
//   block, because pairing depends on it), and every reference in a component file whose
//   markup changed.
// - Changed tokens: every reference, changed or not, to a token whose value, scopes,
//   description, or alias changed in the unpacked export; whose usage-map group changed;
//   or that a changed guideline names.
//
// It judges nothing. The token usage review skill reads this list and does the judging.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { collect, formatValue, MODE_FILE, modeOf } from './tokens.mjs';
import { PipelineError } from './errors.mjs';

// Files that can hold token references. Style files are read block by block; the rest
// count as markup, where any change puts every reference in the file in scope.
const STYLE_EXT = new Set(['.css', '.scss', '.sass', '.less', '.pcss', '.postcss', '.styl']);
const STYLE_BLOCK_EXT = new Set(['.svelte', '.vue', '.astro', '.html', '.htm']);
const MARKUP_EXT = new Set([...STYLE_BLOCK_EXT, '.jsx', '.tsx', '.js', '.ts', '.mjs', '.cjs', '.mdx']);

function git(root, args, { allowFail = false } = {}) {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 });
  } catch (err) {
    if (allowFail) return null;
    throw new PipelineError(`git ${args.join(' ')} failed: ${(err.stderr || err.message).trim()}`, 2);
  }
}

const toPosix = (p) => p.split(path.sep).join('/');

// The tokens of one snapshot, as { name: { collection, modes: { mode: value }, scopes, description, alias } }.
function snapshot(sources, namespace, settings) {
  const { tokens } = collect(sources, namespace, settings);
  const out = {};
  for (const t of tokens) {
    const e = (out[t.name] ??= { collection: t.collection, modes: {}, scopes: undefined, description: undefined, alias: undefined });
    let value;
    try {
      value = formatValue(t);
    } catch {
      value = JSON.stringify(t.value);
    }
    e.modes[t.mode] = value;
    e.scopes ??= t.scopes;
    e.description ??= t.description;
    e.alias ??= t.alias;
  }
  return out;
}

function sourcesAt(root, base, unpackedRel) {
  const listing = git(root, ['ls-tree', '-r', '--name-only', base, '--', unpackedRel], { allowFail: true }) ?? '';
  const sources = [];
  for (const file of listing.split('\n').filter((f) => MODE_FILE.test(f))) {
    const rest = path.posix.relative(unpackedRel, file);
    const collection = rest.split('/')[0];
    const text = git(root, ['show', `${base}:./${file}`], { allowFail: true });
    if (!text || rest === collection) continue;
    try {
      const json = JSON.parse(text);
      sources.push({ collection, mode: modeOf(json, file), file, json });
    } catch {
      // A file that was not valid JSON at the base cannot be compared; its tokens show as added.
    }
  }
  return sources;
}

function sourcesNow(root, unpackedRel) {
  const base = path.join(root, unpackedRel);
  const sources = [];
  if (!fs.existsSync(base)) return sources;
  const walk = (dir, collection) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, collection ?? e.name);
      else if (collection && MODE_FILE.test(e.name)) {
        try {
          const json = JSON.parse(fs.readFileSync(p, 'utf8'));
          sources.push({ collection, mode: modeOf(json, e.name), file: toPosix(path.relative(root, p)), json });
        } catch (err) {
          throw new PipelineError(`${toPosix(path.relative(root, p))} is not valid JSON: ${err.message}`, 2);
        }
      }
    }
  };
  walk(base, undefined);
  return sources;
}

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// What changed about each token: { name: [reason, ...] }.
export function diffTokens(before, after) {
  const changes = {};
  const add = (name, reason) => (changes[name] ??= []).push(reason);
  for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
    const a = before[name];
    const b = after[name];
    if (!a) add(name, 'added');
    else if (!b) add(name, 'removed');
    else {
      for (const mode of new Set([...Object.keys(a.modes), ...Object.keys(b.modes)])) {
        if (a.modes[mode] !== b.modes[mode]) add(name, `value changed in ${mode}: ${a.modes[mode] ?? '(none)'} → ${b.modes[mode] ?? '(none)'}`);
      }
      if (!same(a.scopes, b.scopes)) add(name, `scopes changed: ${(a.scopes ?? []).join(', ') || '(none)'} → ${(b.scopes ?? []).join(', ') || '(none)'}`);
      if (!same(a.description, b.description)) add(name, 'description changed');
      if (!same(a.alias, b.alias)) add(name, `alias changed: ${a.alias ?? '(none)'} → ${b.alias ?? '(none)'}`);
    }
  }
  return changes;
}

// Usage-map `match` patterns: `*` is any run of characters, `{name}` one or more
// hyphen-separated segments. Matches the whole name after `--<namespace>-`.
export function matcher(pattern) {
  const re = String(pattern)
    .split(/(\*|\{[^}]+\})/)
    .map((part) => (part === '*' ? '.*' : /^\{[^}]+\}$/.test(part) ? '[A-Za-z0-9_]+(?:-[A-Za-z0-9_]+)*' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
    .join('');
  return new RegExp(`^${re}$`);
}

function groupOf(map, short, collection) {
  for (const g of map?.groups ?? []) {
    if (g.collection && g.collection !== collection) continue;
    if (g.match && matcher(g.match).test(short)) return g;
  }
  return undefined;
}

const readJsonText = (text) => {
  try {
    return text ? JSON.parse(text) : undefined;
  } catch {
    return undefined;
  }
};

// Changed line numbers per file since `base`, working tree included: { rel: Set<line> | 'all' }.
function changedLines(root, base) {
  const out = {};
  const diff = git(root, ['diff', '-U0', '--no-color', '--no-ext-diff', '--relative', base, '--']);
  let file = null;
  for (const line of diff.split('\n')) {
    if (line.startsWith('+++ ')) {
      file = line === '+++ /dev/null' ? null : line.slice(6);
      if (file) out[file] ??= new Set();
      continue;
    }
    const m = file && line.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/);
    if (!m) continue;
    const start = Number(m[1]);
    const count = m[2] === undefined ? 1 : Number(m[2]);
    // A pure deletion (count 0) touches the line where the text was removed.
    if (count === 0) out[file].add(Math.max(1, start));
    for (let i = 0; i < count; i++) out[file].add(start + i);
  }
  for (const f of git(root, ['ls-files', '-o', '--exclude-standard']).split('\n').filter(Boolean)) out[f] = 'all';
  return out;
}

// Rule blocks in a style text: [{ start, end }] in 1-based lines, ignoring comments and strings.
export function blocks(text) {
  const out = [];
  const stack = [];
  let line = 1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '\n') line++;
    else if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      const stop = end < 0 ? text.length : end + 2;
      for (let j = i; j < stop; j++) if (text[j] === '\n') line++;
      i = stop - 1;
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < text.length && text[j] !== c && text[j] !== '\n') j += text[j] === '\\' ? 2 : 1;
      i = j;
    } else if (c === '{') stack.push(line);
    else if (c === '}' && stack.length) out.push({ start: stack.pop(), end: line });
  }
  return out;
}

// Line ranges of <style> sections in a component file: [{ start, end }].
function styleSections(text) {
  const out = [];
  const lineAt = (idx) => text.slice(0, idx).split('\n').length;
  for (const m of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) out.push({ start: lineAt(m.index), end: lineAt(m.index + m[0].length) });
  return out;
}

// Every token reference in a text: [{ line, token }].
function references(text, prefix) {
  const re = new RegExp(`${prefix.replace(/[-]/g, '\\-')}[A-Za-z0-9_-]+`, 'g');
  const out = [];
  text.split('\n').forEach((l, i) => {
    for (const m of l.matchAll(re)) out.push({ line: i + 1, token: m[0] });
  });
  return out;
}

// opts: { root, tokens (dir), namespace, since, usageMap, guidelines, exclude: [paths] }
export function review({ root, tokens: tokensDir, namespace, settings = {}, since = 'main', usageMap, guidelines, exclude = [] }) {
  if (git(root, ['rev-parse', '--is-inside-work-tree'], { allowFail: true })?.trim() !== 'true') {
    throw new PipelineError(`${root} is not inside a git repository. The review compares against a git ref.`, 2);
  }
  if (git(root, ['rev-parse', '--verify', '--quiet', `${since}^{commit}`], { allowFail: true }) === null) {
    throw new PipelineError(`\`${since}\` is not a branch, tag, or commit here. Pass the ref this branch started from with --since <ref>.`, 2);
  }
  const base = (git(root, ['merge-base', since, 'HEAD'], { allowFail: true }) ?? git(root, ['rev-parse', since])).trim();
  const rel = (p) => toPosix(path.relative(root, p));
  const prefix = `--${namespace}-`;
  const unpackedRel = `${rel(tokensDir)}/unpacked`;

  // 1. Tokens whose meaning changed.
  const before = snapshot(sourcesAt(root, base, unpackedRel), namespace, settings);
  const after = snapshot(sourcesNow(root, unpackedRel), namespace, settings);
  const changes = diffTokens(before, after);
  const reason = (name, why) => {
    const list = (changes[name] ??= []);
    if (!list.includes(why)) list.push(why);
  };

  if (usageMap) {
    const mapRel = rel(usageMap);
    const oldMap = readJsonText(git(root, ['show', `${base}:./${mapRel}`], { allowFail: true }));
    const newMap = readJsonText(fs.existsSync(usageMap) ? fs.readFileSync(usageMap, 'utf8') : null);
    if (!same(oldMap, newMap)) {
      for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
        const short = name.slice(prefix.length);
        const g0 = groupOf(oldMap, short, (before[name] ?? after[name]).collection);
        const g1 = groupOf(newMap, short, (after[name] ?? before[name]).collection);
        if (!same(g0, g1)) reason(name, `usage-map group changed: ${g0?.id ?? '(none)'} → ${g1?.id ?? '(none)'}`);
      }
    }
  }

  const lines = changedLines(root, base);
  const changedFiles = Object.keys(lines);
  if (guidelines) {
    const gRel = rel(guidelines);
    const known = new Set([...Object.keys(before), ...Object.keys(after)]);
    const map = usageMap && fs.existsSync(usageMap) ? readJsonText(fs.readFileSync(usageMap, 'utf8')) : undefined;
    for (const f of changedFiles.filter((f) => f.startsWith(`${gRel}/`))) {
      const abs = path.join(root, f);
      if (!fs.existsSync(abs)) continue;
      const text = fs.readFileSync(abs, 'utf8');
      for (const { token } of references(text, prefix)) if (known.has(token)) reason(token, `named in changed guideline ${f}`);
      for (const name of known) {
        const short = name.slice(prefix.length);
        if (text.includes(`\`${short}\``)) reason(name, `named in changed guideline ${f}`);
        const g = groupOf(map, short, (after[name] ?? before[name]).collection);
        if (g && text.includes(`\`${g.id}\``)) reason(name, `its group \`${g.id}\` is named in changed guideline ${f}`);
      }
    }
  }

  // 2. Token references in the project's source.
  const skip = [tokensDir, ...exclude].map(rel);
  const isSkipped = (f) => skip.some((s) => f === s || f.startsWith(`${s}/`));
  const files = git(root, ['ls-files', '-co', '--exclude-standard'])
    .split('\n')
    .filter((f) => f && !isSkipped(f))
    .filter((f) => STYLE_EXT.has(path.extname(f).toLowerCase()) || MARKUP_EXT.has(path.extname(f).toLowerCase()));

  const changedUses = [];
  const changedTokenUses = [];
  let total = 0;
  for (const f of files) {
    const abs = path.join(root, f);
    if (!fs.existsSync(abs)) continue;
    const text = fs.readFileSync(abs, 'utf8');
    const refs = references(text, prefix);
    total += refs.length;
    if (!refs.length) continue;
    for (const r of refs) if (changes[r.token]) changedTokenUses.push({ file: f, ...r, why: changes[r.token] });

    const touched = lines[f];
    if (!touched) continue;
    const ext = path.extname(f).toLowerCase();
    let inScope;
    if (touched === 'all') inScope = () => true;
    else {
      const ranges = [];
      const sections = STYLE_BLOCK_EXT.has(ext) ? styleSections(text) : [];
      const all = blocks(text);
      let markup = false;
      for (const l of touched) {
        const isStyle = STYLE_EXT.has(ext) || sections.some((s) => l >= s.start && l <= s.end);
        if (!isStyle) {
          markup = true;
          break;
        }
        const inner = all.filter((b) => b.start <= l && l <= b.end).sort((a, b) => a.end - a.start - (b.end - b.start))[0];
        ranges.push(inner ?? { start: l, end: l });
      }
      inScope = markup ? () => true : (line) => ranges.some((r) => line >= r.start && line <= r.end);
    }
    for (const r of refs) if (inScope(r.line)) changedUses.push({ file: f, ...r });
  }

  const removedButUsed = [...new Set(changedTokenUses.filter((u) => u.why.includes('removed')).map((u) => u.token))];
  return { since, base, changes, changedUses, changedTokenUses, removedButUsed, totalReferences: total, filesScanned: files.length };
}

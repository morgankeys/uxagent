// `design-tokens review`: the scripted half of the token usage review. It lists the token
// references to check, and keeps the log of what has been checked. It judges nothing: the
// token usage review skill reads the list and does the judging.
//
// What a run lists depends on its scope:
//
// - A change (the default, or `since`): every token reference inside a rule block the
//   change touches (the whole block, because pairing depends on it), every reference in a
//   component file whose markup changed, and every reference anywhere to a token whose
//   value, scopes, description, or alias changed in the unpacked export, whose usage-map
//   group changed, or that a changed guideline names.
// - `full`: every reference.
// - `unchecked`: what the log says is owed.
//
// The log has one entry per source file that uses tokens: the content the file had when it
// was last checked, the day, and a fingerprint of what each token it used meant then. A
// file is owed a check when it has no entry, when its content changed, or when a token it
// uses means something else now. For a file the log knows, a run lists what changed since
// that check, not only what the scope's commits changed, so recording the run as checked
// stays true.
import crypto from 'node:crypto';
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

// Git is asked for names and diffs in one shape, whatever the person's git config says.
// A list of names comes with `-z`: one name after another with a NUL between, as they are.
// Without it git writes a name outside ASCII in quotes with octal escapes
// (`"src/gr\303\266\303\237e.css"`), which is no file on disk.
const names = (output) => (output ?? '').split('\0').filter(Boolean);
// A diff comes with `a/` and `b/` before the names (`diff.noprefix` and
// `diff.mnemonicPrefix` change them, and hunkLines counts on them) and with names outside
// ASCII as they are (`core.quotepath`).
const DIFF = ['-c', 'core.quotepath=false', 'diff', '-U0', '--no-color', '--no-ext-diff', '--src-prefix=a/', '--dst-prefix=b/'];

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
  const listing = names(git(root, ['ls-tree', '-r', '-z', '--name-only', base, '--', unpackedRel], { allowFail: true }));
  const sources = [];
  for (const file of listing.filter((f) => MODE_FILE.test(f))) {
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

// The changed line numbers in a zero-context diff (asked for with DIFF), per file:
// { rel: Set<line> }.
function hunkLines(diff) {
  const out = {};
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
  return out;
}

// Changed line numbers per file since `base`, working tree included: { rel: Set<line> | 'all' }.
function changedLines(root, base) {
  const out = hunkLines(git(root, [...DIFF, '--relative', base, '--']));
  for (const f of names(git(root, ['ls-files', '-o', '--exclude-standard', '-z']))) out[f] = 'all';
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


// Which references of a file a set of changed lines puts in scope: (line) => boolean.
// A changed style line brings in its whole rule block; a changed markup line the whole file.
function scopeOf(text, ext, touched) {
  if (touched === 'all') return () => true;
  const ranges = [];
  const sections = STYLE_BLOCK_EXT.has(ext) ? styleSections(text) : [];
  const all = blocks(text);
  for (const l of touched) {
    const isStyle = STYLE_EXT.has(ext) || sections.some((s) => l >= s.start && l <= s.end);
    if (!isStyle) return () => true;
    const inner = all.filter((b) => b.start <= l && l <= b.end).sort((a, b) => a.end - a.start - (b.end - b.start))[0];
    ranges.push(inner ?? { start: l, end: l });
  }
  return (line) => ranges.some((r) => line >= r.start && line <= r.end);
}

// ---------------------------------------------------------------------------------------
// The review log.

export const LOG_FORMAT = 1;
// Above either number a run is called large, so the agent tells the user before starting.
export const LARGE = { references: 200, files: 25 };
const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';

// The id git gives a file's content, so `git cat-file -p <id>` returns what was checked.
const blobId = (buffer) => crypto.createHash('sha1').update(`blob ${buffer.length}\0`).update(buffer).digest('hex');
const fingerprint = (value) => crypto.createHash('sha1').update(JSON.stringify(value ?? null)).digest('hex').slice(0, 8);

export function readLog(file) {
  if (!file || !fs.existsSync(file)) return { log: LOG_FORMAT, files: {} };
  let json;
  try {
    json = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    throw new PipelineError(`The review log ${file} is not valid JSON: ${err.message}. If git left conflict markers in it, keep either side's lines for each file, or delete the file to start the log again.`, 2);
  }
  if (json?.log !== LOG_FORMAT || typeof json.files !== 'object' || json.files === null) {
    throw new PipelineError(`The review log ${file} is not a version ${LOG_FORMAT} log. Update uxagent, or delete the file to start the log again.`, 2);
  }
  return json;
}

// One line per file, sorted, so two branches that each checked files rarely conflict.
export function serializeLog(log) {
  const names = Object.keys(log.files).sort();
  const lines = names.map((name, i) => `    ${JSON.stringify(name)}: ${JSON.stringify(log.files[name])}${i < names.length - 1 ? ',' : ''}`);
  return `{\n  "log": ${LOG_FORMAT},\n  "files": {${lines.length ? `\n${lines.join('\n')}\n  ` : ''}}\n}\n`;
}

// ---------------------------------------------------------------------------------------

// opts: { root, tokens (dir), namespace, settings, usageMap, guidelines, exclude: [paths],
//         since | full | unchecked (one at most; none is the default scope),
//         files: [paths under root to keep to], log (as readLog gives it), logFile }
export function review({ root, tokens: tokensDir, namespace, settings = {}, since, full = false, unchecked = false, files: only = [], usageMap, guidelines, exclude = [], log = { files: {} }, logFile }) {
  if (git(root, ['rev-parse', '--is-inside-work-tree'], { allowFail: true })?.trim() !== 'true') {
    throw new PipelineError(`${root} is not inside a git repository. The review compares against a git ref.`, 2);
  }
  const rel = (p) => toPosix(path.relative(root, p));
  const prefix = `--${namespace}-`;
  const unpackedRel = `${rel(tokensDir)}/unpacked`;
  const logRel = logFile ? rel(logFile) : null;
  const head = git(root, ['rev-parse', '--verify', '--quiet', 'HEAD^{commit}'], { allowFail: true })?.trim() || null;

  // 1. The scope: what this run compares, if anything.
  let scope;
  if (full) scope = { kind: 'full' };
  else if (unchecked) scope = { kind: 'unchecked' };
  else if (since !== undefined) {
    if (git(root, ['rev-parse', '--verify', '--quiet', `${since}^{commit}`], { allowFail: true }) === null) {
      throw new PipelineError(`\`${since}\` is not a branch, tag, or commit here. Pass the ref to compare with: --since <ref>.`, 2);
    }
    const base = ((head && git(root, ['merge-base', since, 'HEAD'], { allowFail: true })) ?? git(root, ['rev-parse', `${since}^{commit}`])).trim();
    scope = { kind: 'since', since, base };
  } else {
    // Work in progress is an uncommitted change in the project. The log itself changes
    // with every recorded check, so it does not count. Git names what changed from the top
    // of the repository, which is above the project when the project is a folder in a
    // larger repository, so the log's name is made to match.
    const logInRepo = logRel === null ? null : `${git(root, ['rev-parse', '--show-prefix']).trim()}${logRel}`;
    // (A rename is two entries, the second the old name alone. That one need not be told
    // apart: the entry before it already counts.)
    const dirty = names(git(root, ['status', '--porcelain', '-z', '--untracked-files=all', '--', '.']))
      .some((entry) => entry.slice(3) !== logInRepo);
    if (dirty) scope = { kind: 'uncommitted', base: head ?? EMPTY_TREE };
    else {
      const parent = head && git(root, ['rev-parse', '--verify', '--quiet', 'HEAD~1^{commit}'], { allowFail: true })?.trim();
      scope = { kind: 'last-commit', base: parent || EMPTY_TREE, commit: head };
    }
  }
  const compares = scope.base !== undefined;

  // 2. What each token means now, and which tokens changed meaning in the scope.
  const after = snapshot(sourcesNow(root, unpackedRel), namespace, settings);
  const newMap = usageMap && fs.existsSync(usageMap) ? readJsonText(fs.readFileSync(usageMap, 'utf8')) : undefined;
  const meaning = new Map();
  const meaningOf = (token) => {
    if (!meaning.has(token)) {
      const entry = after[token];
      meaning.set(token, fingerprint([entry ?? null, entry ? groupOf(newMap, token.slice(prefix.length), entry.collection) ?? null : null]));
    }
    return meaning.get(token);
  };

  let changes = {};
  let lines = {};
  if (compares) {
    const before = snapshot(sourcesAt(root, scope.base, unpackedRel), namespace, settings);
    changes = diffTokens(before, after);
    const reason = (name, why) => {
      const list = (changes[name] ??= []);
      if (!list.includes(why)) list.push(why);
    };
    if (usageMap) {
      const oldMap = readJsonText(git(root, ['show', `${scope.base}:./${rel(usageMap)}`], { allowFail: true }));
      if (!same(oldMap, newMap)) {
        for (const name of new Set([...Object.keys(before), ...Object.keys(after)])) {
          const short = name.slice(prefix.length);
          const g0 = groupOf(oldMap, short, (before[name] ?? after[name]).collection);
          const g1 = groupOf(newMap, short, (after[name] ?? before[name]).collection);
          if (!same(g0, g1)) reason(name, `usage-map group changed: ${g0?.id ?? '(none)'} → ${g1?.id ?? '(none)'}`);
        }
      }
    }
    lines = changedLines(root, scope.base);
    if (guidelines) {
      const gRel = rel(guidelines);
      const known = new Set([...Object.keys(before), ...Object.keys(after)]);
      for (const f of Object.keys(lines).filter((f) => f.startsWith(`${gRel}/`))) {
        const abs = path.join(root, f);
        if (!fs.existsSync(abs)) continue;
        const text = fs.readFileSync(abs, 'utf8');
        for (const { token } of references(text, prefix)) if (known.has(token)) reason(token, `named in changed guideline ${f}`);
        for (const name of known) {
          const short = name.slice(prefix.length);
          if (text.includes(`\`${short}\``)) reason(name, `named in changed guideline ${f}`);
          const g = groupOf(newMap, short, (after[name] ?? before[name]).collection);
          if (g && text.includes(`\`${g.id}\``)) reason(name, `its group \`${g.id}\` is named in changed guideline ${f}`);
        }
      }
    }
  }

  // 3. Every source file that uses tokens: where it stands in the log, and what to check.
  const skip = [tokensDir, ...exclude].map(rel);
  const isSkipped = (f) => skip.some((s) => f === s || f.startsWith(`${s}/`));
  const wanted = only.map((p) => rel(path.resolve(root, p)));
  const isWanted = (f) => !wanted.length || wanted.some((w) => w === '' || f === w || f.startsWith(`${w}/`));
  const sourceFiles = names(git(root, ['ls-files', '-co', '--exclude-standard', '-z']))
    .filter((f) => !isSkipped(f))
    .filter((f) => STYLE_EXT.has(path.extname(f).toLowerCase()) || MARKUP_EXT.has(path.extname(f).toLowerCase()));

  const toCheck = [];
  const changedUses = [];
  const changedTokenUses = [];
  const files = {}; // every file with references: { state, checked, references, listed, covered }
  let total = 0;
  for (const f of sourceFiles) {
    const abs = path.join(root, f);
    if (!fs.existsSync(abs)) continue;
    const buffer = fs.readFileSync(abs);
    const text = buffer.toString('utf8');
    const refs = references(text, prefix);
    total += refs.length;
    if (!refs.length) continue;
    const ext = path.extname(f).toLowerCase();
    const id = blobId(buffer);
    const entry = log.files[f];
    const moved = new Set(entry ? refs.filter((r) => entry.tokens?.[r.token.slice(prefix.length)] !== meaningOf(r.token)).map((r) => r.token) : []);
    const state = !entry ? 'unchecked' : entry.ref !== id ? 'changed' : moved.size ? 'tokens-changed' : 'checked';
    const info = (files[f] = { state, checked: entry?.at ?? null, references: refs.length, listed: 0, covered: false, ref: id });
    if (!isWanted(f)) continue;

    // What this file is owed since its last check: the blocks that changed since then,
    // and its uses of tokens that mean something else now.
    const sinceCheck = () => {
      let inBlocks = () => false;
      if (entry.ref !== id) {
        const known = git(root, ['cat-file', '-e', `${entry.ref}^{blob}`], { allowFail: true }) !== null;
        const diff = known ? git(root, [...DIFF, entry.ref, f], { allowFail: true }) : null;
        // Without the version that was checked, the whole file is the change.
        inBlocks = diff === null ? () => true : scopeOf(text, ext, Object.values(hunkLines(diff))[0] ?? new Set());
      }
      return refs.map((r) => ({ ...r, why: [...(inBlocks(r.line) ? ['changed since its last check'] : []), ...(moved.has(r.token) ? ['its token means something else since the last check'] : [])] })).filter((r) => r.why.length);
    };

    let listed = [];
    if (scope.kind === 'full') {
      listed = refs.map((r) => ({ ...r, why: ['full review'] }));
      info.covered = true;
    } else if (scope.kind === 'unchecked') {
      if (state === 'unchecked') listed = refs.map((r) => ({ ...r, why: ['never checked'] }));
      else if (state !== 'checked') listed = sinceCheck();
      info.covered = state !== 'checked';
    } else {
      const touched = lines[f];
      const byToken = refs.filter((r) => changes[r.token]).map((r) => ({ ...r, why: [...changes[r.token]] }));
      for (const r of byToken) changedTokenUses.push({ file: f, line: r.line, token: r.token, why: r.why });
      const inRun = Boolean(touched) || byToken.length > 0;
      let byChange = [];
      if (inRun && entry) byChange = sinceCheck();
      else if (touched) byChange = refs.filter((r) => scopeOf(text, ext, touched)(r.line)).map((r) => ({ ...r, why: ['changed'] }));
      listed = [...byChange, ...byToken];
      // A file the log knows is brought fully up to date by this run. One it does not
      // know is, only if every one of its references was listed.
      info.covered = inRun && (Boolean(entry) || new Set(listed.map((r) => `${r.line} ${r.token}`)).size === new Set(refs.map((r) => `${r.line} ${r.token}`)).size);
      info.inRun = inRun;
    }

    const merged = new Map();
    for (const r of listed) {
      const key = `${r.line} ${r.token}`;
      const at = merged.get(key) ?? merged.set(key, { file: f, line: r.line, token: r.token, why: [] }).get(key);
      for (const w of r.why) if (!at.why.includes(w)) at.why.push(w);
    }
    for (const r of merged.values()) {
      toCheck.push(r);
      if (r.why.some((w) => !changes[r.token]?.includes(w))) changedUses.push({ file: f, line: r.line, token: r.token });
    }
    info.listed = merged.size;
  }
  toCheck.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.token.localeCompare(b.token));

  // 4. What the log still owes after this run, and how big the run is.
  const owed = Object.entries(files)
    .filter(([, i]) => i.state !== 'checked' && !i.covered)
    .map(([file, i]) => ({ file, state: i.state, checked: i.checked }));
  const inFiles = new Set(toCheck.map((r) => r.file)).size;
  const removedButUsed = [...new Set(changedTokenUses.filter((u) => u.why.includes('removed')).map((u) => u.token))];
  return {
    scope,
    since: scope.since,
    base: scope.base,
    changes,
    toCheck,
    changedUses,
    changedTokenUses,
    removedButUsed,
    files,
    owed,
    size: { references: toCheck.length, files: inFiles, large: toCheck.length > LARGE.references || inFiles > LARGE.files },
    totalReferences: total,
    filesScanned: sourceFiles.length,
    // For mark(): what each token means now.
    meaningOf,
    prefix,
  };
}

// Records the files a run covered as checked, as they stand now. Returns { log, recorded,
// skipped } where `skipped` are files the run listed only in part and the log does not know.
export function mark(result, log, { root, today = new Date().toISOString().slice(0, 10) }) {
  const next = { log: LOG_FORMAT, files: { ...log.files } };
  // A file that is gone, or that uses no tokens any more, has nothing left to check.
  for (const name of Object.keys(next.files)) if (!result.files[name]) delete next.files[name];
  const recorded = [];
  const skipped = [];
  for (const [file, info] of Object.entries(result.files)) {
    const inRun = result.scope.kind === 'full' || result.scope.kind === 'unchecked' ? info.covered : info.inRun;
    if (!inRun) continue;
    if (!info.covered) {
      skipped.push(file);
      continue;
    }
    if (info.state === 'checked') continue;
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    const tokens = {};
    for (const { token } of references(text, result.prefix)) tokens[token.slice(result.prefix.length)] = result.meaningOf(token);
    // Keeps the checked version in git's store even if it is never committed, so the next
    // run can list what changed since.
    const ref = git(root, ['hash-object', '-w', '--no-filters', '--', file], { allowFail: true })?.trim() || info.ref;
    next.files[file] = { ref, at: today, tokens: Object.fromEntries(Object.entries(tokens).sort(([a], [b]) => a.localeCompare(b))) };
    recorded.push(file);
  }
  return { log: next, recorded, skipped };
}

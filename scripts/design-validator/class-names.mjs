// Class names in product code, for the Tailwind class checks (contract: "Tailwind projects"
// in design-in-code.md in agents/reference/). Finds every class list written as a literal:
//   - `class="…"` and `className="…"` in markup and JSX;
//   - the expression of `className={…}`, `class={…}`, Vue's `:class="…"`, and Astro's
//     `class:list={…}`;
//   - the arguments of `cn`, `clsx`, `classnames`, `cx`, `twMerge`, `twJoin` (and
//     `validate.tailwind.classFunctions`), anywhere in code;
//   - `cva(…)` and `tv(…)`: the base, every variant value, and the class of each compound
//     variant, never `defaultVariants`;
//   - Svelte's `class:name`, and `@apply` in CSS.
// In an expression, strings are read through `&&`, `||`, `??`, `? :`, arrays, and the keys
// of objects; not the arguments of other calls, and not a string compared with `===`.
// What is built at run time (a variable, a `${…}`, a call it does not know) is counted, never
// evaluated. No parser package: a small tokenizer and expression reader, tolerant of what
// they do not know.
import { blankComments, splitFile } from './components.mjs';

export const CLASS_FUNCTIONS = ['cn', 'clsx', 'classnames', 'cx', 'twMerge', 'twJoin'];
export const VARIANT_FUNCTIONS = ['cva', 'tv'];
export const MARKUP_EXTENSIONS = ['.html', '.htm', '.vue', '.svelte', '.astro'];
export const SCRIPT_EXTENSIONS = ['.jsx', '.tsx', '.js', '.mjs', '.cjs', '.ts', '.mts', '.cts'];

// Names a component passes on from its props or a library's defaults (`className`,
// `labelClassName`, `defaultClassNames.root`): classes checked where they are written.
const NOTHING = new Set(['undefined', 'null', 'true', 'false']);
const forwarded = (node) => {
  for (let n = node; n; n = n.obj) {
    const name = n.k === 'id' ? n.name : n.prop;
    if (typeof name === 'string' && (NOTHING.has(name) || /^class$|classes$|classnames?$/i.test(name))) return true;
  }
  return false;
};

const IDENT_START = /[A-Za-z_$]|[^\x00-\x7f]/;
const IDENT_PART = /[\w$]|[^\x00-\x7f]/;
const PUNCT = ['===', '!==', '...', '&&=', '||=', '??=', '=>', '==', '!=', '&&', '||', '??', '?.', '<=', '>=', '**'];

// A class list split on whitespace outside brackets and parentheses, so
// `[&_svg:not([class*='size-'])]:size-4` is one class. Each: { cls, offset }.
export function splitClasses(text) {
  const out = [];
  let depth = 0;
  let start = -1;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i];
    if (c === undefined || (/\s/.test(c) && depth <= 0)) {
      if (start >= 0) out.push({ cls: text.slice(start, i), offset: start });
      start = -1;
      depth = 0;
      continue;
    }
    if (start < 0) start = i;
    if (c === '[' || c === '(') depth++;
    else if (c === ']' || c === ')') depth--;
  }
  return out;
}

// ---- tokens --------------------------------------------------------------------------------

// Tokens of a piece of JS or TS: { t: 'str'|'tpl'|'num'|'id'|'p', v, i } with `i` the index
// in `text`. A template is { t: 'tpl', parts: [{ v, i }], exprs } where `exprs` counts its
// `${…}`. Comments are skipped.
export function tokenize(text, from = 0, to = text.length) {
  const tokens = [];
  let i = from;
  while (i < to) {
    const c = text[i];
    if (/\s/.test(c)) {
      i++;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < to && text[i] !== '\n') i++;
    } else if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      i = end < 0 || end >= to ? to : end + 2;
    } else if (c === '"' || c === "'") {
      const start = i++;
      let v = '';
      while (i < to && text[i] !== c && text[i] !== '\n') {
        if (text[i] === '\\') {
          v += text[i + 1] ?? '';
          i += 2;
        } else v += text[i++];
      }
      i++;
      tokens.push({ t: 'str', v, i: start + 1 });
    } else if (c === '`') {
      const tok = { t: 'tpl', parts: [], exprs: 0, i };
      i++;
      let partStart = i;
      let v = '';
      while (i < to && text[i] !== '`') {
        if (text[i] === '\\') {
          v += text[i + 1] ?? '';
          i += 2;
        } else if (text[i] === '$' && text[i + 1] === '{') {
          tok.parts.push({ v, raw: text.slice(partStart, i), i: partStart });
          tok.exprs++;
          i = skipBalanced(text, i + 1, to);
          partStart = i;
          v = '';
        } else v += text[i++];
      }
      tok.parts.push({ v, raw: text.slice(partStart, i), i: partStart });
      i++;
      tokens.push(tok);
    } else if (/\d/.test(c) || (c === '.' && /\d/.test(text[i + 1] ?? ''))) {
      const start = i;
      while (i < to && /[\w.]/.test(text[i])) i++;
      tokens.push({ t: 'num', v: text.slice(start, i), i: start });
    } else if (IDENT_START.test(c)) {
      const start = i;
      while (i < to && IDENT_PART.test(text[i])) i++;
      tokens.push({ t: 'id', v: text.slice(start, i), i: start });
    } else {
      const p = PUNCT.find((op) => text.startsWith(op, i)) ?? c;
      tokens.push({ t: 'p', v: p, i });
      i += p.length;
    }
  }
  return tokens;
}

// From an opening bracket at `i`, the index after its closing one, skipping strings,
// templates, and comments.
export function skipBalanced(text, i, to = text.length) {
  const open = text[i];
  const close = { '{': '}', '(': ')', '[': ']' }[open];
  let depth = 0;
  while (i < to) {
    const c = text[i];
    if (c === '"' || c === "'") {
      i++;
      while (i < to && text[i] !== c && text[i] !== '\n') i += text[i] === '\\' ? 2 : 1;
      i++;
    } else if (c === '`') {
      i++;
      while (i < to && text[i] !== '`') {
        if (text[i] === '\\') i += 2;
        else if (text[i] === '$' && text[i + 1] === '{') i = skipBalanced(text, i + 1, to);
        else i++;
      }
      i++;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < to && text[i] !== '\n') i++;
    } else if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      i = end < 0 ? to : end + 2;
    } else {
      if (c === open) depth++;
      else if (c === close && --depth === 0) return i + 1;
      i++;
    }
  }
  return to;
}

// ---- expressions ---------------------------------------------------------------------------

const PRECEDENCE = {
  '||': 2, '??': 2, '&&': 3, '|': 4, '^': 4, '&': 4,
  '==': 6, '!=': 6, '===': 6, '!==': 6, '<': 7, '>': 7, '<=': 7, '>=': 7, in: 7, instanceof: 7,
  '+': 9, '-': 9, '*': 10, '/': 10, '%': 10, '**': 11,
};
const COMPARISONS = new Set(['==', '!=', '===', '!==', '<', '>', '<=', '>=', 'in', 'instanceof']);

// Reads one expression from `tokens`, tolerant: what it can't read becomes { k: 'unknown' }.
// Nodes: str, tpl, arr { items }, obj { entries: [{ key, keyNode, value, spread, computed }] },
// call { callee, args }, id { name }, member { prop }, bin { op, left, right },
// cond { then, else }, unary, unknown.
export function parseExpression(tokens) {
  let pos = 0;
  const peek = () => tokens[pos];
  const is = (v) => tokens[pos]?.t === 'p' && tokens[pos].v === v;
  const next = () => tokens[pos++];

  function expression() {
    const node = binary(0);
    if (is('?')) {
      next();
      const yes = assignment();
      if (is(':')) next();
      const no = assignment();
      return { k: 'cond', then: yes, else: no };
    }
    if (is('=>')) {
      // An arrow function: its body, if any, is read but not evaluated.
      next();
      if (is('{')) skipGroup();
      else expression();
      return { k: 'unknown' };
    }
    return node;
  }
  const assignment = expression;

  function binary(min) {
    let left = unary();
    for (;;) {
      const tok = peek();
      if (!tok) return left;
      const op = tok.t === 'p' || tok.t === 'id' ? tok.v : undefined;
      if (tok.t === 'id' && (op === 'as' || op === 'satisfies')) {
        next();
        skipType();
        continue;
      }
      const prec = PRECEDENCE[op];
      if (prec === undefined || prec <= min) return left;
      next();
      const right = binary(prec);
      left = { k: 'bin', op, left, right };
    }
  }

  function unary() {
    if (is('!') || is('-') || is('+') || is('~') || (peek()?.t === 'id' && ['typeof', 'void', 'await', 'new'].includes(peek().v))) {
      next();
      unary();
      return { k: 'unary' };
    }
    if (is('...')) {
      next();
      return { k: 'spread', of: unary() };
    }
    return postfix(primary());
  }

  function primary() {
    const tok = next();
    if (!tok) return { k: 'unknown' };
    if (tok.t === 'str') return { k: 'str', v: tok.v, i: tok.i };
    if (tok.t === 'tpl') return { k: 'tpl', parts: tok.parts, exprs: tok.exprs };
    if (tok.t === 'num') return { k: 'num' };
    if (tok.t === 'id') return { k: 'id', name: tok.v };
    if (tok.v === '(') {
      const inner = is(')') ? { k: 'unknown' } : expression();
      while (peek() && !is(')')) {
        next();
      }
      next();
      return inner;
    }
    if (tok.v === '[') {
      const items = [];
      while (peek() && !is(']')) {
        if (is(',')) {
          next();
          continue;
        }
        const before = pos;
        items.push(expression());
        if (pos === before) next();
      }
      next();
      return { k: 'arr', items };
    }
    if (tok.v === '{') return object();
    return { k: 'unknown' };
  }

  function object() {
    const entries = [];
    while (peek() && !is('}')) {
      if (is(',')) {
        next();
        continue;
      }
      if (is('...')) {
        next();
        entries.push({ spread: true, value: expression() });
        continue;
      }
      const tok = next();
      let key;
      let keyNode;
      let computed = false;
      if (tok.t === 'p' && tok.v === '[') {
        computed = true;
        pos--;
        skipGroup();
      } else if (tok.t === 'str') {
        key = tok.v;
        keyNode = { k: 'str', v: tok.v, i: tok.i };
      } else if (tok.t === 'id' || tok.t === 'num') {
        key = tok.v;
        keyNode = { k: 'str', v: tok.v, i: tok.i, bare: true };
      } else if (tok.t === 'tpl') {
        computed = true;
      } else continue;
      if (is(':')) {
        next();
        entries.push({ key, keyNode, computed, value: expression() });
      } else if (is('(')) {
        // A method: skip its parameters and body.
        skipGroup();
        if (is('{')) skipGroup();
        entries.push({ key, keyNode, computed, value: { k: 'unknown' } });
      } else {
        entries.push({ key, keyNode, computed, value: { k: 'id', name: key }, shorthand: true });
      }
    }
    next();
    return { k: 'obj', entries };
  }

  function postfix(node) {
    for (;;) {
      if (is('.') || is('?.')) {
        next();
        if (is('(') || is('[')) continue;
        const prop = next();
        node = { k: 'member', prop: prop?.v, obj: node };
      } else if (is('(')) {
        next();
        const args = [];
        while (peek() && !is(')')) {
          if (is(',')) {
            next();
            continue;
          }
          const before = pos;
          args.push(expression());
          if (pos === before) next();
        }
        next();
        node = { k: 'call', callee: node.k === 'id' ? node.name : node.k === 'member' ? node.prop : undefined, args };
      } else if (is('[')) {
        skipGroup();
        node = { k: 'member', obj: node };
      } else if (is('!')) {
        // A TypeScript non-null assertion.
        next();
      } else if (peek()?.t === 'tpl') {
        // A tagged template: `String.raw` keeps its backslashes; any other tag is unknown.
        const tpl = next();
        if (node.k === 'member' && node.prop === 'raw' && node.obj?.name === 'String') {
          node = { k: 'tpl', parts: tpl.parts.map((p) => ({ ...p, v: p.raw })), exprs: tpl.exprs };
        } else node = { k: 'call', args: [] };
      } else return node;
    }
  }

  function skipGroup() {
    const open = next()?.v;
    const close = { '{': '}', '(': ')', '[': ']', '<': '>' }[open];
    let depth = 1;
    while (peek() && depth) {
      const tok = next();
      if (tok.t !== 'p') continue;
      if (tok.v === open) depth++;
      else if (tok.v === close) depth--;
    }
  }

  // A type after `as` or `satisfies`: a name with dots and type arguments, or a bracket.
  function skipType() {
    if (is('{') || is('[') || is('(')) return skipGroup();
    if (peek()?.t === 'id' || peek()?.t === 'str') next();
    while (is('.')) {
      next();
      next();
    }
    if (is('<')) skipGroup();
    while (is('[')) skipGroup();
  }

  return expression();
}

// ---- collecting class lists ------------------------------------------------------------------

// Walks an expression node and calls `add(text, index)` for each literal class list (index is
// where `text` starts in the source, or undefined), and `skip()` for each part built at run
// time. `fns` are the class functions; `variants` the names bound to cva/tv in the file. A
// call of one of those, or of a name ending in `Variants` (shadcn's `buttonVariants`, from
// another file), is not counted: its classes are read where it is defined.
function collect(node, { add, skip, fns, variants }, role = 'value') {
  const go = (n, r = 'value') => collect(n, { add, skip, fns, variants }, r);
  switch (node?.k) {
    case 'str':
      add(node.v, node.i);
      return;
    case 'tpl':
      // A word touching a `${…}` is part of a class built at run time: left out.
      node.parts.forEach((part, k) => {
        let v = part.v;
        if (k < node.parts.length - 1 && !/\s$/.test(v)) v = v.replace(/\S+$/, (w) => ' '.repeat(w.length));
        if (k > 0 && !/^\s/.test(v)) v = v.replace(/^\S+/, (w) => ' '.repeat(w.length));
        add(v, part.i);
      });
      if (node.exprs) skip(node.exprs);
      return;
    case 'arr':
      for (const item of node.items) go(item);
      return;
    case 'obj':
      for (const e of node.entries) {
        if (e.spread || e.computed) skip(1);
        else if (e.keyNode) add(e.keyNode.v, e.keyNode.i);
      }
      return;
    case 'bin':
      if (COMPARISONS.has(node.op)) return;
      if (node.op === '&&') {
        go(node.left, 'condition');
        go(node.right, role);
        return;
      }
      if (node.op === '+') {
        // A concatenation reads like a template: `"bg-" + color` builds a class at run
        // time, so a word touching a non-string operand is left out, as in `bg-${color}`.
        const operands = [];
        const flat = (x) => (x?.k === 'bin' && x.op === '+' ? (flat(x.left), flat(x.right)) : operands.push(x));
        flat(node);
        const parts = [];
        const others = [];
        let pending = null;
        for (const x of operands) {
          if (x?.k === 'str') pending = pending ? { v: pending.v + x.v, i: pending.i } : { v: x.v, i: x.i };
          else {
            parts.push(pending ?? { v: '', i: undefined });
            pending = null;
            others.push(x);
          }
        }
        parts.push(pending ?? { v: '', i: undefined });
        if (!others.length) return go({ k: 'str', v: parts[0].v, i: parts[0].i }, role);
        parts.forEach((part, k) => {
          let v = part.v;
          if (k < parts.length - 1 && !/\s$/.test(v)) v = v.replace(/\S+$/, (w) => ' '.repeat(w.length));
          if (k > 0 && !/^\s/.test(v)) v = v.replace(/^\S+/, (w) => ' '.repeat(w.length));
          if (v.trim()) add(v, part.i);
        });
        // An operand that is itself a class list (a call of cn, a conditional) is read too.
        for (const x of others) if (x?.k === 'id' || x?.k === 'member') skip(1); else go(x, role);
        return;
      }
      if (node.op === '||' || node.op === '??') {
        go(node.left, role);
        go(node.right, role);
      }
      return;
    case 'cond':
      go(node.then, role);
      go(node.else, role);
      return;
    case 'call':
      if (fns.has(node.callee)) {
        for (const a of node.args) go(a);
      } else if (VARIANT_FUNCTIONS.includes(node.callee)) {
        collectVariants(node, { add, skip, fns, variants });
      } else if (role !== 'condition' && !variants.has(node.callee) && !/Variants$/.test(node.callee ?? '')) skip(1);
      return;
    case 'id':
    case 'member':
      if (role !== 'condition' && !forwarded(node)) skip(1);
      return;
    case 'spread':
      go(node.of, role);
      return;
    default:
  }
}

// `cva(base, { variants, compoundVariants })` and `tv({ base, slots, variants, compoundVariants })`.
function collectVariants(call, ctx) {
  const go = (n) => collect(n, ctx);
  const [first, second] = call.args;
  const config = first?.k === 'obj' ? first : second;
  if (first && first.k !== 'obj') go(first);
  if (config?.k !== 'obj') return;
  for (const e of config.entries) {
    if (e.key === 'base') go(e.value);
    else if (e.key === 'slots' && e.value.k === 'obj') for (const s of e.value.entries) go(s.value);
    else if (e.key === 'variants' && e.value.k === 'obj') {
      for (const variant of e.value.entries) {
        if (variant.value?.k !== 'obj') continue;
        for (const value of variant.value.entries) {
          if (value.value?.k === 'obj') for (const slot of value.value.entries) go(slot.value);
          else go(value.value);
        }
      }
    } else if (e.key === 'compoundVariants' && e.value.k === 'arr') {
      for (const item of e.value.items) {
        if (item.k !== 'obj') continue;
        for (const f of item.entries) if (f.key === 'class' || f.key === 'className') go(f.value);
      }
    }
  }
}

// ---- files ---------------------------------------------------------------------------------

const kindOf = (ext) => (SCRIPT_EXTENSIONS.includes(ext) ? 'script' : ext === '.astro' ? 'astro' : ext === '.css' ? 'css' : 'markup');

function lineIndex(text) {
  const starts = [0];
  for (let k = 0; k < text.length; k++) if (text.charCodeAt(k) === 10) starts.push(k + 1);
  return (index) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= index) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

// Every class written in a file. `ext` is its extension (with the dot); `functions` adds to
// the class functions. Returns { classes: [{ cls, line }], unchecked } with `unchecked` the
// number of class lists built at run time.
export function findClasses(text, ext, { functions = [] } = {}) {
  const kind = kindOf(ext.toLowerCase());
  const lineAt = lineIndex(text);
  const classes = [];
  let unchecked = 0;
  const add = (value, index) => {
    for (const { cls, offset } of splitClasses(value)) {
      classes.push({ cls, line: index === undefined ? 1 : lineAt(index + offset) });
    }
  };
  const skip = (n = 1) => {
    unchecked += n;
  };
  const fns = new Set([...CLASS_FUNCTIONS, ...functions]);

  // `@apply` in CSS: the whole file, or each <style> block of a component.
  const applyIn = (from, to) => {
    const css = text.slice(from, to).replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
    for (const m of css.matchAll(/@apply\s+([^;}]+)/g)) add(m[1].replace(/\s*!important\s*$/, ''), from + m.index + m[0].indexOf(m[1]));
  };
  if (kind === 'css') {
    applyIn(0, text.length);
    return { classes, unchecked };
  }
  if (kind !== 'script') {
    for (const m of text.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) {
      const start = m.index + m[0].indexOf('>') + 1;
      applyIn(start, start + m[1].length);
    }
  }

  const { code, markup } = kind === 'script' ? { code: blankComments(text), markup: null } : splitFile(text, kind);
  const variants = new Set([...code.matchAll(/([A-Za-z_$][\w$]*)\s*=\s*(?:cva|tv)\s*\(/g)].map((m) => m[1]));
  const ctx = { add, skip, fns, variants };
  const done = [];
  const inside = (i) => done.some(([a, b]) => i >= a && i < b);

  // An expression between `from` (an opening bracket or quote) and its end.
  const readExpression = (from, to) => {
    done.push([from, to]);
    collect(parseExpression(tokenize(text, from, to)), ctx);
  };

  // Markup attributes, in templates and HTML (and JSX, through the code below).
  const scanMarkup = (src) => {
    for (const m of src.matchAll(/(?<![\w:.-])(class|className)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const value = m[2] ?? m[3];
      const at = m.index + m[0].length - value.length - 1;
      if (inside(at)) continue;
      done.push([m.index, m.index + m[0].length]);
      add(value, at);
    }
    for (const m of src.matchAll(/(?<![\w-])(?::class|v-bind:class)\s*=\s*(["'])/g)) {
      const start = m.index + m[0].length;
      const end = src.indexOf(m[1], start);
      if (end > start) readExpression(start, end);
    }
    for (const m of src.matchAll(/(?<![\w-])(?:class|className|class:list)\s*=\s*\{/g)) {
      const open = m.index + m[0].length - 1;
      if (inside(open)) continue;
      readExpression(open + 1, skipBalanced(src, open) - 1);
    }
    for (const m of src.matchAll(/(?<![\w-])class:(?!list\b)([\w-]+(?:\/[\w-]+)?)(?=[\s=>/])/g)) {
      add(m[1], m.index + 'class:'.length);
    }
  };

  if (markup) scanMarkup(markup);
  if (kind === 'script') scanMarkup(code);

  // Calls of class functions and cva/tv anywhere in code, outside what was read above.
  const names = [...fns, ...VARIANT_FUNCTIONS].map((f) => f.replace(/[$]/g, '\\$')).join('|');
  for (const m of code.matchAll(new RegExp(`(?<![\\w$.])(${names})\\s*\\(`, 'g'))) {
    if (inside(m.index)) continue;
    const open = m.index + m[0].length - 1;
    const end = skipBalanced(code, open);
    done.push([m.index, end]);
    collect(parseExpression(tokenize(text, m.index, end)), ctx);
  }
  return { classes, unchecked };
}
